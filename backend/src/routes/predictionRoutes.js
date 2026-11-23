const express = require('express');
const Vehicle = require('../models/Vehicle');
const { authenticate } = require('../middleware/auth');
const { predictFaultCategory } = require('../services/mlClient');

const router = express.Router();

// Predict broad fault category from symptoms and vehicle
router.post('/', authenticate, async (req, res) => {
  try {
    const { vehicleId, symptoms } = req.body;
    if (!vehicleId || !symptoms || !symptoms.length) {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'vehicleId and at least one symptom code required' });
    }

    const vehicle = await Vehicle.findOne({ _id: vehicleId, ownerId: req.user._id });
    if (!vehicle) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Vehicle not found or does not belong to user' });
    }

    const prediction = await predictFaultCategory(vehicle.type, vehicle.ageGroup, symptoms);
    res.status(200).json(prediction);
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

module.exports = router;
