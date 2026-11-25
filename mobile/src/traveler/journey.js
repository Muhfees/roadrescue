export const vehicleTypes = { car: 'Car', motorcycle: 'Motorcycle', tuk_tuk: 'Tuk-tuk' };
export const ageGroups = {
  under_5_years: 'Under 5 years', '5_to_9_years': '5–9 years', '10_plus_years': '10+ years', unknown: 'Unsure',
};
export const services = {
  battery_starting: 'Battery & starting', electrical: 'Electrical', engine: 'Engine',
  cooling_overheating: 'Cooling & overheating', tyre_wheel: 'Tyres & wheels', brake: 'Brakes',
  fuel_delivery: 'Fuel delivery', transmission_drivetrain: 'Transmission & drivetrain', towing: 'Towing',
};
export const states = {
  searching: 'Finding a provider', offered: 'Waiting for a reply', assigned: 'Provider assigned',
  en_route: 'Provider on the way', arrived: 'Provider arrived', in_service: 'Service in progress',
  awaiting_tow: 'Awaiting towing', completed: 'Completed', cancelled: 'Cancelled',
};
export const symptomGroups = [
  ['Starting & power', {
    does_not_start: 'Engine won’t start', weak_cranking: 'Engine turns over slowly', clicking_on_start: 'Clicking when starting',
    dim_lights: 'Lights are dim', electrical_accessories_fail: 'Electrical accessories stopped working',
    intermittent_electrical_power: 'Electrical power cuts in and out', warning_light: 'Warning light is on',
  }],
  ['While moving', {
    loss_of_power: 'Losing power', stalling: 'Engine cuts out', rough_running: 'Engine runs unevenly',
    unusual_noise: 'Unusual noise', vibration: 'Unusual vibration', difficulty_shifting: 'Hard to change gears',
    drive_not_engaging: 'Engine revs but vehicle stays still',
  }],
  ['Heat, leaks & fuel', {
    high_temperature_indication: 'High temperature reading', steam: 'Visible steam', smoke: 'Visible smoke',
    visible_leak: 'Fluid leaking', low_fuel_indication: 'Low fuel warning',
  }],
  ['Tyres & brakes', {
    tyre_pressure_loss: 'Tyre looks flat', visible_tyre_damage: 'Visible tyre damage', poor_braking: 'Weak braking',
    brake_noise: 'Noise when braking',
  }],
];

export function idOf(value) {
  return typeof value === 'object' && value !== null ? value._id || value.id : value;
}

export function vehicleName(vehicle) {
  if (!vehicle) return 'Vehicle';
  return [vehicle.make, vehicle.model].filter(Boolean).join(' ') || vehicleTypes[vehicle.type] || 'Vehicle';
}

export function pickupPoint(latitude, longitude) {
  if (!String(latitude ?? '').trim() || !String(longitude ?? '').trim()) return null;
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { latitude: lat, longitude: lon };
}

export function initialService(prediction) {
  return prediction && !prediction.uncertain && services[prediction.category] ? prediction.category : '';
}

export function buildRequest({ vehicle, symptoms, category, point, radius, prediction }) {
  return {
    clientRequestId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    vehicleId: idOf(vehicle), symptoms, selectedCategory: category, searchPoint: point,
    locationConsent: true, searchRadiusKm: Number(radius),
    ...(prediction?.id && { predictionId: prediction.id }),
  };
}

export async function dispatchOffer(api, payload, providerId) {
  const request = await api('/requests', { method: 'POST', body: payload });
  const id = idOf(request);
  if (request.state === 'searching') {
    try {
      await api('/requests/' + id + '/offers', { method: 'POST', body: { providerId } });
    } catch (err) {
      return { id, notice: err.message + ' Check request status before trying again.' };
    }
  }
  return { id };
}

export function isTerminal(state) {
  return state === 'completed' || state === 'cancelled';
}
