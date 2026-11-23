"""FastAPI application entry point for the RoadRescue ML prediction service."""

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

try:
    from app.classifier import FaultClassifier, MODEL_VERSION, UNCERTAINTY_THRESHOLD
    from app.schemas import PredictionRequest, PredictionResponse
except ImportError:
    from .classifier import FaultClassifier, MODEL_VERSION, UNCERTAINTY_THRESHOLD
    from .schemas import PredictionRequest, PredictionResponse

app = FastAPI(
    title="RoadRescue Fault Classification Service",
    description="Microservice providing machine learning assisted service/fault category recommendations.",
    version=MODEL_VERSION,
)

# Enable CORS for local development and backend gateway calls
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

classifier = FaultClassifier()


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "healthy",
        "service": "roadrescue-ml-service",
        "modelVersion": classifier.version,
    }


@app.get("/model-info", tags=["System"])
def model_info():
    return {
        "modelVersion": classifier.version,
        "taxonomyVersion": "0.1.0",
        "uncertaintyThreshold": classifier.threshold,
        "supportedCategories": [
            "battery_starting",
            "electrical",
            "engine",
            "cooling_overheating",
            "tyre_wheel",
            "brake",
            "fuel_delivery",
            "transmission_drivetrain",
        ],
    }


@app.post(
    "/predict",
    response_model=PredictionResponse,
    status_code=status.HTTP_200_OK,
    tags=["Prediction"],
    summary="Predict fault category from symptoms and vehicle profile",
)
@app.post(
    "/predictions",
    response_model=PredictionResponse,
    status_code=status.HTTP_200_OK,
    tags=["Prediction"],
    include_in_schema=False,
)
def predict_fault(request: PredictionRequest):
    if not request.symptoms:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one valid symptom code is required for fault prediction.",
        )
    return classifier.predict(request)
