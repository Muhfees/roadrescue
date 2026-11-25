const mongoose = require('mongoose');

const serviceRequestSchema = new mongoose.Schema({
  predictionId: { type: String, maxlength: 150, default: null },
  clientRequestId: { type: String, maxlength: 100 },
  history: [{
    state: { type: String, required: true },
    actorType: { type: String, required: true },
    occurredAt: { type: Date, required: true },
    version: { type: Number, required: true }
  }],
  escalationReason: { type: String, maxlength: 300 },
  travelerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  vehicleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle',
    required: true
  },
  parentRequestId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ServiceRequest',
    default: null,
    index: true
  },
  selectedCategory: {
    type: String,
    required: true,
    enum: [
      'battery_starting',
      'electrical',
      'engine',
      'cooling_overheating',
      'tyre_wheel',
      'brake',
      'fuel_delivery',
      'transmission_drivetrain',
      'towing'
    ]
  },
  predictedCategory: {
    type: String,
    default: null
  },
  predictionConfidence: {
    type: Number,
    default: null
  },
  predictionUncertain: {
    type: Boolean,
    default: false
  },
  modelVersion: {
    type: String,
    default: null
  },
  symptoms: [{
    type: String
  }],
  towingRequired: {
    type: Boolean,
    default: false
  },
  pickupLocation: {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true }
  },
  searchRadiusKm: {
    type: Number,
    default: 25.0
  },
  state: {
    type: String,
    enum: [
      'searching',
      'offered',
      'assigned',
      'en_route',
      'arrived',
      'in_service',
      'awaiting_tow',
      'completed',
      'cancelled'
    ],
    default: 'searching',
    index: true
  },
  assignedProviderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProviderProfile',
    default: null,
    index: true
  },
  version: {
    type: Number,
    default: 0
  },
  cancellationReason: {
    type: String,
    default: null
  },
  shareLiveLocation: {
    traveler: { type: Boolean, default: false },
    provider: { type: Boolean, default: false }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true }
});

serviceRequestSchema.index({ travelerId: 1, clientRequestId: 1 }, {
  unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } }
});

module.exports = mongoose.model('ServiceRequest', serviceRequestSchema);
