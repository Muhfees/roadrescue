const test = require('node:test');
const assert = require('node:assert/strict');
const { nextJobStep, offerSecondsLeft, profileFields, profilePayload } = require('../src/provider/providerModel.js');

test('offers expire at their server timestamp, including after returning from the background', () => {
  const expiresAt = '2026-11-01T16:00:00Z';
  const expiry = Date.parse(expiresAt);
  assert.equal(offerSecondsLeft(expiresAt, expiry - 90_000), 90);
  assert.equal(offerSecondsLeft(expiresAt, expiry - 1), 1);
  assert.equal(offerSecondsLeft(expiresAt, expiry), 0);
  assert.equal(offerSecondsLeft(expiresAt, expiry + 60_000), 0);
  assert.equal(offerSecondsLeft(undefined, expiry), 0);
});

test('provider actions follow the job lifecycle and require an explicitly completed linked tow to close the parent', () => {
  for (const [state, next] of [
    ['assigned', 'en_route'], ['en_route', 'arrived'], ['arrived', 'in_service'], ['in_service', 'completed'],
  ]) assert.equal(nextJobStep({ state }).state, next);
  for (const state of ['searching', 'offered', 'completed', 'cancelled']) {
    assert.equal(nextJobStep({ state }), null);
  }
  for (const state of ['searching', 'en_route', 'cancelled']) {
    assert.equal(nextJobStep({ state: 'awaiting_tow', linkedTow: { state } }), null);
  }
  assert.equal(nextJobStep({ state: 'awaiting_tow', linkedTow: { state: 'completed' } }).state, 'completed');
});

test('new providers opt into discovery explicitly and can support tuk-tuk towing without a fault specialty', () => {
  const fields = profileFields(null, { displayName: 'Hill Service' });
  assert.equal(fields.serviceLocationConsent, false);
  assert.throws(() => profilePayload(fields), /vehicle type/);
  const input = { ...fields, vehicleTypes: ['tuk_tuk'], towing: true };
  assert.throws(() => profilePayload(input), /latitude/);
  const saved = profilePayload({ ...input, latitude: '0', longitude: '0', equipment: 'Winch, Jack, Winch' });
  assert.deepEqual(saved.serviceBase, { latitude: 0, longitude: 0 });
  assert.deepEqual(saved.vehicleTypes, ['tuk_tuk']);
  assert.deepEqual(saved.equipment, ['Winch', 'Jack']);
  assert.equal(saved.towing, true);
  assert.equal(saved.approximatePrice, null);
  assert.equal(saved.serviceLocationConsent, false);
});

test('editing preserves an existing profile including zero fee and validates the supported service area and workload', () => {
  const profile = {
    displayName: 'Travel Support', vehicleTypes: ['motorcycle'], equipment: [], specialties: ['brake'],
    towing: false, serviceBase: { latitude: 6.92, longitude: 79.87 }, serviceRadiusKm: 25,
    currency: 'LKR', approximatePrice: 0, workloadLimit: 1, serviceLocationConsent: true,
  };
  const fields = profileFields(profile, {});
  assert.deepEqual(profilePayload(fields), profile);
  assert.throws(() => profilePayload({ ...fields, workloadLimit: '1.5' }), /whole number/);
  assert.throws(() => profilePayload({ ...fields, latitude: '91' }), /latitude/);
  assert.throws(() => profilePayload({ ...fields, longitude: '181' }), /longitude/);
  assert.throws(() => profilePayload({ ...fields, serviceRadiusKm: '101' }), /radius/);
  assert.throws(() => profilePayload({ ...fields, approximatePrice: '-1' }), /fee/);
});
