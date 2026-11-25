const express = require('express');
const mongoose = require('mongoose');
const ServiceRequest = require('../models/ServiceRequest');
const ProviderProfile = require('../models/ProviderProfile');
const Vehicle = require('../models/Vehicle');
const Offer = require('../models/Offer');
const Rating = require('../models/Rating');
const { authenticate, authorize } = require('../middleware/auth');
const { endpoint, requireThat, validPoint, sameId } = require('../services/http');
const { active, terminal, progression, participant, checkVersion, changeState, eligible,
  envelope, notify, expireOffer } = require('../services/jobs');

const router = express.Router();
router.use(authenticate);
const travelerOnly = authorize(['traveler']);
const providerOnly = authorize(['provider']);
const transaction = work => mongoose.connection.transaction(work);
const initialHistory = actorType => [{ state: 'searching', actorType, occurredAt: new Date(), version: 0 }];

async function present(jobs) {
  if (!jobs.length) return [];
  const ids = jobs.map(job => job._id);
  const [children, ratings, providers, vehicles] = await Promise.all([
    ServiceRequest.find({ parentRequestId: { $in: ids } }, 'parentRequestId state').lean(),
    Rating.find({ requestId: { $in: ids } }, 'requestId score comment').lean(),
    ProviderProfile.find({ _id: { $in: jobs.map(job => job.assignedProviderId).filter(Boolean) } }, 'displayName').lean(),
    Vehicle.find({ _id: { $in: jobs.map(job => job.vehicleId) } }, 'type make model').lean()
  ]);
  const by = (rows, field) => new Map(rows.map(row => [String(row[field]), row]));
  const childMap = by(children, 'parentRequestId');
  const ratingMap = by(ratings, 'requestId');
  const providerMap = by(providers, '_id');
  const vehicleMap = by(vehicles, '_id');
  return jobs.map(job => ({
    ...job.toJSON(), linkedTow: childMap.get(job.id) || null,
    rating: ratingMap.get(job.id) || null, vehicle: vehicleMap.get(String(job.vehicleId)) || null,
    assignedProvider: providerMap.get(String(job.assignedProviderId)) || null
  }));
}

router.get('/', endpoint(async (req, res) => {
  let filter = { travelerId: req.user._id };
  if (req.user.role === 'provider') {
    const profile = await ProviderProfile.findOne({ userId: req.user._id });
    if (!profile) return res.json([]);
    filter = { assignedProviderId: profile._id };
  } else requireThat(req.user.role === 'traveler', 403, 'Participant account required');
  const jobs = await ServiceRequest.find(filter).sort({ createdAt: -1, _id: -1 });
  res.json(await present(jobs));
}));

router.post('/', travelerOnly, endpoint(async (req, res) => {
  const { vehicleId, selectedCategory, symptoms = [], clientRequestId, locationConsent, towingRequired } = req.body;
  const pickupLocation = req.body.searchPoint ?? req.body.pickupLocation;
  const searchRadiusKm = req.body.searchRadiusKm ?? req.body.radiusKm ?? 25;
  requireThat(locationConsent === true && validPoint(pickupLocation), 400, 'Confirm use of a valid pickup point');
  requireThat(Array.isArray(symptoms) && symptoms.length <= 30 && symptoms.every(s => typeof s === 'string') &&
    Number.isFinite(searchRadiusKm) && searchRadiusKm > 0 && searchRadiusKm <= 100, 400, 'Invalid symptoms or search radius');
  requireThat(clientRequestId === undefined || (typeof clientRequestId === 'string' && clientRequestId.length > 0 &&
    clientRequestId.length <= 100), 400, 'Invalid booking reference');
  const travelerId = req.user._id;
  const lookup = { travelerId, clientRequestId };
  if (clientRequestId) {
    const existing = await ServiceRequest.findOne(lookup);
    if (existing) return res.json(existing);
  }
  const vehicle = await Vehicle.findOne({ _id: vehicleId, ownerId: travelerId, archived: { $ne: true } });
  requireThat(vehicle, 404, 'Vehicle not found');
  try {
    const job = await ServiceRequest.create({ travelerId, vehicleId, selectedCategory, symptoms, clientRequestId,
      pickupLocation, searchRadiusKm, predictionId: req.body.predictionId, towingRequired: selectedCategory === 'towing' || towingRequired === true,
      history: initialHistory('traveler') });
    notify(req.app.get('io'), job);
    res.status(201).json(job);
  } catch (err) {
    if (err.code !== 11000 || !clientRequestId) throw err;
    res.json(await ServiceRequest.findOne(lookup));
  }
}));

router.get('/:id', endpoint(async (req, res) => {
  const job = await ServiceRequest.findById(req.params.id);
  requireThat(await participant(job, req.user), 404, 'Request not found');
  const [details] = await present([job]);
  res.json(details);
}));

