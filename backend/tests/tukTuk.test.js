const request = require('supertest');
const jwt = require('jsonwebtoken');
const { Types } = require('mongoose');
const app = require('../src/app');
const { JWT_SECRET } = require('../src/middleware/auth');
const User = require('../src/models/User');
const Vehicle = require('../src/models/Vehicle');
const ProviderProfile = require('../src/models/ProviderProfile');
const ServiceRequest = require('../src/models/ServiceRequest');

const ownerId = new Types.ObjectId();
const authorization = 'Bearer ' + jwt.sign({ id: ownerId.toString() }, JWT_SECRET);
const vehicle = new Vehicle({ ownerId, type: 'tuk_tuk' });
const pickupLocation = { latitude: 8.75, longitude: 80.49 };

function provider(displayName, vehicleTypes, towing) {
  return new ProviderProfile({
    userId: new Types.ObjectId(), displayName, vehicleTypes, towing,
    approvalStatus: 'approved', status: 'online', serviceLocationConsent: true,
    specialties: ['tyre_wheel'], serviceBase: pickupLocation
  });
}

const providers = [
  provider('Garage', ['car', 'motorcycle'], true),
  provider('Three-wheel repair', ['tuk_tuk'], false),
  provider('Three-wheel recovery', ['tuk_tuk'], true)
];

beforeEach(() => {
  jest.spyOn(User, 'findById').mockReturnValue({
    select: async () => ({ _id: ownerId, role: 'traveler' })
  });
});
afterEach(() => jest.restoreAllMocks());

test('registers a tuk-tuk for the signed-in owner', async () => {
  jest.spyOn(Vehicle.prototype, 'save').mockImplementation(function () {
    return this.validate();
  });
  const res = await request(app).post('/api/v1/vehicles')
    .set('Authorization', authorization).send({ type: 'tuk_tuk' });
  expect(res.status).toBe(201);
  expect(res.body).toMatchObject({ type: 'tuk_tuk', ownerId: ownerId.toString() });
});

test.each([
  ['tyre_wheel', ['Three-wheel recovery', 'Three-wheel repair']],
  ['towing', ['Three-wheel recovery']]
])('matches a tuk-tuk to compatible providers for %s', async (category, names) => {
  await Promise.all(providers.map(profile => profile.validate()));
  jest.spyOn(Vehicle, 'findOne').mockResolvedValue(vehicle);
  jest.spyOn(ProviderProfile, 'find').mockResolvedValue(providers);
  const res = await request(app).post('/api/v1/providers/recommendations')
    .set('Authorization', authorization).send({ vehicleId: vehicle.id, category, pickupLocation, locationConsent: true });
  expect(res.status).toBe(200);
  expect(Vehicle.findOne).toHaveBeenCalledWith({ _id: vehicle.id, ownerId });
  expect(res.body.candidates.map(p => p.displayName).sort()).toEqual(names);
});

test('directs tuk-tuk travelers to manual selection before calling the model', async () => {
  jest.spyOn(Vehicle, 'findOne').mockResolvedValue(vehicle);
  const mlCall = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('Unexpected ML call'));
  const res = await request(app).post('/api/v1/predictions')
    .set('Authorization', authorization).send({ vehicleId: vehicle.id, symptoms: ['visible_tyre_damage'] });
  expect(res.status).toBe(422);
  expect(res.body.code).toBe('PREDICTION_UNSUPPORTED_VEHICLE');
  expect(mlCall).not.toHaveBeenCalled();
});

test('declines dispatch to a towing provider that cannot service a tuk-tuk', async () => {
  jest.spyOn(require('mongoose').connection, 'transaction').mockImplementation(run => run(null));
  const job = new ServiceRequest({
    travelerId: ownerId, vehicleId: vehicle._id, selectedCategory: 'towing', pickupLocation
  });
  jest.spyOn(ServiceRequest, 'findOne').mockResolvedValue(job);
  jest.spyOn(Vehicle, 'findOne').mockResolvedValue(vehicle);
  jest.spyOn(ProviderProfile, 'findById').mockResolvedValue(providers[0]);
  const res = await request(app).post(`/api/v1/requests/${job.id}/offers`)
    .set('Authorization', authorization).send({ providerId: providers[0].id });
  expect(res.status).toBe(400);
  expect(res.body.message).toMatch(/ineligible/);
});
