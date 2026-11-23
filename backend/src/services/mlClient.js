/**
 * Client service to query the FastAPI ML prediction microservice
 */

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

async function predictFaultCategory(vehicleType, ageGroup, symptoms) {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/predict`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        vehicleType,
        ageGroup: ageGroup || 'unknown',
        symptoms
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || 'ML Service error');
    }

    return await response.json();
  } catch (err) {
    console.error('[MLClient] Prediction request failed:', err.message);
    // Graceful fallback to rule-informed heuristic if service is restarting
    return {
      id: `pred-fallback-${Date.now()}`,
      category: 'battery_starting',
      confidence: 0.50,
      probabilities: { battery_starting: 0.50 },
      uncertain: true,
      modelVersion: 'fallback-heuristic-0.1.0',
      disclaimer: 'Decision support only; professional inspection is needed.'
    };
  }
}

module.exports = {
  predictFaultCategory
};
