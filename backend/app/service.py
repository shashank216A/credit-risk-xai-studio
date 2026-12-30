"""
Phase 4: FastAPI Backend Service - Model Loading & Singleton Management
"""

import json
from pathlib import Path
from typing import Optional
import joblib

from src.explain import CreditExplainer

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
MODEL_PATH = MODELS_DIR / "best_model.joblib"
FEATURE_NAMES_PATH = MODELS_DIR / "feature_names.json"
BACKGROUND_DATA_PATH = MODELS_DIR / "X_train_bg.npy"
METADATA_PATH = MODELS_DIR / "metadata.json"

explainer_instance: Optional[CreditExplainer] = None
model_artifact: Optional[dict] = None


def load_resources() -> None:
    """Load model artifact and initialize CreditExplainer singleton."""
    global model_artifact, explainer_instance

    if not MODEL_PATH.exists():
        print(f"WARNING: Model not found at {MODEL_PATH}. Run training first.")
        return

    model_artifact = joblib.load(MODEL_PATH)
    explainer_instance = CreditExplainer(
        model_path=MODEL_PATH,
        feature_names_path=FEATURE_NAMES_PATH,
        background_data_path=BACKGROUND_DATA_PATH,
        metadata_path=METADATA_PATH,
        model_type="auto",
    )
    print(f"Loaded model '{model_artifact.get('model_name', 'unknown')}' and SHAP explainer.")


def get_model_artifact() -> Optional[dict]:
    return model_artifact


def get_explainer() -> Optional[CreditExplainer]:
    return explainer_instance


def get_metadata() -> dict:
    if METADATA_PATH.exists():
        with open(METADATA_PATH, "r") as f:
            return json.load(f)
    return {}
