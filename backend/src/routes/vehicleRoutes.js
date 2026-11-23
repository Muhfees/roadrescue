const express = require('express');
const Vehicle = require('../models/Vehicle');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

// Get all vehicles owned by authenticated user
router.get('/', async (req, res) => {
  try {
    const vehicles = await Vehicle.find({ ownerId: req.user._id });
    res.status(200).json(vehicles);
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// Create new vehicle
router.post('/', async (req, res) => {
  try {
    const { type, make, model, ageGroup } = req.body;
    if (!['car', 'motorcycle'].includes(type)) {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Type must be car or motorcycle' });
    }

    const vehicle = new Vehicle({
      ownerId: req.user._id,
      type,
      make,
      model,
      ageGroup
    });

    await vehicle.save();
    res.status(201).json(vehicle);
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

module.exports = router;
