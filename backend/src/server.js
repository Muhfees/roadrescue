const http = require('http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const app = require('./app');
const initSocket = require('./socket/socketHandler');

const { sweepExpired } = require('./services/jobs');

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/roadrescue';

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT']
  }
});

app.set('io', io);
initSocket(io);
let sweeping = false;
const expiryTimer = setInterval(async () => {
  if (mongoose.connection.readyState !== 1 || sweeping) return;
  sweeping = true;
  try {
    await sweepExpired(io);
  } catch (err) {
    console.error('[Offers] Could not expire due offers:', err.message);
  } finally {
    sweeping = false;
  }
}, 2000);
expiryTimer.unref();
server.on('close', () => clearInterval(expiryTimer));

async function start() {
  await mongoose.connect(MONGO_URI);
  const topology = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!topology.setName && topology.msg !== 'isdbgrid') {
    throw new Error('RoadRescue requires a MongoDB replica set for job transactions');
  }
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  server.listen(PORT, () => console.log('[RoadRescue] Gateway listening on port ' + PORT));
}

if (process.env.NODE_ENV !== 'test') {
  start().catch(async () => {
    console.error('[RoadRescue] Gateway startup failed. Check replica set connectivity and database indexes.');
    await mongoose.disconnect();
    process.exitCode = 1;
  });
}

module.exports = { server, app, io };
