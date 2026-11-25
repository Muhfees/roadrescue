const express = require('express');
const mongoose = require('mongoose');
const ProviderProfile = require('../models/ProviderProfile');
const ServiceRequest = require('../models/ServiceRequest');
const Vehicle = require('../models/Vehicle');
const Offer = require('../models/Offer');
const { authenticate, authorize } = require('../middleware/auth');
const { rankProviders } = require('../services/matchingEngine');
const { endpoint, requireThat, validPoint } = require('../services/http');

const router = express.Router();
const providerOnly = [authenticate, authorize(['provider'])];
const ownProfile = req => ({ userId: req.user._id });

router.get('/me', ...providerOnly, endpoint(async (req, res) => {
  const profile = await ProviderProfile.findOne(ownProfile(req));
  requireThat(profile, 404, 'Provider profile not registered');
  res.json(profile);
}));

router.put('/me', ...providerOnly, endpoint(async (req, res) => {
  const { displayName, vehicleTypes, specialties, towing, equipment, workloadLimit, serviceBase,
    serviceRadiusKm, serviceLocationConsent, approximatePrice, currency } = req.body;
  requireThat(typeof displayName === 'string' && displayName.trim() && displayName.trim().length <= 100,
    400, 'Enter a display name of up to 100 characters');
  requireThat(Array.isArray(vehicleTypes) && vehicleTypes.length && Array.isArray(specialties) &&
    Array.isArray(equipment) && equipment.every(item => typeof item === 'string') &&
    typeof towing === 'boolean' && typeof serviceLocationConsent === 'boolean',
    400, 'Vehicle types, specialties, equipment, towing and discovery consent are required');
  requireThat(validPoint(serviceBase) && Number.isFinite(serviceRadiusKm) && Number.isInteger(workloadLimit),
    400, 'Enter a valid base, radius and workload limit');
  const profile = await mongoose.connection.transaction(async session => {
    const existing = await ProviderProfile.findOne(ownProfile(req), null, { session });
    const updated = existing || new ProviderProfile(ownProfile(req));
    const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
    const needsReview = existing && (!sameSet(existing.vehicleTypes, vehicleTypes) ||
      !sameSet(existing.specialties, specialties) || !sameSet(existing.equipment, equipment) || existing.towing !== towing);
    if (needsReview && updated.approvalStatus === 'approved') updated.approvalStatus = 'pending';
    updated.set({ displayName, vehicleTypes, specialties, towing, equipment, workloadLimit, serviceBase,
      serviceRadiusKm, serviceLocationConsent, approximatePrice, currency });
    await updated.save({ session });
    return updated;
  });
  req.app.get('io')?.in('user:' + req.user._id).socketsJoin('profile:' + profile._id);
  res.json(profile);
}));

router.put('/me/status', ...providerOnly, endpoint(async (req, res) => {
  const { status } = req.body;
  requireThat(['online', 'busy', 'offline'].includes(status), 400, 'Invalid availability');
  const filter = ownProfile(req);
  if (status === 'online') filter.approvalStatus = 'approved';
  const profile = await ProviderProfile.findOneAndUpdate(filter, { status }, { new: true });
  requireThat(profile, 409, 'An approved provider profile is required to go online');
  res.json(profile);
}));

router.put('/me/location-consent', ...providerOnly, endpoint(async (req, res) => {
  const { serviceLocationConsent } = req.body;
  requireThat(typeof serviceLocationConsent === 'boolean', 400, 'Set discovery consent to true or false');
  const profile = await ProviderProfile.findOneAndUpdate(ownProfile(req), { serviceLocationConsent }, { new: true });
  requireThat(profile, 404, 'Create a provider profile before setting consent');
  res.json(profile);
}));

router.get('/me/offers', ...providerOnly, endpoint(async (req, res) => {
  const profile = await ProviderProfile.findOne(ownProfile(req));
  if (!profile) return res.json([]);
  const offers = await Offer.find({ providerId: profile._id, status: 'pending', expiresAt: { $gt: new Date() } })
    .populate({ path: 'requestId', select: 'state selectedCategory vehicleId',
      populate: { path: 'vehicleId', select: 'type' } }).sort({ expiresAt: 1 });
  res.json(offers.filter(offer => offer.requestId?.state === 'offered').map(offer => ({
    _id: offer._id, id: offer.id, expiresAt: offer.expiresAt, status: offer.status,
    requestId: offer.requestId._id, selectedCategory: offer.requestId.selectedCategory,
    vehicleType: offer.requestId.vehicleId?.type
  })));
}));

const recommend = endpoint(async (req, res) => {
  const { vehicleId, towingRequired, locationConsent } = req.body;
  const category = req.body.selectedCategory ?? req.body.category;
  const searchPoint = req.body.searchPoint ?? req.body.pickupLocation;
  const radiusKm = req.body.radiusKm ?? req.body.maxRadiusKm ?? 25;
  requireThat(locationConsent === true && validPoint(searchPoint), 400, 'Confirm use of a valid pickup point');
  requireThat(vehicleId && Number.isFinite(radiusKm) && radiusKm > 0 && radiusKm <= 100 &&
    ServiceRequest.schema.path('selectedCategory').enumValues.includes(category), 400, 'Invalid vehicle, category or search radius');
  const vehicle = await Vehicle.findOne({ _id: vehicleId, ownerId: req.user._id });
  requireThat(vehicle && !vehicle.archived, 404, 'Vehicle not found');
  const providers = await ProviderProfile.find({ status: 'online', approvalStatus: 'approved', serviceLocationConsent: true });
  const candidates = rankProviders(providers, searchPoint, {
    vehicleType: vehicle.type, category: towingRequired ? 'towing' : category, maxRadiusKm: radiusKm
  });
  res.json({ candidates, count: candidates.length, generatedAt: new Date() });
});

const recommendations = [authenticate, authorize(['traveler']), recommend];
router.post('/recommendations', ...recommendations);
module.exports = { router, recommendations };