router.post('/:id/offers', travelerOnly, endpoint(async (req, res) => {
  const { providerId } = req.body;
  requireThat(mongoose.isObjectIdOrHexString(providerId), 400, 'Select an eligible provider');
  const result = await transaction(async session => {
    const job = await ServiceRequest.findOne({ _id: req.params.id, travelerId: req.user._id }, null, { session });
    requireThat(job, 404, 'Request not found');
    if (job.state === 'offered') {
      const previous = await Offer.findOne({ requestId: job._id, providerId, status: 'pending', expiresAt: { $gt: new Date() } }, null, { session });
      if (previous) return { offer: previous, request: job, replay: true };
    }
    requireThat(job.state === 'searching', 409, 'This request is no longer searching');
    const provider = await ProviderProfile.findById(providerId, null, { session });
    requireThat(await eligible(job, provider, session), 400, 'Selected provider is ineligible for this request');
    const offer = new Offer({ requestId: job._id, providerId, expiresAt: new Date(Date.now() + 90000) });
    changeState(job, 'offered', 'traveler');
    await job.save({ session });
    await offer.save({ session });
    return { offer, request: job };
  });
  const io = req.app.get('io');
  if (!result.replay) {
    io?.to('profile:' + providerId).emit('request.offer', envelope(result.request._id,
      { offerId: result.offer._id, expiresAt: result.offer.expiresAt, status: 'pending' }));
    notify(io, result.request);
  }
  res.status(result.replay ? 200 : 201).json({ ...result.offer.toJSON(), offer: result.offer, request: result.request });
}));

const decide = endpoint(async (req, res) => {
  const action = req.body.decision ?? req.body.action;
  requireThat(['accept', 'reject'].includes(action), 400, 'Choose accept or reject');
  const result = await transaction(async session => {
    const profile = await ProviderProfile.findOne({ userId: req.user._id }, null, { session });
    const offer = await Offer.findById(req.params.offerId, null, { session });
    requireThat(profile && offer && sameId(offer.providerId, profile._id) &&
      (!req.params.id || sameId(offer.requestId, req.params.id)), 404, 'Offer not found');
    requireThat(offer.status === 'pending', 409, 'This offer has already closed');
    if (offer.expiresAt <= new Date()) return { offer, job: await expireOffer(offer, session), expired: true };
    const job = await ServiceRequest.findById(offer.requestId, null, { session });
    requireThat(job?.state === 'offered', 409, 'This request is no longer offered');
    if (action === 'accept') {
      requireThat(await eligible(job, profile, session), 409, 'You are no longer available for this job');
      profile.activeJobs += 1;
      await profile.save({ session });
      job.assignedProviderId = profile._id;
      changeState(job, 'assigned', 'provider');
      offer.status = 'accepted';
    } else {
      changeState(job, 'searching', 'provider');
      offer.status = 'rejected';
    }
    await offer.save({ session });
    await job.save({ session });
    return { job, offer };
  });
  const io = req.app.get('io');
  notify(io, result.job);
  io?.to('profile:' + result.offer.providerId).emit('request.offer', envelope(result.offer.requestId,
    { offerId: result.offer._id, status: result.offer.status }));
  requireThat(!result.expired, 409, 'This offer has expired');
  res.json(req.params.id ? { request: result.job, offer: result.offer } : result.offer);
});
router.put('/:id/offers/:offerId', providerOnly, decide);

const transition = endpoint(async (req, res) => {
  const { targetState, expectedVersion, reason } = req.body;
  const { job, cancelledOffer } = await transaction(async session => {
    const job = await ServiceRequest.findById(req.params.id, null, { session });
    const role = await participant(job, req.user, session);
    requireThat(role, 404, 'Request not found');
    checkVersion(job, expectedVersion);
    requireThat(!terminal.includes(job.state), 409, 'This job has closed');
    let cancelledOffer;
    if (targetState === 'cancelled') {
      requireThat(typeof reason === 'string' && reason.trim() && reason.length <= 300, 400, 'Give a cancellation reason (up to 300 characters)');
      job.cancellationReason = reason.trim();
      cancelledOffer = await Offer.findOneAndUpdate({ requestId: job._id, status: 'pending' }, { status: 'cancelled' }, { session });
    } else if (job.state === 'awaiting_tow' && targetState === 'completed') {
      requireThat(role === 'provider' || !job.assignedProviderId, 403, 'The assigned provider must close this job');
      const child = await ServiceRequest.findOne({ parentRequestId: job._id, state: 'completed' }, null, { session });
      requireThat(child, 409, 'Complete the linked tow first');
    } else {
      requireThat(role === 'provider', 403, 'Only the assigned provider can update progress');
      requireThat(typeof targetState === 'string' && progression[job.state] === targetState, 409, 'This transition is unavailable');
    }
    if (terminal.includes(targetState)) {
      job.shareLiveLocation = { traveler: false, provider: false };
      if (job.assignedProviderId) await ProviderProfile.updateOne({ _id: job.assignedProviderId, activeJobs: { $gt: 0 } },
        { $inc: { activeJobs: -1 } }, { session });
    }
    changeState(job, targetState, role);
    await job.save({ session });
    return { job, cancelledOffer };
  });
  const io = req.app.get('io');
  notify(io, job);
  if (cancelledOffer) io?.to('profile:' + cancelledOffer.providerId).emit('request.offer',
    envelope(job._id, { offerId: cancelledOffer._id, status: 'cancelled' }));
  if (terminal.includes(targetState)) notify(io, job, 'location.stopped');
  if (job.parentRequestId) notify(io, await ServiceRequest.findById(job.parentRequestId));
  res.json(job);
});
router.put('/:id/status', transition);
router.post('/:id/transitions', transition);

