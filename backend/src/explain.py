"""
Phase 3: SHAP Explainability Engine (Global & Local)

Loads a trained model, preprocessor, feature names, and background data,
and returns single-applicant predictions with SHAP feature contributions
and plain-English top reasons.
"""

import json
from pathlib import Path
from typing import Any, List
import joblib
import numpy as np
import pandas as pd
import shap

DEFAULT_MODELS_DIR = Path(__file__).resolve().parent.parent / "models"

NUMERIC_FEATURES = [
    "loan_amnt",
    "person_income",
    "person_emp_length",
    "loan_int_rate",
    "loan_percent_income",
    "cb_person_cred_hist_length",
]

CATEGORICAL_FEATURES = [
    "loan_intent",
    "loan_grade",
    "cb_person_default_on_file",
]


class CreditExplainer:
    """SHAP-based explainability for credit-risk models."""

    def __init__(
        self,
        model_path: str | Path,
        feature_names_path: str | Path,
        background_data_path: str | Path,
        metadata_path: str | Path | None = None,
        model_type: str = "auto",
    ):
        model_artifact = joblib.load(model_path)
        self.model = model_artifact["model"]
        self.preprocessor = model_artifact["preprocessor"]
        self.model_name = model_artifact.get("model_name", type(self.model).__name__)
        self.optimal_threshold = float(model_artifact.get("optimal_threshold", 0.5))

        with open(feature_names_path, "r") as f:
            self.feature_names = json.load(f)

        self.X_bg = np.load(background_data_path)
        if self.X_bg.shape[0] > 100:
            self.X_bg = self.X_bg[:100]

        self.metadata_path = Path(metadata_path) if metadata_path else Path(model_path).parent / "metadata.json"
        self.model_type = self._detect_model_type(model_type)
        self.explainer = self._initialize_explainer()
        print(f"CreditExplainer initialized for {self.model_name} ({self.model_type})")

    def _detect_model_type(self, specified_type: str = "auto") -> str:
        if specified_type != "auto":
            return specified_type
        model_name_lower = type(self.model).__name__.lower()
        if "logistic" in model_name_lower or "linear" in model_name_lower:
            return "linear"
        return "tree"

    def _initialize_explainer(self) -> Any:
        if self.model_type == "linear":
            return shap.LinearExplainer(self.model, self.X_bg)
        # TreeExplainer works for both RandomForestClassifier and HistGradientBoostingClassifier
        return shap.TreeExplainer(self.model)

    def _get_optimal_threshold(self) -> float:
        if self.metadata_path.exists():
            try:
                with open(self.metadata_path, "r") as f:
                    metadata = json.load(f)
                return float(metadata.get("optimal_threshold", self.optimal_threshold))
            except Exception:
                pass
        return self.optimal_threshold

    def _dict_to_dataframe(self, applicant_dict: dict) -> pd.DataFrame:
        row = {}
        for feat in NUMERIC_FEATURES:
            row[feat] = float(applicant_dict.get(feat, 0.0))
        for feat in CATEGORICAL_FEATURES:
            row[feat] = str(applicant_dict.get(feat, ""))
        return pd.DataFrame([row])

    def _get_shap_values(self, applicant_transformed: np.ndarray) -> np.ndarray:
        """Compute 1D SHAP values for class 1 (Default)."""
        if self.model_type == "tree":
            raw = self.explainer.shap_values(applicant_transformed, check_additivity=False)
        else:
            raw = self.explainer.shap_values(applicant_transformed)

        if isinstance(raw, list):
            arr = np.asarray(raw[1] if len(raw) >= 2 else raw[0])
        elif hasattr(raw, "values"):
            arr = np.asarray(raw.values)
        else:
            arr = np.asarray(raw)

        if arr.ndim == 3:
            # shape: (n_samples, n_features, n_classes)
            arr = arr[0, :, 1 if arr.shape[2] >= 2 else 0]
        elif arr.ndim == 2:
            arr = arr[0]

        return arr.flatten()

    def _get_base_value(self) -> float:
        expected = self.explainer.expected_value
        if isinstance(expected, (list, tuple, np.ndarray)):
            arr = np.asarray(expected).flatten()
            if len(arr) >= 2:
                return float(arr[1])
            return float(arr[0])
        return float(expected)

    def _extract_raw_value(self, feat_name: str, applicant_dict: dict) -> float:
        if feat_name in applicant_dict:
            return float(applicant_dict[feat_name])
        # One-hot encoded categorical feature like loan_grade_E
        for cat in CATEGORICAL_FEATURES:
            prefix = f"{cat}_"
            if feat_name.startswith(prefix):
                category_val = feat_name[len(prefix):]
                return 1.0 if str(applicant_dict.get(cat, "")) == category_val else 0.0
        return 0.0

    def _build_contributions(
        self,
        shap_values: np.ndarray,
        applicant_dict: dict,
    ) -> List[dict]:
        contributions = []
        for shap_val, feat_name in zip(shap_values, self.feature_names):
            val = float(shap_val)
            raw_val = self._extract_raw_value(feat_name, applicant_dict)
            if val > 0:
                direction = "increases_risk"
            elif val < 0:
                direction = "reduces_risk"
            else:
                direction = "no_effect"

            contributions.append({
                "feature": feat_name,
                "raw_value": round(raw_val, 4),
                "shap_value": round(val, 4),
                "direction": direction,
            })

        contributions.sort(key=lambda x: abs(x["shap_value"]), reverse=True)
        return contributions

    def _generate_top_reasons(
        self,
        contributions: List[dict],
        applicant_dict: dict,
        top_n: int = 3,
    ) -> List[str]:
        reasons: List[str] = []
        seen_features: set[str] = set()

        for c in contributions:
            feat = c["feature"]
            feat_lower = feat.lower()
            direction = c["direction"]
            if direction == "no_effect":
                continue

            impact_verb = "increased" if direction == "increases_risk" else "reduced"

            if feat_lower == "person_income" and "income" not in seen_features:
                inc = applicant_dict.get("person_income", 0)
                reasons.append(f"Annual income of ${inc:,.0f} {impact_verb} default risk.")
                seen_features.add("income")
            elif feat_lower == "loan_amnt" and "loan_amnt" not in seen_features:
                amt = applicant_dict.get("loan_amnt", 0)
                reasons.append(f"Loan amount of ${amt:,.0f} {impact_verb} default risk.")
                seen_features.add("loan_amnt")
            elif feat_lower == "loan_percent_income" and "lti" not in seen_features:
                lti = applicant_dict.get("loan_percent_income", 0)
                reasons.append(f"Loan-to-income ratio of {lti:.2f} ({lti * 100:.0f}%) {impact_verb} default risk.")
                seen_features.add("lti")
            elif feat_lower == "loan_int_rate" and "rate" not in seen_features:
                rate = applicant_dict.get("loan_int_rate", 0)
                reasons.append(f"Interest rate of {rate:.1f}% {impact_verb} default risk.")
                seen_features.add("rate")
            elif feat_lower == "person_emp_length" and "emp" not in seen_features:
                emp = applicant_dict.get("person_emp_length", 0)
                reasons.append(f"Employment history of {emp:g} years {impact_verb} default risk.")
                seen_features.add("emp")
            elif feat_lower == "cb_person_cred_hist_length" and "cred" not in seen_features:
                cred = applicant_dict.get("cb_person_cred_hist_length", 0)
                reasons.append(f"Credit history length of {cred} months {impact_verb} default risk.")
                seen_features.add("cred")
            elif "default_on_file" in feat_lower and "default" not in seen_features:
                val = applicant_dict.get("cb_person_default_on_file", "No")
                label = "Previous default on file" if val == "Yes" else "No previous default on file"
                reasons.append(f"{label} {impact_verb} default risk.")
                seen_features.add("default")
            elif "loan_grade" in feat_lower and "grade" not in seen_features:
                grade = applicant_dict.get("loan_grade", "?")
                reasons.append(f"Loan grade {grade} {impact_verb} default risk.")
                seen_features.add("grade")
            elif "loan_intent" in feat_lower and "intent" not in seen_features:
                intent = str(applicant_dict.get("loan_intent", "")).replace("_", " ")
                reasons.append(f"Loan purpose ({intent}) {impact_verb} default risk.")
                seen_features.add("intent")

            if len(reasons) >= top_n:
                break

        while len(reasons) < top_n:
            reasons.append("Overall application profile influenced the risk score.")

        return reasons[:top_n]

    def explain_single(self, applicant_dict: dict) -> dict:
        """Generate prediction and SHAP explanation for a single applicant."""
        applicant_df = self._dict_to_dataframe(applicant_dict)
        applicant_transformed = self.preprocessor.transform(applicant_df)

        shap_values = self._get_shap_values(applicant_transformed)
        probability_of_default = float(self.model.predict_proba(applicant_transformed)[:, 1][0])
        base_value = self._get_base_value()
        threshold = self._get_optimal_threshold()
        decision = "REJECTED" if probability_of_default >= threshold else "APPROVED"

        contributions = self._build_contributions(shap_values, applicant_dict)
        top_reasons = self._generate_top_reasons(contributions, applicant_dict)

        return {
            "base_value": round(base_value, 4),
            "probability_of_default": round(probability_of_default, 4),
            "decision": decision,
            "threshold": round(threshold, 4),
            "contributions": contributions,
            "top_reasons": top_reasons,
        }


def test_cli():
    """CLI test to verify explain_single() output structure."""
    model_path = DEFAULT_MODELS_DIR / "best_model.joblib"
    feature_names_path = DEFAULT_MODELS_DIR / "feature_names.json"
    background_data_path = DEFAULT_MODELS_DIR / "X_train_bg.npy"

    if not model_path.exists():
        print(f"ERROR: Model not found at {model_path}. Run training first.")
        return

    explainer = CreditExplainer(
        model_path=model_path,
        feature_names_path=feature_names_path,
        background_data_path=background_data_path,
    )

    high_risk = {
        "loan_amnt": 50000.0,
        "person_income": 20000.0,
        "person_emp_length": 1.0,
        "loan_intent": "debt_consolidation",
        "loan_grade": "E",
        "loan_int_rate": 22.0,
        "loan_percent_income": 0.45,
        "cb_person_default_on_file": "Yes",
        "cb_person_cred_hist_length": 3,
    }
    low_risk = {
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

    print("\n--- High-risk applicant ---")
    print(json.dumps(explainer.explain_single(high_risk), indent=2))
    print("\n--- Low-risk applicant ---")
    print(json.dumps(explainer.explain_single(low_risk), indent=2))


if __name__ == "__main__":
    test_cli()
