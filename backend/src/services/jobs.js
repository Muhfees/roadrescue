const mongoose = require('mongoose');
const { randomUUID } = require('crypto');
const ServiceRequest = require('../models/ServiceRequest');
const ProviderProfile = require('../models/ProviderProfile');
const Offer = require('../models/Offer');
const Vehicle = require('../models/Vehicle');
const { rankProviders } = require('./matchingEngine');
const { requireThat, sameId } = require('./http');

const active = ['assigned', 'en_route', 'arrived', 'in_service', 'awaiting_tow'];
const terminal = ['cancelled', 'completed'];
const progression = { assigned: 'en_route', en_route: 'arrived', arrived: 'in_service', in_service: 'completed' };

async function participant(job, user, session) {
  if (!job) return null;
  if (user.role === 'traveler' && sameId(job.travelerId, user._id)) return 'traveler';
  if (user.role === 'provider' && job.assignedProviderId) {
    const profile = await ProviderProfile.exists({ _id: job.assignedProviderId, userId: user._id }).session(session || null);
    if (profile) return 'provider';
  }
  return null;
}

function checkVersion(job, version) {
  requireThat(Number.isInteger(version) && version >= 0, 400, 'A request version is required');
  requireThat(job.version === version, 409, 'This job changed. Refresh to see its current status');
}

function changeState(job, state, actorType) {
  job.state = state;
  job.version += 1;
  job.history.push({ state, actorType, occurredAt: new Date(), version: job.version });
}

async function eligible(job, provider, session) {
  const vehicle = await Vehicle.findOne({ _id: job.vehicleId, ownerId: job.travelerId }, null, { session });
  return vehicle && provider && rankProviders([provider], job.pickupLocation, {
    vehicleType: vehicle.type, category: job.towingRequired ? 'towing' : job.selectedCategory,
    maxRadiusKm: job.searchRadiusKm
  }).length > 0;
}

function envelope(requestId, payload) {
  return { eventId: randomUUID(), requestId: String(requestId), occurredAt: new Date().toISOString(), ...payload };
}

function notify(io, job, name = 'request.updated', payload = {}) {
  if (!io || !job) return;
  let recipients = io.to('user:' + job.travelerId);
  if (job.assignedProviderId) recipients = recipients.to('profile:' + job.assignedProviderId);
  recipients.emit(name, envelope(job._id, { state: job.state, version: job.version, ...payload }));
}

async function expireOffer(offer, session) {
  offer.status = 'expired';
  await offer.save({ session });
  const job = await ServiceRequest.findOne({ _id: offer.requestId, state: 'offered' }, null, { session });
  if (job) {
    changeState(job, 'searching', 'system');
    await job.save({ session });
  }
  return job;
}

async function sweepExpired(io) {
  const due = await Offer.find({ status: 'pending', expiresAt: { $lte: new Date() } }, '_id').limit(200).lean();
  for (const item of due) {
    const result = await mongoose.connection.transaction(async session => {
      const offer = await Offer.findOne({ _id: item._id, status: 'pending', expiresAt: { $lte: new Date() } }, null, { session });
      if (offer) return { job: await expireOffer(offer, session), offer };
    });
    if (result) {
      notify(io, result.job);
      io?.to('profile:' + result.offer.providerId).emit('request.offer', envelope(result.offer.requestId, { offerId: result.offer._id, status: 'expired' }));
    }
  }
}

module.exports = { active, terminal, progression, participant, checkVersion, changeState, eligible, envelope, notify, expireOffer, sweepExpired };
