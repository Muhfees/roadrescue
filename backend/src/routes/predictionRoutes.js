const express = require('express');
const Vehicle = require('../models/Vehicle');
const { authenticate } = require('../middleware/auth');
const { predictFaultCategory } = require('../services/mlClient');

const router = express.Router();

// Predict broad fault category from symptoms and vehicle
router.post('/', authenticate, async (req, res) => {
  try {
    const { vehicleId, symptoms } = req.body;
    if (!vehicleId || !Array.isArray(symptoms) || !symptoms.length || symptoms.length > 30) {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'vehicleId and at least one symptom code required' });
    }

    const vehicle = await Vehicle.findOne({ _id: vehicleId, ownerId: req.user._id });
    if (!vehicle || vehicle.archived) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vehicle not found or does not belong to user' });
    }

    if (vehicle.type === 'tuk_tuk') {
      return res.status(422).json({
        code: 'PREDICTION_UNSUPPORTED_VEHICLE',
        message: 'For a tuk-tuk, choose a service category or request towing.'
      });
    }

    const prediction = await predictFaultCategory(vehicle.type, vehicle.ageGroup, symptoms);
    res.status(200).json(prediction);
  } catch (err) {
    res.status(err.status || 500).json({ code: err.code || 'INTERNAL_ERROR', message: err.status ? err.message : 'Could not load this prediction.' });
  }
});

module.exports = router;
