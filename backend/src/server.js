const http = require('http');
const app = require('./app');

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => {
    console.log(`[RoadRescue] Backend API listening on port ${PORT}`);
  });
}

module.exports = server;
