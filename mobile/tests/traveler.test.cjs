const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { symptomGroups, initialService, pickupPoint, buildRequest, dispatchOffer } = require('../src/traveler/journey.js');

test('traveler symptom options cover every ML symptom code exactly once', () => {
  const schema = fs.readFileSync(path.join(__dirname, '../../ml-service/app/schemas.py'), 'utf8');
  const definitions = schema.split('class SymptomCode(str, Enum):')[1].split('class PredictionRequest')[0];
  const codes = [...definitions.matchAll(/= "(\w+)"/g)].map(match => match[1]).sort();
  assert.deepEqual(symptomGroups.flatMap(([, options]) => Object.keys(options)).sort(), codes);
});

test('manual choice overrides a prediction and uncertain results require a choice', () => {
  const prediction = { id: 'prediction-id', category: 'engine', uncertain: false };
  const details = { vehicle: { _id: 'car-id' }, symptoms: ['loss_of_power'], category: 'fuel_delivery',
    prediction, point: pickupPoint('6.91', '79.83'), radius: '12' };
  assert.equal(initialService(prediction), 'engine');
  assert.equal(initialService({ ...prediction, uncertain: true }), '');
  assert.equal(initialService(null), '');
  const request = buildRequest(details);
  assert.equal(request.selectedCategory, 'fuel_delivery');
  assert.equal(request.predictionId, prediction.id);
  assert.equal(request.searchRadiusKm, 12);
  assert.equal(request.locationConsent, true);
  const tow = buildRequest({ ...details, vehicle: { _id: 'tuk-id', type: 'tuk_tuk' }, symptoms: [], category: 'towing', prediction: null });
  assert.equal(tow.selectedCategory, 'towing');
  assert.equal(tow.vehicleId, 'tuk-id');
  assert.deepEqual(tow.symptoms, []);
  assert.equal(tow.predictionId, undefined);
});

test('a manual pickup accepts negative and zero coordinates and rejects blank or out-of-bounds input', () => {
  assert.deepEqual(pickupPoint('0', '-180'), { latitude: 0, longitude: -180 });
  for (const [lat, lon] of [['', '0'], ['5', '  '], ['x', '10'], ['90.1', '0'], ['0', '181']]) {
    assert.equal(pickupPoint(lat, lon), null);
  }
});

test('an interrupted offer retains its request ID and a replay of an offered request skips redispatch', async () => {
  const payload = { clientRequestId: 'one-attempt' };
  const calls = [];
  let state = 'searching';
  const api = async (route, options) => {
    calls.push({ route, options });
    if (route === '/requests') return { _id: 'existing', state };
    state = 'offered';
    throw new Error('Connection lost.');
  };
  const pending = await dispatchOffer(api, payload, 'mechanic');
  assert.equal(pending.id, 'existing');
  assert.match(pending.notice, /status/);
  assert.deepEqual(await dispatchOffer(api, payload, 'mechanic'), { id: 'existing' });
  assert.deepEqual(calls.map(call => call.route), ['/requests', '/requests/existing/offers', '/requests']);
  assert.equal(calls[0].options.body, calls[2].options.body);
});
