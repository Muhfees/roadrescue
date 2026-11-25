const activeStates = new Set(['assigned', 'en_route', 'arrived', 'in_service', 'awaiting_tow']);

function mobileRole(user) {
  return user?.role === 'traveler' || user?.role === 'provider' ? user.role : null;
}

function isTrackable(request) {
  return Boolean(request?.assignedProviderId && activeStates.has(request.state));
}

function validPoint(point) {
  return Number.isFinite(point?.latitude) && Math.abs(point.latitude) <= 90 &&
    Number.isFinite(point?.longitude) && Math.abs(point.longitude) <= 180;
}

// Events invalidate HTTP data. A repeated event must never replay a mutation.
function eventFilter() {
  const seen = new Set();
  return event => {
    if (!event?.eventId) return true;
    if (seen.has(event.eventId)) return false;
    seen.add(event.eventId);
    if (seen.size > 128) seen.delete(seen.values().next().value);
    return true;
  };
}

module.exports = { mobileRole, isTrackable, validPoint, eventFilter };
