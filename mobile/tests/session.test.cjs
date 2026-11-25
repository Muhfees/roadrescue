const test = require('node:test');
const assert = require('node:assert/strict');
const { mobileRole, eventFilter, isTrackable, validPoint } = require('../src/sessionRules');
const { createLocationFeed } = require('../src/locationFeed');

test('only the two mobile roles open the signed-in client', () => {
  assert.equal(mobileRole({ role: 'admin' }), null);
  assert.equal(mobileRole(null), null);
  for (const role of ['provider', 'traveler']) assert.equal(mobileRole({ role }), role);
});

test('duplicate socket messages refresh once, reconnect without an event still refreshes', () => {
  const accept = eventFilter();
  assert.equal(accept({ eventId: 'first' }), true);
  assert.equal(accept({ eventId: 'first' }), false);
  assert.equal(accept(), true);
});

test('sharing needs an assigned counterparty and an active request', () => {
  for (const state of ['assigned', 'arrived', 'in_service', 'awaiting_tow', 'en_route']) {
    assert.equal(isTrackable({ state, assignedProviderId: 'p' }), true);
    assert.equal(isTrackable({ state }), false);
  }
  for (const state of ['searching', 'offered', 'cancelled', 'completed']) {
    assert.equal(isTrackable({ state, assignedProviderId: 'p' }), false);
  }
  assert.equal(validPoint({ latitude: 0, longitude: 0 }), true);
  assert.equal(validPoint({ latitude: -91, longitude: 0 }), false);
});

test('withdrawing consent blocks late fixes and disposes pending native watches', async () => {
  let finish, receive, removed = 0;
  const points = [];
  const feed = createLocationFeed();
  const started = feed.start(fn => {
    receive = fn;
    return new Promise(resolve => { finish = () => resolve({ remove: () => removed++ }); });
  }, coords => points.push(coords));
  const point = { latitude: 8, longitude: 80 };
  receive({ latitude: NaN, longitude: 0 });
  receive(point);
  feed.stop();
  receive(point);
  finish();
  await started;
  assert.deepEqual(points, [point]);
  assert.equal(removed, 1);
});
