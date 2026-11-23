const mongoose = require('mongoose');

const providerProfileSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true
  },
  displayName: {
    type: String,
    required: true,
    trim: true
  },
  approvalStatus: {
    type: String,
    enum: ['pending', 'approved', 'suspended'],
    default: 'pending',
    index: true
  },
  status: {
    type: String,
    enum: ['online', 'busy', 'offline'],
    default: 'offline',
    index: true
  },
  vehicleTypes: [{
    type: String,
    enum: ['car', 'motorcycle']
  }],
  specialties: [{
    type: String,
    enum: [
      'battery_starting',
      'electrical',
      'engine',
      'cooling_overheating',
      'tyre_wheel',
      'brake',
      'fuel_delivery',
      'transmission_drivetrain'
    ]
  }],
  equipment: [{
    type: String
  }],
  towing: {
    type: Boolean,
    default: false
  },
  activeJobs: {
    type: Number,
    default: 0,
    min: 0
  },
  workloadLimit: {
    type: Number,
    default: 3,
    min: 1,
    max: 20
  },
  serviceBase: {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true }
  },
  serviceRadiusKm: {
    type: Number,
    default: 25.0,
    min: 1,
    max: 100
  },
  serviceLocationConsent: {
    type: Boolean,
    default: false,
    description: 'False excludes provider from discovery and new incoming offers'
  },
  ratingAverage: {
    type: Number,
    default: 5.0,
    min: 1,
    max: 5
  },
  ratingCount: {
    type: Number,
    default: 0
  },
  pricing: {
    baseCalloutFee: { type: Number, default: 0 },
    ratePerKm: { type: Number, default: 0 }
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('ProviderProfile', providerProfileSchema);
