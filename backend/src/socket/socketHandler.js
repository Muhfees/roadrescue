const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');
const ServiceRequest = require('../models/ServiceRequest');

/**
 * Socket.IO Real-Time Gateway Handler
 * Implements FR-12, FR-18, NFR-06
 */
function initSocket(io) {
  // Socket JWT Authentication middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      return next(new Error('Authentication error: Token required'));
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (err) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] Client connected: ${socket.user.id} (Role: ${socket.user.role})`);

    // Join room for specific service request
    socket.on('join.request', async ({ requestId }) => {
      try {
        const req = await ServiceRequest.findById(requestId);
        if (!req) return socket.emit('error', { message: 'Request not found' });

        const isAuthorized =
          req.travelerId.toString() === socket.user.id ||
          (req.assignedProviderId && req.assignedProviderId.toString() === socket.user.id) ||
          socket.user.role === 'admin';

        if (!isAuthorized) {
          return socket.emit('error', { message: 'Unauthorized room subscription' });
        }

        socket.join(`request:${requestId}`);
        console.log(`[Socket] User ${socket.user.id} joined room request:${requestId}`);
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    // Ephemeral live GPS location update (strictly during active states with counterparty)
    socket.on('location.update', async ({ requestId, latitude, longitude }) => {
      try {
        const req = await ServiceRequest.findById(requestId);
        if (!req) return;

        // Active tracking states check
        const activeStates = ['assigned', 'en_route', 'arrived', 'in_service', 'awaiting_tow'];
        if (!activeStates.includes(req.state)) return;

        // Check if sender consented
        const isTraveler = req.travelerId.toString() === socket.user.id;
        const hasConsent = isTraveler
          ? req.shareLiveLocation?.traveler
          : req.shareLiveLocation?.provider;

        if (!hasConsent) return; // Do not relay without explicit consent

        // Relay to authorized room members
        socket.to(`request:${requestId}`).emit('location.updated', {
          requestId,
          senderRole: isTraveler ? 'traveler' : 'provider',
          latitude,
          longitude,
          timestamp: new Date().toISOString()
        });
      } catch (err) {
        console.error('[Socket] Location update error:', err.message);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Client disconnected: ${socket.user.id}`);
    });
  });
}

module.exports = initSocket;