router.post('/:id/tow-escalations', endpoint(async (req, res) => {
  const { reason, expectedVersion } = req.body;
  requireThat(typeof reason === 'string' && reason.trim() && reason.length <= 300, 400, 'Give an escalation reason (up to 300 characters)');
  const result = await transaction(async session => {
    const parent = await ServiceRequest.findById(req.params.id, null, { session });
    const role = await participant(parent, req.user, session);
    requireThat(role, 404, 'Request not found');
    if (parent.state === 'awaiting_tow' && parent.version === expectedVersion + 1) {
      const childTow = await ServiceRequest.findOne({ parentRequestId: parent._id }, null, { session });
      if (childTow) return { parent, childTow, replay: true };
    }
    checkVersion(parent, expectedVersion);
    requireThat(!parent.towingRequired && ['searching', 'arrived', 'in_service'].includes(parent.state),
      409, 'This job cannot be escalated to towing in its current state');
    const childTow = new ServiceRequest({ travelerId: parent.travelerId, vehicleId: parent.vehicleId,
      parentRequestId: parent._id, selectedCategory: 'towing', towingRequired: true, pickupLocation: parent.pickupLocation,
      searchRadiusKm: parent.searchRadiusKm, history: initialHistory(role) });
    parent.escalationReason = reason.trim();
    changeState(parent, 'awaiting_tow', role);
    await parent.save({ session });
    await childTow.save({ session });
    return { parent, childTow };
  });
  if (!result.replay) {
    notify(req.app.get('io'), result.parent);
    notify(req.app.get('io'), result.childTow);
  }
  res.status(result.replay ? 200 : 201).json({ ...result.childTow.toJSON(), parent: result.parent, childTow: result.childTow });
}));

router.put('/:id/location-consent', endpoint(async (req, res) => {
  const { shareLiveLocation } = req.body;
  requireThat(typeof shareLiveLocation === 'boolean', 400, 'Set sharing to true or false');
  const job = await ServiceRequest.findById(req.params.id);
  const role = await participant(job, req.user);
  requireThat(role, 404, 'Request not found');
  requireThat(job.assignedProviderId && active.includes(job.state), 409, 'Location sharing requires an active assigned job');
  const updated = await ServiceRequest.findOneAndUpdate({ _id: job._id, assignedProviderId: job.assignedProviderId, state: { $in: active } },
    { $set: { ['shareLiveLocation.' + role]: shareLiveLocation } }, { new: true });
  requireThat(updated, 409, 'This job has closed');
  notify(req.app.get('io'), updated);
  if (!shareLiveLocation) notify(req.app.get('io'), updated, 'location.stopped', { senderRole: role });
  res.json({ shareLiveLocation: updated.shareLiveLocation });
}));

router.post('/:id/ratings', travelerOnly, endpoint(async (req, res) => {
  const { score, comment = '' } = req.body;
  requireThat(Number.isInteger(score) && score >= 1 && score <= 5 && typeof comment === 'string' && comment.length <= 500,
    400, 'Choose a score from 1 to 5 and a comment of up to 500 characters');
  const job = await ServiceRequest.findOne({ _id: req.params.id, travelerId: req.user._id });
  requireThat(job, 404, 'Request not found');
  requireThat(job.state === 'completed' && job.assignedProviderId, 409, 'Only completed work by an assigned provider can be rated');
  const rating = await transaction(async session => {
    const entry = new Rating({ requestId: job._id, travelerId: job.travelerId, providerId: job.assignedProviderId, score, comment });
    await entry.save({ session });
    const profile = await ProviderProfile.findById(job.assignedProviderId, null, { session });
    profile.ratingAverage = (profile.ratingAverage * profile.ratingCount + score) / (profile.ratingCount + 1);
    profile.ratingCount += 1;
    await profile.save({ session });
    return entry;
  });
  notify(req.app.get('io'), job);
  res.status(201).json(rating);
}));

module.exports = { router, decision: [authenticate, providerOnly, decide] };
