const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const authRoutes = require('./routes/authRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const predictionRoutes = require('./routes/predictionRoutes');
const providerRoutes = require('./routes/providerRoutes');
const requestRoutes = require('./routes/requestRoutes');

const { handleError } = require('./services/http');

const app = express();

app.use(cors());
app.use(express.json());

// System health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'roadrescue-backend-gateway',
    version: '0.1.0',
    timestamp: new Date().toISOString()
  });
});

// Liveness stays available independently from database-backed booking readiness.
app.get('/ready', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(503).json({ status: 'unavailable' });
    await mongoose.connection.db.command({ ping: 1 });
    return res.json({ status: 'ready' });
  } catch {
    return res.status(503).json({ status: 'unavailable' });
  }
});

// API Root version prefix
app.get('/api/v1', (req, res) => {
  res.status(200).json({
    message: 'RoadRescue API Gateway v1',
    specification: 'OpenAPI 3.0.3 draft-0.3.0',
    status: 'operational'
  });
});

// Mount Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/vehicles', vehicleRoutes);
app.use('/api/v1/predictions', predictionRoutes);
app.use('/api/v1/providers', providerRoutes.router);
app.post('/api/v1/recommendations', ...providerRoutes.recommendations);
app.use('/api/v1/requests', requestRoutes.router);
app.post('/api/v1/offers/:offerId/decision', ...requestRoutes.decision);
app.use(handleError);

module.exports = app;
