export const stateLabels = {
  searching: 'Finding a provider',
  offered: 'Offer sent',
  assigned: 'Assigned',
  en_route: 'En route',
  arrived: 'At pickup',
  in_service: 'Service in progress',
  awaiting_tow: 'Awaiting tow',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const nextStep = {
  assigned: { state: 'en_route', label: 'Start trip to pickup' },
  en_route: { state: 'arrived', label: 'Mark as arrived' },
  arrived: { state: 'in_service', label: 'Start service' },
  in_service: { state: 'completed', label: 'Complete job' },
};

export function nextJobStep(job) {
  if (job.state === 'awaiting_tow' && job.linkedTow?.state === 'completed') {
    return { state: 'completed', label: 'Close original job' };
  }
  return nextStep[job.state] || null;
}

export function offerSecondsLeft(expiresAt, now = Date.now()) {
  const remaining = Date.parse(expiresAt) - now;
  return Number.isFinite(remaining) ? Math.max(0, Math.ceil(remaining / 1000)) : 0;
}

export function profileFields(profile, user) {
  return {
    displayName: profile?.displayName || user.displayName || '',
    vehicleTypes: profile?.vehicleTypes || [],
    specialties: profile?.specialties || [],
    equipment: (profile?.equipment || []).join(', '),
    towing: profile?.towing ?? false,
    workloadLimit: String(profile?.workloadLimit ?? 3),
    approximatePrice: String(profile?.approximatePrice ?? ''),
    currency: profile?.currency || 'LKR',
    latitude: String(profile?.serviceBase?.latitude ?? ''),
    longitude: String(profile?.serviceBase?.longitude ?? ''),
    serviceRadiusKm: String(profile?.serviceRadiusKm ?? 25),
    serviceLocationConsent: profile?.serviceLocationConsent ?? false,
  };
}

function readNumber(raw, min, max, label) {
  const n = Number(raw);
  if (!String(raw).trim() || !Number.isFinite(n) || n < min || n > max) {
    throw new Error(`Enter a ${label} between ${min} and ${max}.`);
  }
  return n;
}

export function profilePayload(fields) {
  const displayName = fields.displayName.trim();
  if (!displayName) throw new Error('Enter the name travelers will see.');
  if (!fields.vehicleTypes.length) throw new Error('Choose at least one vehicle type.');
  const workloadLimit = readNumber(fields.workloadLimit, 1, 20, 'job limit');
  if (!Number.isInteger(workloadLimit)) throw new Error('The job limit must be a whole number.');
  const approximatePrice = fields.approximatePrice.trim() ? Number(fields.approximatePrice) : null;
  const currency = fields.currency.trim().toUpperCase();
  if (approximatePrice !== null && (!Number.isFinite(approximatePrice) || approximatePrice < 0)) {
    throw new Error('Enter a non-negative estimated callout fee.');
  }
  if (approximatePrice !== null && !/^[A-Z]{3}$/.test(currency)) {
    throw new Error('Enter the three-letter currency for your fee.');
  }
  return {
    displayName,
    vehicleTypes: fields.vehicleTypes,
    specialties: fields.specialties,
    equipment: [...new Set(fields.equipment.split(',').map(item => item.trim()).filter(Boolean))],
    towing: fields.towing,
    workloadLimit,
    approximatePrice,
    currency: approximatePrice === null ? null : currency,
    serviceBase: {
      latitude: readNumber(fields.latitude, -90, 90, 'latitude'),
      longitude: readNumber(fields.longitude, -180, 180, 'longitude'),
    },
    serviceRadiusKm: readNumber(fields.serviceRadiusKm, 1, 100, 'service radius'),
    serviceLocationConsent: fields.serviceLocationConsent,
  };
}
