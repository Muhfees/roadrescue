/**
 * Multi-Criteria Provider Ranking Engine (AHP / Weighted Distance + ETA + Rating + Workload)
 * Implements FR-08, FR-09, and FR-21
 */

// Haversine formula to compute great-circle distance in kilometers
function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Estimate arrival time in minutes (assuming 35 km/h urban/suburban average speed in Sri Lanka)
function estimateEtaMinutes(distanceKm) {
  const avgSpeedKmH = 35.0;
  const dispatchDelayMinutes = 5.0;
  return Math.round((distanceKm / avgSpeedKmH) * 60 + dispatchDelayMinutes);
}

/**
 * Filter and Rank eligible providers
 * @param {Array} providers - All candidate provider profiles from database
 * @param {Object} searchPoint - { latitude, longitude }
 * @param {Object} criteria - { vehicleType, category, maxRadiusKm }
 */
function rankProviders(providers, searchPoint, criteria) {
  const { vehicleType, category, maxRadiusKm = 25.0 } = criteria;

  const eligible = [];

  for (const provider of providers) {
    // 1. Hard Eligibility Filters
    if (provider.approvalStatus !== 'approved') continue;
    if (provider.status !== 'online') continue;
    if (!provider.serviceLocationConsent) continue;
    if (provider.activeJobs >= provider.workloadLimit) continue;

    // Vehicle compatibility filter (Car vs Motorcycle)
    if (!provider.vehicleTypes.includes(vehicleType)) continue;

    // Towing check
    if (category === 'towing' && !provider.towing) continue;

    // Distance check
    const distanceKm = haversineDistanceKm(
      searchPoint.latitude,
      searchPoint.longitude,
      provider.serviceBase.latitude,
      provider.serviceBase.longitude
    );

    // Dual-radius boundary constraint
    if (distanceKm > maxRadiusKm || distanceKm > provider.serviceRadiusKm) continue;

    const etaMinutes = estimateEtaMinutes(distanceKm);

    // 2. Multi-Criteria Scoring (Normalized 0.0 - 1.0, Higher is Better)
    // AHP Weights based on Phase 1 Empirical Driver & Mechanic Survey:
    // ETA: 35%, Rating: 25%, Specialty Match: 20%, Workload Availability: 10%, Price: 10%
    const etaScore = Math.max(0, 1.0 - (etaMinutes / 90.0)); // 0 at 90+ mins
    const ratingScore = (provider.ratingAverage || 5.0) / 5.0;
    const specialtyMatch = provider.specialties.includes(category) ? 1.0 : 0.4;
    const workloadScore = 1.0 - (provider.activeJobs / provider.workloadLimit);
    const priceScore = 0.8; // Baseline normalization

    const compositeScore =
      0.35 * etaScore +
      0.25 * ratingScore +
      0.20 * specialtyMatch +
      0.10 * workloadScore +
      0.10 * priceScore;

    eligible.push({
      providerId: provider._id,
      displayName: provider.displayName,
      ratingAverage: provider.ratingAverage,
      ratingCount: provider.ratingCount,
      distanceKm: Math.round(distanceKm * 10) / 10,
      estimatedArrivalMinutes: etaMinutes,
      specialtyMatch: provider.specialties.includes(category),
      towingEquipped: provider.towing,
      score: Math.round(compositeScore * 1000) / 1000,
      etaSource: 'estimated',
      etaMinutes,
      rating: provider.ratingCount ? provider.ratingAverage : null,
      approximatePrice: provider.approximatePrice ?? null,
      currency: provider.currency ?? null,
      towing: provider.towing,
      compositeScore: Math.round(compositeScore * 1000) / 1000
    });
  }

  // Sort descending by composite ranking score
  eligible.sort((a, b) => b.compositeScore - a.compositeScore);

  return eligible;
}

module.exports = {
  haversineDistanceKm,
  estimateEtaMinutes,
  rankProviders
};
