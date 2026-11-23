const { haversineDistanceKm, estimateEtaMinutes, rankProviders } = require('../src/services/matchingEngine');

describe('Multi-Criteria Provider Matching Engine (FR-08, FR-09)', () => {
  const mockProviders = [
    {
      _id: 'prov-01',
      displayName: 'Vavuniya City Auto Garage',
      approvalStatus: 'approved',
      status: 'online',
      serviceLocationConsent: true,
      activeJobs: 1,
      workloadLimit: 3,
      vehicleTypes: ['car'],
      specialties: ['battery_starting', 'engine'],
      towing: false,
      ratingAverage: 4.8,
      ratingCount: 25,
      serviceRadiusKm: 30.0,
      serviceBase: { latitude: 8.7514, longitude: 80.4971 } // ~1.5 km away
    },
    {
      _id: 'prov-02',
      displayName: 'Northern Two-Wheeler Clinic',
      approvalStatus: 'approved',
      status: 'online',
      serviceLocationConsent: true,
      activeJobs: 0,
      workloadLimit: 2,
      vehicleTypes: ['motorcycle'],
      specialties: ['tyre_wheel', 'battery_starting'],
      towing: false,
      ratingAverage: 4.9,
      ratingCount: 15,
      serviceRadiusKm: 20.0,
      serviceBase: { latitude: 8.7550, longitude: 80.5010 }
    },
    {
      _id: 'prov-03',
      displayName: 'Busy Workshop',
      approvalStatus: 'approved',
      status: 'online',
      serviceLocationConsent: true,
      activeJobs: 3, // At capacity!
      workloadLimit: 3,
      vehicleTypes: ['car'],
      specialties: ['engine'],
      towing: true,
      serviceRadiusKm: 25.0,
      serviceBase: { latitude: 8.7500, longitude: 80.4900 }
    },
    {
      _id: 'prov-04',
      displayName: 'Heavy Recovery Towing Services',
      approvalStatus: 'approved',
      status: 'online',
      serviceLocationConsent: true,
      activeJobs: 0,
      workloadLimit: 2,
      vehicleTypes: ['car', 'motorcycle'],
      specialties: ['transmission_drivetrain'],
      towing: true,
      ratingAverage: 4.7,
      ratingCount: 10,
      serviceRadiusKm: 50.0,
      serviceBase: { latitude: 8.7600, longitude: 80.5100 }
    }
  ];

  const searchPoint = { latitude: 8.7540, longitude: 80.4990 };

  test('haversineDistanceKm calculates accurate geographic distance', () => {
    const dist = haversineDistanceKm(8.7540, 80.4990, 8.7514, 80.4971);
    expect(dist).toBeGreaterThan(0.2);
    expect(dist).toBeLessThan(1.0);
  });

  test('estimateEtaMinutes returns sensible travel time', () => {
    const eta = estimateEtaMinutes(10); // 10 km at 35 km/h + 5 min dispatch
    expect(eta).toBeGreaterThan(15);
    expect(eta).toBeLessThan(30);
  });

  test('filters out providers at workload limit', () => {
    const ranked = rankProviders(mockProviders, searchPoint, {
      vehicleType: 'car',
      category: 'engine',
      maxRadiusKm: 25.0
    });
    const busyIds = ranked.map(p => p.providerId);
    expect(busyIds).not.toContain('prov-03');
  });

  test('filters out incompatible vehicle types (car vs motorcycle)', () => {
    const carRanked = rankProviders(mockProviders, searchPoint, {
      vehicleType: 'car',
      category: 'battery_starting'
    });
    expect(carRanked.map(p => p.providerId)).toContain('prov-01');
    expect(carRanked.map(p => p.providerId)).not.toContain('prov-02'); // Motorcycle only

    const bikeRanked = rankProviders(mockProviders, searchPoint, {
      vehicleType: 'motorcycle',
      category: 'battery_starting'
    });
    expect(bikeRanked.map(p => p.providerId)).toContain('prov-02');
    expect(bikeRanked.map(p => p.providerId)).not.toContain('prov-01'); // Car only
  });

  test('filters for towing capability when towing category is requested', () => {
    const towRanked = rankProviders(mockProviders, searchPoint, {
      vehicleType: 'car',
      category: 'towing'
    });
    expect(towRanked.length).toBe(1);
    expect(towRanked[0].providerId).toBe('prov-04');
    expect(towRanked[0].towingEquipped).toBe(true);
  });

  test('ranks eligible providers with highest composite score first', () => {
    const ranked = rankProviders(mockProviders, searchPoint, {
      vehicleType: 'car',
      category: 'battery_starting'
    });
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked[0].compositeScore).toBeGreaterThanOrEqual(ranked[ranked.length - 1].compositeScore);
  });
});
