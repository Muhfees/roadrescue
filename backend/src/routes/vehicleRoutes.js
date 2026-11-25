const express = require('express');
const Vehicle = require('../models/Vehicle');
const { authenticate, authorize } = require('../middleware/auth');
const { endpoint, requireThat } = require('../services/http');

const router = express.Router();
router.use(authenticate, authorize(['traveler']));

const owned = req => ({ ownerId: req.user._id, archived: { $ne: true } });

function fields({ type, make, model, ageGroup }) {
  requireThat(typeof type === 'string', 400, 'Select a vehicle type');
  return { type, make, model, ageGroup };
}

router.get('/', endpoint(async (req, res) => {
  res.json(await Vehicle.find(owned(req)));
}));

router.post('/', endpoint(async (req, res) => {
  const vehicle = new Vehicle({ ...fields(req.body), ownerId: req.user._id });
  await vehicle.save();
  res.status(201).json(vehicle);
}));

router.get('/:id', endpoint(async (req, res) => {
  const vehicle = await Vehicle.findOne({ ...owned(req), _id: req.params.id });
  requireThat(vehicle, 404, 'Vehicle not found');
  res.json(vehicle);
}));

router.put('/:id', endpoint(async (req, res) => {
  const vehicle = await Vehicle.findOneAndUpdate({ ...owned(req), _id: req.params.id },
    { $set: fields(req.body) }, { new: true, runValidators: true });
  requireThat(vehicle, 404, 'Vehicle not found');
  res.json(vehicle);
}));

router.delete('/:id', endpoint(async (req, res) => {
  const vehicle = await Vehicle.findOneAndUpdate({ ...owned(req), _id: req.params.id }, { archived: true });
  requireThat(vehicle, 404, 'Vehicle not found');
  res.sendStatus(204);
}));

module.exports = router;
