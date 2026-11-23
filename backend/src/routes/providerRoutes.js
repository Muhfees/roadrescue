const express = require('express');
const ProviderProfile = require('../models/ProviderProfile');
const Vehicle = require('../models/Vehicle');
const { authenticate, authorize } = require('../middleware/auth');
const { rankProviders } = require('../services/matchingEngine');

const router = express.Router();

// Get provider profile
router.get('/me', authenticate, authorize(['provider', 'admin']), async (req, res) => {
  try {
    const profile = await ProviderProfile.findOne({ userId: req.user._id });
    if (!profile) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Provider profile not registered' });
    }
    res.status(200).json(profile);
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// Update availability status (Online, Busy, Offline)
router.put('/me/status', authenticate, authorize(['provider']), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['online', 'busy', 'offline'].includes(status)) {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Invalid status' });
    }

    const profile = await ProviderProfile.findOneAndUpdate(
      { userId: req.user._id },
      { status },
      { new: true }
    );

    if (!profile) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Provider profile not found' });
    }

    res.status(200).json(profile);
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// Find and rank recommended providers (FR-08, FR-09)
router.post('/recommendations', authenticate, async (req, res) => {
  try {
    const { vehicleId, category, pickupLocation, maxRadiusKm } = req.body;
    if (!pickupLocation || !category) {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'pickupLocation and category are required' });
    }

    let vehicleType = 'car';
    if (vehicleId) {
      const v = await Vehicle.findById(vehicleId);
      if (v) vehicleType = v.type;
    }

    const allProviders = await ProviderProfile.find();
    const ranked = rankProviders(allProviders, pickupLocation, {
      vehicleType,
      category,
      maxRadiusKm: maxRadiusKm || 25.0
    });

    res.status(200).json({
      candidates: ranked,
      count: ranked.length
    });
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

module.exports = router;
