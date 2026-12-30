"""
Phase 2: Model Evaluation Module

Provides evaluation metrics for credit-risk classifiers, including ROC-AUC,
PR-AUC, Brier Score, Precision, Recall, and cost-optimal threshold selection.
"""

import numpy as np
import pandas as pd
from sklearn.metrics import (
    roc_auc_score,
    average_precision_score,
    brier_score_loss,
    recall_score,
    precision_score,
    confusion_matrix,
)


def evaluate_model_single(
    model,
    X: np.ndarray | pd.DataFrame,
    y: pd.Series,
) -> dict:
    """Evaluate a single model on a dataset split at default 0.5 threshold."""
    y_proba = model.predict_proba(X)[:, 1]
    y_pred = (y_proba >= 0.5).astype(int)

    roc_auc = roc_auc_score(y, y_proba)
    pr_auc = average_precision_score(y, y_proba)
    brier = brier_score_loss(y, y_proba)
    precision = precision_score(y, y_pred, zero_division=0)
    recall = recall_score(y, y_pred, zero_division=0)

    tn, fp, fn, tp = confusion_matrix(y, y_pred, labels=[0, 1]).ravel()

    return {
        "roc_auc": float(roc_auc),
        "pr_auc": float(pr_auc),
        "brier_score": float(brier),
        "precision": float(precision),
        "recall": float(recall),
        "predicted_probas": y_proba,
        "predicted_labels": y_pred,
        "true_positives": int(tp),
        "false_positives": int(fp),
        "false_negatives": int(fn),
        "true_negatives": int(tn),
    }


def evaluate_models(
    models: dict[str, object],
    X_val: np.ndarray | pd.DataFrame,
    y_val: pd.Series,
) -> dict[str, dict]:
    """Evaluate all trained models on the validation set."""
    return {
        name: evaluate_model_single(model, X_val, y_val)
        for name, model in models.items()
    }


def find_optimal_threshold(
    y_true: pd.Series,
    y_proba: np.ndarray,
    cost_matrix: dict | None = None,
    threshold_range: tuple = (0.10, 0.90),
    step: float = 0.01,
) -> dict:
    """
    Find optimal decision threshold using a credit-risk cost matrix.

    Note: In default prediction (class 1 = Default):
    - FN (predicting safe when borrower actually defaults) costs 5x more than
    - FP (predicting default when borrower is actually good).
    """
    if cost_matrix is None:
        cost_matrix = {"fp_cost": 1, "fn_cost": 5}

    fp_cost = cost_matrix["fp_cost"]
    fn_cost = cost_matrix["fn_cost"]

    y_true_arr = np.asarray(y_true)
    thresholds = np.round(
        np.arange(threshold_range[0], threshold_range[1] + step / 2, step), 2
    )

    best_cost = float("inf")
    best_threshold = 0.5
    best_result = {}
    cost_history = []
    threshold_history = []

    for threshold in thresholds:
        y_pred = (y_proba >= threshold).astype(int)
        tp = int(((y_true_arr == 1) & (y_pred == 1)).sum())
        fp = int(((y_true_arr == 0) & (y_pred == 1)).sum())
        fn = int(((y_true_arr == 1) & (y_pred == 0)).sum())
        tn = int(((y_true_arr == 0) & (y_pred == 0)).sum())

        total_cost = float(fp_cost * fp + fn_cost * fn)
        cost_history.append(total_cost)
        threshold_history.append(float(threshold))

        if total_cost < best_cost:
            best_cost = total_cost
            best_threshold = float(threshold)
            best_result = {
                "threshold": float(threshold),
                "total_cost": total_cost,
                "fp": fp,
                "fn": fn,
                "tp": tp,
                "tn": tn,
                "precision": float(tp / (tp + fp)) if (tp + fp) > 0 else 0.0,
                "recall": float(tp / (tp + fn)) if (tp + fn) > 0 else 0.0,
            }

    return {
        "optimal_threshold": best_threshold,
        "best_cost": best_cost,
        "thresholds_swept": threshold_history,
        "costs_swept": cost_history,
        "best_result": best_result,
    }


def select_best_model(
    results: dict[str, dict],
    y_val: pd.Series | None = None,
    cost_matrix: dict | None = None,
) -> tuple[str, dict]:
    """Select best model by ROC-AUC desc, PR-AUC desc, Brier Score asc."""
    if cost_matrix is None:
        cost_matrix = {"fp_cost": 1, "fn_cost": 5}

    sorted_models = sorted(
        results.items(),
        key=lambda x: (-x[1]["roc_auc"], -x[1]["pr_auc"], x[1]["brier_score"]),
    )

    best_model_name = sorted_models[0][0]
    best_results = sorted_models[0][1]

    print(f"\nBest model selected: {best_model_name}")
    print(f"  ROC-AUC:      {best_results['roc_auc']:.4f}")
    print(f"  PR-AUC:       {best_results['pr_auc']:.4f}")
    print(f"  Brier Score:  {best_results['brier_score']:.4f}")
    print(f"  Precision:    {best_results['precision']:.4f}")
    print(f"  Recall:       {best_results['recall']:.4f}")

    if y_val is not None:
        opt_info = find_optimal_threshold(
            y_true=y_val,
            y_proba=best_results["predicted_probas"],
            cost_matrix=cost_matrix,
        )
        best_results["optimal_threshold"] = opt_info["optimal_threshold"]
        print(f"  Optimal Threshold: {opt_info['optimal_threshold']:.4f}")
        print(f"  Min Cost:          {opt_info['best_cost']:.1f}")

    return best_model_name, best_results


def print_comparison_table(
    results: dict[str, dict],
    show_threshold: bool = True,
) -> None:
    """Print a comparison table of all model evaluation results."""
    print("\n" + "=" * 80)
    print("MODEL COMPARISON TABLE (Validation Set)")
    print("=" * 80)

    has_threshold = show_threshold and any("optimal_threshold" in r for r in results.values())
    header = (
        f"{'Model':<32} {'ROC-AUC':>8} {'PR-AUC':>8} {'Brier':>8} "
        f"{'Prec':>8} {'Recall':>8}" + (f" {'OptThresh':>10}" if has_threshold else "")
    )
    print(header)
    print("-" * len(header))

    for name, r in results.items():
        line = (
            f"{name[:31]:<32} {r['roc_auc']:>8.4f} {r['pr_auc']:>8.4f} "
            f"{r['brier_score']:>8.4f} {r['precision']:>8.4f} {r['recall']:>8.4f}"
        )
        if has_threshold:
            thresh_val = r.get("optimal_threshold", 0.5)
            line += f" {thresh_val:>10.4f}"
        print(line)

    print("=" * 80 + "\n")


if __name__ == "__main__":
    print("Evaluation module loaded successfully")
