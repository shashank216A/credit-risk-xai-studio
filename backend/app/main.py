"""
Phase 4: FastAPI Main Entry Point

Run locally from backend/:
    uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
"""

from contextlib import asynccontextmanager
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sklearn.metrics import confusion_matrix, precision_recall_curve, roc_curve
from sklearn.model_selection import train_test_split

from .schemas import (
    BatchPredictionRequest,
    BatchPredictionResponse,
    BatchResultItem,
    BatchSummary,
    LoanApplicationRequest,
    LoanContribution,
    PredictionResponse,
)
from .service import get_explainer, get_metadata, get_model_artifact, load_resources
from src.data_pipeline import load_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_resources()
    yield


app = FastAPI(
    title="Credit-Risk Loan Default Predictor API",
    description="Explainable AI API for credit risk assessment with SHAP explanations",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health", tags=["health"])
async def health_check() -> dict:
    """Return model loaded status and version info."""
    artifact = get_model_artifact()
    if artifact is None:
        raise HTTPException(
            status_code=503,
            detail="Model not loaded - training required",
        )
    return {
        "status": "healthy",
        "model_loaded": True,
        "model_name": artifact.get("model_name", "unknown"),
        "optimal_threshold": artifact.get("optimal_threshold", 0.5),
    }


@app.get("/model-info", tags=["info"])
async def model_info() -> dict:
    """Return saved validation metrics and optimal threshold."""
    artifact = get_model_artifact()
    if artifact is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    metadata = get_metadata()
    return {
        "model_name": artifact.get("model_name", "unknown"),
        "validation_metrics": {
            "roc_auc": metadata.get("roc_auc"),
            "pr_auc": metadata.get("pr_auc"),
            "brier_score": metadata.get("brier_score"),
            "precision": metadata.get("precision"),
            "recall": metadata.get("recall"),
        },
        "training_samples": metadata.get("train_samples"),
        "validation_samples": metadata.get("val_samples"),
        "test_samples": metadata.get("test_samples"),
        "feature_count": metadata.get("feature_count"),
        "optimal_threshold": metadata.get("optimal_threshold", 0.5),
        "cost_matrix": metadata.get("cost_matrix", {"fp_cost": 1, "fn_cost": 5}),
        "class_imbalance_ratio": metadata.get("class_imbalance_ratio"),
    }


@app.get("/evaluation-curves", tags=["info"])
async def evaluation_curves() -> dict:
    """Compute ROC curve, PR curve, and confusion matrix on the validation split."""
    artifact = get_model_artifact()
    if artifact is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    metadata = get_metadata()
    threshold = float(metadata.get("optimal_threshold", artifact.get("optimal_threshold", 0.5)))
    cost_matrix = metadata.get("cost_matrix", {"fp_cost": 1, "fn_cost": 5})

    df = load_data()
    X = df.drop(columns=["loan_status"])
    y = df["loan_status"].values

    _, X_temp, _, y_temp = train_test_split(X, y, test_size=0.30, stratify=y, random_state=42)
    X_val, _, y_val, _ = train_test_split(X_temp, y_temp, test_size=0.50, stratify=y_temp, random_state=42)

    preprocessor = artifact["preprocessor"]
    model = artifact["model"]
    X_val_t = preprocessor.transform(X_val)
    probs = model.predict_proba(X_val_t)[:, 1]
    preds = (probs >= threshold).astype(int)

    fpr, tpr, _ = roc_curve(y_val, probs)
    prec, rec, _ = precision_recall_curve(y_val, probs)

    # Downsample curves cleanly for fast frontend rendering
    roc_idx = np.linspace(0, len(fpr) - 1, min(len(fpr), 45), dtype=int)
    pr_idx = np.linspace(0, len(rec) - 1, min(len(rec), 45), dtype=int)

    tn, fp, fn, tp = confusion_matrix(y_val, preds).ravel()
    total_cost = int(fp) * int(cost_matrix.get("fp_cost", 1)) + int(fn) * int(cost_matrix.get("fn_cost", 5))

    return {
        "roc_curve": [
            {"fpr": round(float(fpr[i]), 4), "tpr": round(float(tpr[i]), 4)}
            for i in roc_idx
        ],
        "pr_curve": [
            {"recall": round(float(rec[i]), 4), "precision": round(float(prec[i]), 4)}
            for i in pr_idx
        ],
        "confusion_matrix": {
            "tp": int(tp),
            "fp": int(fp),
            "tn": int(tn),
            "fn": int(fn),
            "total": int(len(y_val)),
            "threshold": round(threshold, 4),
            "total_cost": total_cost,
        },
        "cost_matrix": cost_matrix,
    }


@app.post("/predict", response_model=PredictionResponse, tags=["prediction"])
async def predict(request: LoanApplicationRequest) -> PredictionResponse:
    """Predict loan default risk and provide SHAP-based explanation."""
    explainer = get_explainer()
    if explainer is None:
        raise HTTPException(
            status_code=503,
            detail="Explainer not initialized - model may not be trained",
        )

    applicant_dict = request.model_dump()
    explanation = explainer.explain_single(applicant_dict)

    contributions = [
        LoanContribution(
            feature=c["feature"],
            raw_value=c["raw_value"],
            shap_value=c["shap_value"],
            direction=c["direction"],
        )
        for c in explanation["contributions"]
    ]

    return PredictionResponse(
        decision=explanation["decision"],
        risk_score=explanation["probability_of_default"],
        threshold=explanation["threshold"],
        base_value=explanation["base_value"],
        top_reasons=explanation["top_reasons"],
        contributions=contributions,
    )


@app.post("/predict-batch", response_model=BatchPredictionResponse, tags=["prediction"])
async def predict_batch(request: BatchPredictionRequest) -> BatchPredictionResponse:
    """Score multiple loan applications in a single request."""
    explainer = get_explainer()
    if explainer is None:
        raise HTTPException(
            status_code=503,
            detail="Explainer not initialized - model may not be trained",
        )

    results = []
    approved = 0
    total_risk = 0.0

    for idx, app_req in enumerate(request.applications):
        applicant_dict = app_req.model_dump()
        explanation = explainer.explain_single(applicant_dict)
        if explanation["decision"] == "APPROVED":
            approved += 1
        total_risk += float(explanation["probability_of_default"])
        top_reason = explanation["top_reasons"][0] if explanation["top_reasons"] else "—"
        results.append(
            BatchResultItem(
                index=idx + 1,
                decision=explanation["decision"],
                risk_score=float(explanation["probability_of_default"]),
                threshold=float(explanation["threshold"]),
                loan_amnt=float(app_req.loan_amnt),
                loan_grade=app_req.loan_grade,
                top_reason=top_reason,
            )
        )

    total = len(results)
    return BatchPredictionResponse(
        results=results,
        summary=BatchSummary(
            total=total,
            approved=approved,
            rejected=total - approved,
            avg_risk_score=round(total_risk / max(total, 1), 4),
        ),
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
