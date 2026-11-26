const test = require('node:test');
const assert = require('node:assert/strict');
const { dispatch, policies, rank } = require('./dispatch.cjs');

function provider(id, longitude, overrides = {}) {
  return {
    _id: id, displayName: id, serviceBase: { latitude: 0, longitude }, serviceRadiusKm: 25,
    vehicleTypes: ['car'], specialties: ['battery'], towing: true, approvalStatus: 'approved',
    serviceLocationConsent: true, status: 'online', activeJobs: 0, workloadLimit: 2,
    ratingAverage: 4, ratingCount: 1, ...overrides,
  };
}

function world(providers, category = 'battery') {
  return {
    recordId: 'test', pickup: { latitude: 0, longitude: 0 },
    criteria: { category, vehicleType: 'car', maxRadiusKm: 25 }, requiredService: category, providers,
    previous: Object.fromEntries(providers.map(p => [p._id, { status: p.status, activeJobs: p.activeJobs }])),
    responses: Object.fromEntries(providers.map(p => [p._id, { decision: 'accepted', seconds: 10 }])),
  };
}

test('specialty and nearest comparisons change the ranking signal and preserve the original profiles', () => {
  const s = world([provider('plain', .01, { specialties: [], ratingAverage: 4.1 }), provider('expert', .02)]);
  assert.equal(dispatch('full', s).assigned, 'expert');
  assert.equal(dispatch('without_fault', s).assigned, 'plain');
  assert.equal(dispatch('nearest', s).assigned, 'plain');
  assert.equal(dispatch('full', s).compatible, 1);
  assert.equal(dispatch('without_fault', s).compatible, 0);
  assert.deepEqual(rank('stale', s), rank('full', s));
});

test('nearest uses unrounded distance and retains generation order on exact ties', () => {
  const s = world([provider('far', .0102, { ratingAverage: 5 }),
    provider('close', .0101), provider('also-close', .0101, { ratingAverage: 4.9 })]);
  const ranked = rank('nearest', s);
  assert.equal(new Set(ranked.map(p => p.distanceKm)).size, 1);
  assert.deepEqual(ranked.map(p => p.providerId), ['close', 'also-close', 'far']);
});

test('all policies enforce the shared approval, consent, vehicle, towing, radius and availability filters', () => {
  const s = world([
    provider('pending', .01, { approvalStatus: 'pending' }), provider('private', .01, { serviceLocationConsent: false }),
    provider('bike', .01, { vehicleTypes: ['motorcycle'] }), provider('no-truck', .01, { towing: false }),
    provider('outside-provider', .02, { serviceRadiusKm: 1 }), provider('outside-search', .26, { serviceRadiusKm: 40 }),
    provider('busy', .01, { status: 'busy' }), provider('full', .01, { activeJobs: 2 }),
    provider('qualified', .01, { specialties: [] }),
  ], 'towing');
  for (const policy of policies) {
    const result = dispatch(policy, s);
    assert.equal(result.eligible, 1);
    assert.equal(result.assigned, 'qualified');
    assert.equal(result.success, 1);
  }
});

test('stale capacity is rechecked at dispatch and retries charge the specified elapsed time', () => {
  const s = world([provider('now-full', .01, { activeJobs: 2 }), provider('second', .03), provider('third', .05)]);
  s.previous['now-full'].activeJobs = 0;
  s.responses.second = { decision: 'expired', seconds: 90 };
  const stale = dispatch('stale', s);
  assert.equal(stale.trace, 'now-full:unavailable|second:expired|third:accepted');
  assert.equal(stale.assignmentSeconds, 1 + 91 + 11);
  assert.equal(dispatch('full', s).assignmentSeconds, 91 + 11);
});

test('dispatch ends on an unsuitable acceptance or after three unsuccessful distinct offers', () => {
  const s = world([provider('a', .01), provider('b', .02, { specialties: [] }), provider('c', .03), provider('d', .04)]);
  s.responses.a = { decision: 'declined', seconds: 5 };
  const unsuitable = dispatch('nearest', s);
  assert.equal(unsuitable.trace, 'a:declined|b:accepted');
  assert.equal(unsuitable.assignmentSeconds, 17);
  assert.equal(unsuitable.success, 0);
  s.responses.b = s.responses.c = { decision: 'expired', seconds: 90 };
  const exhausted = dispatch('nearest', s);
  assert.equal(exhausted.trace, 'a:declined|b:expired|c:expired');
  assert.equal(exhausted.elapsedSeconds, 188);
  assert.equal(exhausted.assigned, null);
  assert.equal(exhausted.assignmentSeconds, null);
  assert.equal(exhausted.etaMinutes, null);
  const empty = dispatch('full', world([]));
  assert.equal(empty.firstOutcome, 'no_candidate');
  assert.equal(empty.attempts, 0);
  assert.equal(empty.compatible, null);
});
