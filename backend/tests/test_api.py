"""
Phase 6: pytest test suite for FastAPI backend

Tests to verify:
- /health endpoint returns healthy status
- /predict with valid payload returns SHAP contributions
- /predict with invalid input returns HTTP 422 validation error
"""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


class TestHealthEndpoint:
    """Test the /health endpoint."""

    def test_health_returns_healthy(self):
        """GET /health should return status healthy and model_loaded True."""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["model_loaded"] is True
        assert "model_name" in data


class TestModelInfoEndpoint:
    """Test the /model-info endpoint."""

    def test_model_info_returns_metrics(self):
        """GET /model-info should return validation metrics and threshold."""
        response = client.get("/model-info")
        assert response.status_code == 200
        data = response.json()
        assert "model_name" in data
        assert "optimal_threshold" in data
        # If model is loaded, should have metrics
        if data.get("model_loaded", False):
            assert "roc_auc" in data["validation_metrics"]
            assert "pr_auc" in data["validation_metrics"]


class TestPredictEndpoint:
    """Test the /predict endpoint."""

    @pytest.fixture
    def valid_payload(self):
        """Valid loan application payload."""
        return {
            "loan_amnt": 5000.0,
            "person_income": 80000.0,
            "person_emp_length": 10.0,
            "loan_intent": "education",
            "loan_grade": "A",
            "loan_int_rate": 6.0,
            "loan_percent_income": 0.05,
            "cb_person_default_on_file": "No",
            "cb_person_cred_hist_length": 25,
        }

    def test_predict_valid_returns_response(
        self, valid_payload: dict
    ):
        """POST /predict with valid payload should return PredictionResponse."""
        response = client.post("/predict", json=valid_payload)
        assert response.status_code == 200
        data = response.json()
        
        # Verify all required fields are present
        required_fields = [
            "decision", "risk_score", "threshold", "base_value",
            "top_reasons", "contributions"
        ]
        for field in required_fields:
            assert field in data, f"Missing field: {field}"
        
        # Verify decision is valid
        assert data["decision"] in ["APPROVED", "REJECTED"]
        
        # Verify risk_score is between 0 and 1
        assert 0.0 <= data["risk_score"] <= 1.0
        
        # Verify contributions is non-empty list
        assert isinstance(data["contributions"], list)
        assert len(data["contributions"]) > 0
        
        # Verify contribution structure
        if data["contributions"]:
            first_contribution = data["contributions"][0]
            cont_required = ["feature", "raw_value", "shap_value", "direction"]
            for field in cont_required:
                assert field in first_contribution, f"Missing contribution field: {field}"
            
            # Verify direction is valid
            assert first_contribution["direction"] in [
                "increases_risk", "reduces_risk", "no_effect"
            ]
        
        # Verify top_reasons is a list of strings
        assert isinstance(data["top_reasons"], list)
        assert len(data["top_reasons"]) > 0

    def test_predict_invalid_returns_422(
        self, valid_payload: dict
    ):
        """POST /predict with missing required fields should return 422."""
        # Send payload missing loan_amnt
        invalid_payload = {
            "person_income": 80000.0,
            "person_emp_length": 10.0,
            "loan_intent": "education",
            "loan_grade": "A",
            "loan_int_rate": 6.0,
            "loan_percent_income": 0.05,
            "cb_person_default_on_file": "No",
            "cb_person_cred_hist_length": 25,
        }
        response = client.post("/predict", json=invalid_payload)
        assert response.status_code == 422

    def test_predict_contribution_direction(
        self, valid_payload: dict
    ):
        """Verify SHAP contribution directions are valid values."""
        response = client.post("/predict", json=valid_payload)
        data = response.json()
        
        for contribution in data["contributions"]:
            assert contribution["direction"] in [
                "increases_risk", "reduces_risk", "no_effect"
            ], f"Invalid direction: {contribution['direction']}"