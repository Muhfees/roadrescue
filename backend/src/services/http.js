const mongoose = require('mongoose');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireThat(condition, status, message) {
  if (!condition) throw new HttpError(status, message);
}

function endpoint(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
}

function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);
  let status = err.status || 500;
  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) status = 400;
  if (err.code === 11000) status = 409;
  const code = {400: 'BAD_REQUEST', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT'}[status] || 'INTERNAL_ERROR';
  res.status(status).json({ code, message: status === 500 ? 'The request could not be processed' : err.message });
}

function validPoint(point) {
  return Number.isFinite(point?.latitude) && Math.abs(point.latitude) <= 90 &&
    Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
}

function sameId(left, right) {
  return left != null && right != null && String(left) === String(right);
}

module.exports = { endpoint, handleError, requireThat, validPoint, sameId };
