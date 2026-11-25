const { randomUUID } = require('crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Vehicle = require('../src/models/Vehicle');
const Offer = require('../src/models/Offer');
const ServiceRequest = require('../src/models/ServiceRequest');
const ProviderProfile = require('../src/models/ProviderProfile');
const Rating = require('../src/models/Rating');
const { JWT_SECRET } = require('../src/middleware/auth');
const { sweepExpired } = require('../src/services/jobs');

const uri = process.env.MOBILE_TEST_MONGO_URI;
const integration = uri ? describe : describe.skip;
const point = { latitude: 8.7514, longitude: 80.4971 };

integration('Mobile request lifecycle on a disposable replica-set database', () => {
  jest.setTimeout(45000);
  const dbName = 'phase6_test_' + randomUUID().replace(/-/g, '');
  let owner, stranger, mechanic, tow, vehicle, repairProfile, towProfile;

  const route = (user, method, path, body) => {
    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '5m' });
    return request(app)[method]('/api/v1' + path).set('Authorization', 'Bearer ' + token).send(body);
  };
  const createJob = (key = randomUUID()) => route(owner, 'post', '/requests', {
    vehicleId: vehicle.id, selectedCategory: 'engine', searchPoint: point, locationConsent: true, symptoms: [], clientRequestId: key
  });
  const offerTo = (jobId, providerId) => route(owner, 'post', '/requests/' + jobId + '/offers', { providerId });
  const decide = (user, id, action = 'accept') => route(user, 'post', '/offers/' + id + '/decision', { decision: action });
  const advance = (user, job, targetState, reason) => route(user, 'put', '/requests/' + job._id + '/status', {
    targetState, expectedVersion: job.version, reason
  });

  beforeAll(async () => {
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
    await Promise.all([User, Vehicle, Offer, ServiceRequest, ProviderProfile, Rating].map(model => model.init()));
    const actor = role => User.create({ role, email: randomUUID() + '@example.test', passwordHash: 'example-password' });
    [owner, stranger, mechanic, tow] = await Promise.all(['traveler', 'traveler', 'provider', 'provider'].map(actor));
    vehicle = await Vehicle.create({ ownerId: owner._id, type: 'car' });
    const profile = (user, towing) => ProviderProfile.create({
      userId: user._id, displayName: 'Test workshop', approvalStatus: 'approved', status: 'online', specialties: ['engine'],
      towing, workloadLimit: 1, serviceBase: point, vehicleTypes: ['car'], serviceLocationConsent: true
    });
    [repairProfile, towProfile] = await Promise.all([profile(mechanic, false), profile(tow, true)]);
  });
  afterAll(async () => {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  test.each(['traveler', 'provider'])('a %s can register, sign in and restore a mobile session', async role => {
    const email = randomUUID() + '@example.test';
    const password = randomUUID();
    const auth = request(app);
    const registered = await auth.post('/api/v1/auth/register').send({ role, email, password }).expect(201);
    await auth.post('/api/v1/auth/login').send({ email, password: 'incorrect-password' }).expect(401);
    const signedIn = await auth.post('/api/v1/auth/login').send({ email, password }).expect(200);
    for (const token of [registered.body.accessToken, signedIn.body.accessToken]) {
      const me = await auth.get('/api/v1/auth/me').set('Authorization', 'Bearer ' + token).expect(200);
      expect(me.body.user).toMatchObject({ _id: registered.body.user.id, email, role });
      expect(me.body.user).not.toHaveProperty('passwordHash');
    }
    const expired = jwt.sign({ id: registered.body.user.id }, JWT_SECRET, { expiresIn: -1 });
    await auth.get('/api/v1/auth/me').set('Authorization', 'Bearer ' + expired).expect(401);
  });

  test('a traveler can continue with manual towing after the inference service goes offline', async () => {
    const infer = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('Inference service offline'));
    try {
      const prediction = await route(owner, 'post', '/predictions', {
        vehicleId: vehicle.id, symptoms: ['weak_cranking']
      }).expect(503);
      expect(prediction.body.code).toBe('PREDICTION_UNAVAILABLE');
      expect(prediction.body).not.toHaveProperty('category');
    } finally {
      infer.mockRestore();
    }
    const manual = await route(owner, 'post', '/requests', {
      vehicleId: vehicle.id, selectedCategory: 'towing', searchPoint: point, locationConsent: true, symptoms: []
    }).expect(201);
    expect(manual.body).toMatchObject({ selectedCategory: 'towing', towingRequired: true, symptoms: [] });
  });

  test('profile edits require review, protect privileged fields, and archive preserves a vehicle reference', async () => {
    const user = await User.create({ role: 'provider', email: randomUUID() + '@example.test', passwordHash: 'password' });
    const input = { displayName: 'Garage', approvalStatus: 'approved', activeJobs: 100, specialties: ['engine'], equipment: [],
      towing: false, workloadLimit: 2, serviceBase: point, vehicleTypes: ['car'], serviceRadiusKm: 25, serviceLocationConsent: false };
    const result = await route(user, 'put', '/providers/me', input).expect(200);
    expect(result.body).toMatchObject({ approvalStatus: 'pending', activeJobs: 0 });
    await route(user, 'put', '/providers/me/status', { status: 'online' }).expect(409);
    await ProviderProfile.updateOne({ userId: user._id }, { approvalStatus: 'approved' });
    await route(user, 'put', '/providers/me/location-consent', { serviceLocationConsent: true }).expect(200);
    await route(user, 'put', '/providers/me/status', { status: 'online' }).expect(200);
    const changed = await route(user, 'put', '/providers/me', { ...input, vehicleTypes: ['car', 'tuk_tuk'] }).expect(200);
    expect(changed.body.approvalStatus).toBe('pending');
    const created = await route(owner, 'post', '/vehicles', { type: 'tuk_tuk', make: 'Bajaj' }).expect(201);
    const id = created.body._id;
    await route(stranger, 'put', '/vehicles/' + id, { type: 'car' }).expect(404);
    await route(owner, 'put', '/vehicles/' + id, { type: 'tuk_tuk', model: 'RE' }).expect(200);
    const booked = await route(owner, 'post', '/requests', {
      vehicleId: id, selectedCategory: 'towing', searchPoint: point, locationConsent: true
    }).expect(201);
    await route(owner, 'delete', '/vehicles/' + id).expect(204);
    await route(owner, 'get', '/vehicles/' + id).expect(404);
    const historical = await route(owner, 'get', '/requests/' + booked.body._id).expect(200);
    expect(historical.body.vehicle.model).toBe('RE');
  });

  test('interrupted retries leave one request, one pending offer, one assignment and one capacity release', async () => {
    const key = randomUUID();
    const responses = await Promise.all([createJob(key), createJob(key)]);
    expect(responses.map(r => r.status).sort()).toEqual([200, 201]);
    const job = responses[0].body;
    const offers = await Promise.all([offerTo(job._id, repairProfile.id), offerTo(job._id, repairProfile.id)]);
    expect(offers.map(r => r.status).sort()).toEqual([200, 201]);
    const offerId = offers[0].body.offer._id;
    const inbox = await route(mechanic, 'get', '/providers/me/offers').expect(200);
    expect(inbox.body).toEqual(expect.arrayContaining([expect.objectContaining({ _id: offerId, vehicleType: 'car' })]));
    await decide(tow, offerId).expect(404);
    const decisions = await Promise.all([decide(mechanic, offerId), decide(mechanic, offerId)]);
    expect(decisions.map(r => r.status).sort()).toEqual([200, 409]);
    const detail = await route(mechanic, 'get', '/requests/' + job._id).expect(200);
    expect(detail.body.state).toBe('assigned');
    await advance(owner, detail.body, 'en_route').expect(403);
    await advance(mechanic, detail.body, 'completed').expect(409);
    await route(stranger, 'get', '/requests/' + job._id).expect(404);
    await route(stranger, 'put', '/requests/' + job._id + '/location-consent', { shareLiveLocation: true }).expect(404);
    await route(owner, 'put', '/requests/' + job._id + '/location-consent', { shareLiveLocation: true }).expect(200);
    const closures = await Promise.all([advance(owner, detail.body, 'cancelled', 'Ride recovered'),
      advance(mechanic, detail.body, 'cancelled', 'Ride recovered')]);
    expect(closures.map(r => r.status).sort()).toEqual([200, 409]);
    expect((await ProviderProfile.findById(repairProfile._id)).activeJobs).toBe(0);
    expect((await ServiceRequest.findById(job._id)).shareLiveLocation.traveler).toBe(false);
  });

  test('tow escalation is idempotent and parent closure requires completed linked work', async () => {
    const initial = (await createJob().expect(201)).body;
    const escalate = () => route(owner, 'post', '/requests/' + initial._id + '/tow-escalations',
      { reason: 'Need recovery', expectedVersion: initial.version });
    const result = (await escalate().expect(201)).body;
    const replay = (await escalate().expect(200)).body;
    expect(replay.childTow._id).toBe(result.childTow._id);
    expect(result.childTow.shareLiveLocation).toEqual({ traveler: false, provider: false });
    await advance(owner, result.parent, 'completed').expect(409);
    await offerTo(result.childTow._id, repairProfile.id).expect(400);
    const offered = await offerTo(result.childTow._id, towProfile.id).expect(201);
    await decide(tow, offered.body.offer._id).expect(200);
    let child = (await route(tow, 'get', '/requests/' + result.childTow._id)).body;
    for (const next of ['en_route', 'arrived', 'in_service', 'completed']) child = (await advance(tow, child, next).expect(200)).body;
    await advance(owner, result.parent, 'completed').expect(200);
    const rate = () => route(owner, 'post', '/requests/' + child._id + '/ratings', { score: 4, comment: 'Recovered' });
    await rate().expect(201);
    await rate().expect(409);
    const rated = await route(owner, 'get', '/requests/' + child._id).expect(200);
    expect(rated.body.rating.score).toBe(4);
    expect((await ProviderProfile.findById(towProfile._id)).ratingCount).toBe(1);
  });

  test('server expires an unanswered offer and lets its traveler select again', async () => {
    const job = (await createJob().expect(201)).body;
    const first = (await offerTo(job._id, repairProfile.id).expect(201)).body;
    await Offer.updateOne({ _id: first.offer._id }, { expiresAt: new Date(Date.now() - 1000) });
    await sweepExpired(null);
    expect((await ServiceRequest.findById(job._id)).state).toBe('searching');
    await decide(mechanic, first.offer._id).expect(409);
    const second = (await offerTo(job._id, repairProfile.id).expect(201)).body;
    await decide(mechanic, second.offer._id, 'reject').expect(200);
    expect((await ServiceRequest.findById(job._id)).state).toBe('searching');
  });
});
