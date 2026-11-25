const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');
const User = require('../models/User');
const ServiceRequest = require('../models/ServiceRequest');
const ProviderProfile = require('../models/ProviderProfile');
const { active, participant, envelope } = require('../services/jobs');
const { validPoint } = require('../services/http');

function initSocket(io) {
  io.use(async (socket, next) => {
    try {
      const decoded = jwt.verify(socket.handshake.auth?.token || socket.handshake.query?.token, JWT_SECRET);
      const user = await User.findById(decoded.id).select('role accountStatus');
      if (!user || user.accountStatus === 'suspended') throw new Error();
      socket.data.user = user;
      socket.data.expiresAt = decoded.exp * 1000;
      socket.join('user:' + user._id);
      if (user.role === 'provider') {
        const profile = await ProviderProfile.findOne({ userId: user._id }).select('_id');
        if (profile) socket.join('profile:' + profile._id);
      }
      next();
    } catch {
      next(new Error('Sign in to connect'));
    }
  });

  io.on('connection', socket => {
    const user = socket.data.user;
    const expires = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.expiresAt - Date.now()));
    socket.on('disconnect', () => clearTimeout(expires));
    socket.on('join.request', async (message = {}) => {
      try {
        const job = await ServiceRequest.findById(message.requestId);
        if (!await participant(job, user)) return socket.emit('error', { message: 'Request unavailable' });
        socket.join('request:' + job._id);
      } catch {
        socket.emit('error', { message: 'Request unavailable' });
      }
    });
    socket.on('leave.request', message => socket.leave('request:' + message?.requestId));

    socket.on('location.update', async (data = {}) => {
      if (!validPoint(data) || socket.data.expiresAt <= Date.now()) return;
      try {
        const job = await ServiceRequest.findById(data.requestId);
        if (!job?.assignedProviderId || !active.includes(job.state)) return;
        const role = await participant(job, user);
        if (!role || !job.shareLiveLocation?.[role]) return;
        const recipient = role === 'traveler' ? 'profile:' + job.assignedProviderId : 'user:' + job.travelerId;
        io.to(recipient).emit('location.updated', envelope(job._id, {
          senderRole: role, latitude: data.latitude, longitude: data.longitude, timestamp: new Date().toISOString()
        }));
      } catch {
        socket.emit('error', { message: 'Location update unavailable' });
      }
    });
  });
}
module.exports = initSocket;
