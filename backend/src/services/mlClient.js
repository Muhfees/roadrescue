const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

async function predictFaultCategory(vehicleType, ageGroup, symptoms) {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vehicleType, ageGroup: ageGroup || 'unknown', symptoms }),
      signal: AbortSignal.timeout(7000)
    });
    if (response.status === 422) {
      throw Object.assign(new Error('Check the selected symptom codes.'), { status: 400, code: 'BAD_REQUEST' });
    }
    if (!response.ok) throw new Error('Prediction service unavailable');
    return await response.json();
  } catch (err) {
    if (err.status === 400) throw err;
    throw Object.assign(new Error('Prediction is unavailable. Choose a service category or towing.'), {
      status: 503, code: 'PREDICTION_UNAVAILABLE'
    });
  }
}

module.exports = { predictFaultCategory };
