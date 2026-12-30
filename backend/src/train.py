"""
Phase 2: Model Training, Comparison & Threshold Calibration

Trains three classifiers:
- LogisticRegression (class_weight='balanced')
- RandomForestClassifier (class_weight='balanced')
- HistGradientBoostingClassifier

Evaluates on validation set, selects the best model, computes the cost-optimal
decision threshold, and saves artifacts to backend/models/.
"""

import json
import os
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier

from .data_pipeline import (
    load_data,
    split_data,
    create_preprocessing_pipeline,
    get_feature_names,
)
from .evaluate import (
    evaluate_models,
    find_optimal_threshold,
    select_best_model,
    print_comparison_table,
)

DEFAULT_MODELS_DIR = Path(__file__).resolve().parent.parent / "models"


def train_models(
    X_train: np.ndarray,
    y_train: pd.Series,
    random_state: int = 42,
) -> dict[str, object]:
    """Train three classifiers on preprocessed training data."""
    models = {
        "LogisticRegression": LogisticRegression(
            class_weight="balanced",
            random_state=random_state,
            max_iter=1000,
            solver="lbfgs",
        ),
        "RandomForestClassifier": RandomForestClassifier(
            class_weight="balanced",
            random_state=random_state,
            n_estimators=200,
            max_depth=10,
        ),
        "HistGradientBoostingClassifier": HistGradientBoostingClassifier(
            random_state=random_state,
        ),
    }

    trained_models = {}
    for name, model in models.items():
        model.fit(X_train, y_train)
        trained_models[name] = model
        print(f"Trained {name} successfully")

    return trained_models


def run_training_pipeline(
    data_path: str | None = None,
    test_size: float = 0.15,
    val_size: float = 0.15,
    random_state: int = 42,
    save_dir: str | Path = DEFAULT_MODELS_DIR,
) -> dict:
    """Run the complete Phase 2 training pipeline and save artifacts."""
    save_path = Path(save_dir)
    os.makedirs(save_path, exist_ok=True)

    print("=" * 60)
    print("PHASE 2: Model Training & Evaluation")
    print("=" * 60)
    print("\n1. Loading data...")
    df = load_data(data_path)
    print(f"   Dataset shape: {df.shape}")
    print(f"   Target distribution: {df['loan_status'].value_counts().to_dict()}")

    print("\n2. Stratified train/validation/test split...")
    X_train, X_val, X_test, y_train, y_val, y_test = split_data(
        df, test_size=test_size, val_size=val_size, random_state=random_state
    )
    print(f"   Train: {X_train.shape[0]} | Val: {X_val.shape[0]} | Test: {X_test.shape[0]}")

    print("\n3. Creating and fitting preprocessing pipeline on train data only...")
    preprocessor = create_preprocessing_pipeline()
    X_train_preprocessed = preprocessor.fit_transform(X_train)
    X_val_preprocessed = preprocessor.transform(X_val)
    X_test_preprocessed = preprocessor.transform(X_test)
    feature_names = get_feature_names(preprocessor)
    print(f"   Transformed feature count: {len(feature_names)}")

    print("\n4. Training models...")
    models = train_models(X_train_preprocessed, y_train, random_state)

    print("\n5. Evaluating models on validation set...")
    results = evaluate_models(models, X_val_preprocessed, y_val)

    cost_matrix = {"fp_cost": 1, "fn_cost": 5}
    for name, r in results.items():
        opt = find_optimal_threshold(y_val, r["predicted_probas"], cost_matrix=cost_matrix)
        r["optimal_threshold"] = opt["optimal_threshold"]

    print_comparison_table(results, show_threshold=True)

    print("6. Selecting best model and cost-optimal threshold...")
    best_model_name, best_results = select_best_model(results, y_val=y_val, cost_matrix=cost_matrix)
    optimal_threshold = float(best_results["optimal_threshold"])

    print("\n7. Saving model artifacts...")
    best_model = models[best_model_name]

    model_artifact = {
        "model": best_model,
        "preprocessor": preprocessor,
        "model_name": best_model_name,
        "feature_names": feature_names,
        "optimal_threshold": optimal_threshold,
    }
    model_path = save_path / "best_model.joblib"
    joblib.dump(model_artifact, model_path)
    print(f"   Saved model to: {model_path}")

    feature_names_path = save_path / "feature_names.json"
    with open(feature_names_path, "w") as f:
        json.dump(feature_names, f, indent=2)
    print(f"   Saved feature names to: {feature_names_path}")

    value_counts = y_train.value_counts()
    metadata = {
        "model_name": best_model_name,
        "roc_auc": float(best_results["roc_auc"]),
        "pr_auc": float(best_results["pr_auc"]),
        "brier_score": float(best_results["brier_score"]),
        "precision": float(best_results["precision"]),
        "recall": float(best_results["recall"]),
        "validation_threshold": 0.5,
        "optimal_threshold": optimal_threshold,
        "cost_matrix": cost_matrix,
        "train_samples": int(X_train.shape[0]),
        "val_samples": int(X_val.shape[0]),
        "test_samples": int(X_test.shape[0]),
        "feature_count": int(len(feature_names)),
        "class_imbalance_ratio": float(value_counts.min() / value_counts.max()),
    }
    metadata_path = save_path / "metadata.json"
    with open(metadata_path, "w") as f:
        json.dump(metadata, f, indent=2)
    print(f"   Saved metadata to: {metadata_path}")

    print("\n8. Saving SHAP background sample...")
    bg_sample_size = min(100, X_train_preprocessed.shape[0])
    X_train_bg = X_train_preprocessed[:bg_sample_size]
    bg_sample_path = save_path / "X_train_bg.npy"
    np.save(bg_sample_path, X_train_bg)
    print(f"   Saved background sample to: {bg_sample_path} ({X_train_bg.shape})")

    print("\n" + "=" * 60)
    print("PHASE 2 TRAINING COMPLETE")
    print("=" * 60)

    return {
        "best_model_name": best_model_name,
        "optimal_threshold": optimal_threshold,
        "metadata": metadata,
    }


if __name__ == "__main__":
    run_training_pipeline()
