// Replay frozen synthetic requests through the same ranking function as the gateway.
const { createReadStream } = require('node:fs');
const { createGunzip } = require('node:zlib');
const { createInterface } = require('node:readline');
const { haversineDistanceKm, rankProviders } = require('../../backend/src/services/matchingEngine');

const policies = ['full', 'nearest', 'without_fault', 'stale'];

function rank(policy, { providers, previous, pickup, criteria }) {
  let profiles = providers;
  if (policy === 'stale') {
    profiles = providers.map(p => ({ ...p, ...previous[p._id] }));
  } else if (policy === 'without_fault') {
    profiles = providers.map(p => ({ ...p, specialties: [] }));
  }
  const ranked = rankProviders(profiles, pickup, criteria);
  if (policy !== 'nearest') return ranked;

  // Start from generation order so a distance tie cannot inherit the composite score.
  const eligible = new Map(ranked.map(candidate => [candidate.providerId, candidate]));
  return providers.filter(p => eligible.has(p._id)).map(p => ({
    candidate: eligible.get(p._id),
    distance: haversineDistanceKm(pickup.latitude, pickup.longitude, p.serviceBase.latitude, p.serviceBase.longitude),
  })).sort((a, b) => a.distance - b.distance).map(item => item.candidate);
}

function dispatch(policy, scenario) {
  const ranked = rank(policy, scenario);
  const providers = new Map(scenario.providers.map(p => [p._id, p]));
  const trace = [];
  let elapsed = 0;
  let assigned = null;
  let compatible = null;
  let eta = null;
  for (const candidate of ranked.slice(0, 3)) {
    const provider = providers.get(candidate.providerId);
    const available = provider.status === 'online' && provider.activeJobs < provider.workloadLimit;
    const response = scenario.responses[provider._id];
    const outcome = available ? response.decision : 'unavailable';
    elapsed += 1 + (available ? response.seconds : 0);
    trace.push({ provider: provider._id, outcome });
    if (outcome === 'accepted') {
      assigned = provider._id;
      const supportsService = scenario.requiredService === 'towing'
        ? provider.towing : provider.specialties.includes(scenario.requiredService);
      compatible = Number(provider.vehicleTypes.includes(scenario.criteria.vehicleType) && supportsService);
      eta = candidate.etaMinutes;
      break;
    }
  }
  return {
    recordId: scenario.recordId, policy, eligible: ranked.length, attempts: trace.length,
    trace: trace.map(item => item.provider + ':' + item.outcome).join('|'),
    firstOutcome: trace[0]?.outcome ?? 'no_candidate', assigned, compatible,
    success: compatible ?? 0, elapsedSeconds: elapsed, assignmentSeconds: assigned ? elapsed : null,
    etaMinutes: eta,
  };
}

async function main() {
  const source = createReadStream(process.argv[2]);
  const input = source.pipe(createGunzip());
  source.on('error', error => input.destroy(error));
  const lines = createInterface({ input, crlfDelay: Infinity });
  for await (const line of lines) {
    const scenario = JSON.parse(line);
    const rows = policies.map(policy => dispatch(policy, scenario));
    process.stdout.write(JSON.stringify(rows) + '\n');
  }
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { dispatch, policies, rank };
