const express = require('express');
const ServiceRequest = require('../models/ServiceRequest');
const Offer = require('../models/Offer');
const ProviderProfile = require('../models/ProviderProfile');
const Rating = require('../models/Rating');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// 1. Create Request (state: searching)
router.post('/', async (req, res) => {
  try {
    const { vehicleId, selectedCategory, symptoms, pickupLocation, searchRadiusKm } = req.body;
    if (!vehicleId || !selectedCategory || !pickupLocation) {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'vehicleId, selectedCategory, and pickupLocation required' });
    }

    const request = new ServiceRequest({
      travelerId: req.user._id,
      vehicleId,
      selectedCategory,
      symptoms: symptoms || [],
      pickupLocation,
      searchRadiusKm: searchRadiusKm || 25.0,
      state: 'searching',
      towingRequired: selectedCategory === 'towing'
    });

    await request.save();
    res.status(201).json(request);
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// 2. Get Request Details
router.get('/:id', async (req, res) => {
  try {
    const request = await ServiceRequest.findById(req.params.id)
      .populate('travelerId', 'displayName email phone')
      .populate('vehicleId')
      .populate('assignedProviderId');

    if (!request) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Request not found' });
    }

    res.status(200).json(request);
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// 3. Dispatch Single Offer to Selected Provider (state: offered)
router.post('/:id/offers', async (req, res) => {
  try {
    const { providerId } = req.body;
    const request = await ServiceRequest.findOne({ _id: req.params.id, travelerId: req.user._id });

    if (!request) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Active request not found for caller' });
    }
    if (request.state !== 'searching') {
      return res.status(409).json({ code: 'CONFLICT', message: `Cannot offer request currently in state: ${request.state}` });
    }

    const provider = await ProviderProfile.findById(providerId);
    if (!provider || provider.status !== 'online' || provider.activeJobs >= provider.workloadLimit) {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Selected provider is unavailable or over capacity' });
    }

    // Set offer with 90-second expiration window
    const expiresAt = new Date(Date.now() + 90 * 1000);
    const offer = new Offer({
      requestId: request._id,
      providerId: provider._id,
      status: 'pending',
      expiresAt
    });

    await offer.save();

    request.state = 'offered';
    request.version += 1;
    await request.save();

    res.status(201).json({ offer, request });
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// 4. Atomic Offer Response (Accept or Reject)
router.put('/:id/offers/:offerId', async (req, res) => {
  try {
    const { action } = req.body; // 'accept' or 'reject'
    const offer = await Offer.findById(req.params.offerId);
    if (!offer || offer.status !== 'pending') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Offer is invalid or already resolved' });
    }

    if (new Date() > offer.expiresAt) {
      offer.status = 'expired';
      await offer.save();
      await ServiceRequest.findByIdAndUpdate(offer.requestId, { state: 'searching', $inc: { version: 1 } });
      return res.status(409).json({ code: 'EXPIRED', message: 'Offer has expired' });
    }

    const request = await ServiceRequest.findById(req.params.id);
    if (!request || request.state !== 'offered') {
      return res.status(409).json({ code: 'CONFLICT', message: 'Request is no longer awaiting offer response' });
    }

    if (action === 'accept') {
      // Atomic assignment check & workload reservation
      const provider = await ProviderProfile.findOneAndUpdate(
        { _id: offer.providerId, activeJobs: { $lt: 20 } },
        { $inc: { activeJobs: 1 } },
        { new: true }
      );

      offer.status = 'accepted';
      await offer.save();

      request.state = 'assigned';
      request.assignedProviderId = provider._id;
      request.version += 1;
      await request.save();

      return res.status(200).json({ message: 'Offer accepted atomically', request });
    } else {
      // Reject offer
      offer.status = 'rejected';
      await offer.save();

      request.state = 'searching';
      request.version += 1;
      await request.save();

      return res.status(200).json({ message: 'Offer rejected; returned to searching', request });
    }
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// 5. Update Request State (en_route -> arrived -> in_service -> completed / cancelled)
router.put('/:id/status', async (req, res) => {
  try {
    const { targetState, expectedVersion, reason } = req.body;
    const request = await ServiceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Request not found' });
    }

    if (expectedVersion !== undefined && request.version !== expectedVersion) {
      return res.status(409).json({ code: 'CONFLICT', message: 'Version conflict: state was modified concurrently' });
    }

    // Release provider capacity on terminal states
    if (['completed', 'cancelled'].includes(targetState) && request.assignedProviderId) {
      await ProviderProfile.findByIdAndUpdate(request.assignedProviderId, {
        $inc: { activeJobs: -1 }
      });
    }

    request.state = targetState;
    if (reason) request.cancellationReason = reason;
    request.version += 1;
    await request.save();

    res.status(200).json(request);
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// 6. Linked Towing Escalation (FR-14)
router.post('/:id/tow-escalations', async (req, res) => {
  try {
    const { reason, expectedVersion } = req.body;
    const parent = await ServiceRequest.findById(req.params.id);

    if (!parent) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Parent request not found' });
    }

    if (parent.selectedCategory === 'towing') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Direct tow requests cannot escalate again' });
    }

    // Put parent into awaiting_tow
    parent.state = 'awaiting_tow';
    parent.version += 1;
    await parent.save();

    // Create child towing request
    const childTow = new ServiceRequest({
      travelerId: parent.travelerId,
      vehicleId: parent.vehicleId,
      parentRequestId: parent._id,
      selectedCategory: 'towing',
      towingRequired: true,
      pickupLocation: parent.pickupLocation,
      state: 'searching'
    });

    await childTow.save();

    res.status(201).json({ parent, childTow });
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// 7. Live Location Sharing Consent Control (NFR-06)
router.put('/:id/location-consent', async (req, res) => {
  try {
    const { shareLiveLocation } = req.body;
    const request = await ServiceRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ code: 'NOT_FOUND', message: 'Request not found' });

    const isTraveler = request.travelerId.toString() === req.user._id.toString();
    if (isTraveler) {
      request.shareLiveLocation.traveler = Boolean(shareLiveLocation);
    } else {
      request.shareLiveLocation.provider = Boolean(shareLiveLocation);
    }

    await request.save();
    res.status(200).json({ message: 'Consent updated', shareLiveLocation: request.shareLiveLocation });
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// 8. Rate Completed Request (FR-15)
router.post('/:id/ratings', async (req, res) => {
  try {
    const { score, comment } = req.body;
    const request = await ServiceRequest.findOne({ _id: req.params.id, travelerId: req.user._id });

    if (!request || request.state !== 'completed') {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Can only rate a completed request' });
    }

    const rating = new Rating({
      requestId: request._id,
      travelerId: req.user._id,
      providerId: request.assignedProviderId,
      score,
      comment
    });

    await rating.save();
    res.status(201).json(rating);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ code: 'CONFLICT', message: 'Request has already been rated' });
    }
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

module.exports = router;
