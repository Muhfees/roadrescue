const http = require('http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const app = require('./app');
const initSocket = require('./socket/socketHandler');

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/roadrescue';

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT']
  }
});

initSocket(io);

// Connect to MongoDB if not in test environment
if (process.env.NODE_ENV !== 'test') {
  mongoose.connect(MONGO_URI)
    .then(() => {
      console.log(`[RoadRescue] Connected to MongoDB at ${MONGO_URI}`);
      server.listen(PORT, () => {
        console.log(`[RoadRescue] Backend API & Socket Gateway listening on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[RoadRescue] MongoDB connection error:', err.message);
      console.log(`[RoadRescue] Starting API server on port ${PORT} with offline database fallback`);
      server.listen(PORT, () => {
        console.log(`[RoadRescue] Backend API listening on port ${PORT} (offline DB)`);
      });
    });
}

module.exports = { server, app, io };
