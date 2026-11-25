const mongoose = require('mongoose');
const vehicleTypes = require('./vehicleTypes');

const vehicleSchema = new mongoose.Schema({
  archived: { type: Boolean, default: false },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: vehicleTypes,
    required: true
  },
  make: {
    type: String,
    trim: true,
    default: ''
  },
  model: {
    type: String,
    trim: true,
    default: ''
  },
  ageGroup: {
    type: String,
    enum: ['under_5_years', '5_to_9_years', '10_plus_years', 'unknown'],
    default: 'unknown'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true }
});

module.exports = mongoose.model('Vehicle', vehicleSchema);
