"""
Phase 1: Data Pipeline for Credit-Risk Loan Default Predictor

This module:
1. Loads tabular credit-risk dataset (or generates a realistic synthetic dataset)
2. Performs stratified train/validation/test split (70/15/15) to prevent data leakage
3. Builds a reusable scikit-learn ColumnTransformer preprocessing pipeline:
   - Median imputation + StandardScaler for numeric features
   - Most_frequent imputation + OneHotEncoder(handle_unknown='ignore') for categorical features
4. Provides get_feature_names() helper to map transformed columns back
"""

from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler, OneHotEncoder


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

LOAN_INTENT_OPTIONS = [
    "education",
    "debt_consolidation",
    "home",
    "personal",
    "major_purchase",
    "small_business",
]

LOAN_GRADE_OPTIONS = ["A", "B", "C", "D", "E"]
DEFAULT_ON_FILE_OPTIONS = ["No", "Yes"]


def load_data(filepath: str | None = None) -> pd.DataFrame:
    """
    Load credit-risk dataset from CSV, or generate a synthetic dataset
    matching the expected credit-risk feature schema.
    """
    expected_columns = [
        "loan_amnt",
        "person_income",
        "person_emp_length",
        "loan_intent",
        "loan_grade",
        "loan_int_rate",
        "loan_percent_income",
        "cb_person_default_on_file",
        "cb_person_cred_hist_length",
        "loan_status",
    ]

    if filepath:
        df = pd.read_csv(filepath)
        if "loan_status" not in df.columns and "target" in df.columns:
            df = df.rename(columns={"target": "loan_status"})
        df = df[[c for c in expected_columns if c in df.columns]].copy()
    else:
        rng = np.random.default_rng(42)
        n = 1500

        person_income = rng.lognormal(mean=10.9, sigma=0.55, size=n).clip(15000, 250000).round(2)
        loan_percent_income = rng.uniform(0.03, 0.55, size=n).round(4)
        loan_amnt = (person_income * loan_percent_income).clip(1000, 100000).round(2)
        person_emp_length = rng.integers(0, 35, size=n).astype(float)
        loan_grade = rng.choice(LOAN_GRADE_OPTIONS, size=n, p=[0.28, 0.27, 0.21, 0.14, 0.10])

        grade_rate_base = {"A": 7.0, "B": 10.5, "C": 14.0, "D": 17.5, "E": 21.5}
        loan_int_rate = np.array([
            np.clip(grade_rate_base[g] + rng.normal(0, 1.5), 5.0, 28.0) for g in loan_grade
        ]).round(2)

        loan_intent = rng.choice(LOAN_INTENT_OPTIONS, size=n)
        cb_person_default_on_file = rng.choice(DEFAULT_ON_FILE_OPTIONS, size=n, p=[0.80, 0.20])
        cb_person_cred_hist_length = rng.integers(1, 30, size=n)

        # Realistic default log-odds model
        log_odds = (
            -2.4
            + 4.5 * (loan_percent_income - 0.20)
            + 0.12 * (loan_int_rate - 12.0)
            - 0.000018 * (person_income - 55000.0)
            - 0.04 * person_emp_length
            - 0.03 * cb_person_cred_hist_length
            + np.isin(loan_grade, ["D", "E"]) * 0.9
            + (loan_grade == "E") * 0.5
            + (cb_person_default_on_file == "Yes") * 1.4
            + (loan_intent == "debt_consolidation") * 0.45
            + (loan_intent == "small_business") * 0.35
            - (loan_intent == "education") * 0.25
        )
        default_prob = 1.0 / (1.0 + np.exp(-log_odds))
        loan_status = rng.binomial(1, default_prob).astype(int)

        df = pd.DataFrame({
            "loan_amnt": loan_amnt,
            "person_income": person_income,
            "person_emp_length": person_emp_length,
            "loan_intent": loan_intent,
            "loan_grade": loan_grade,
            "loan_int_rate": loan_int_rate,
            "loan_percent_income": loan_percent_income,
            "cb_person_default_on_file": cb_person_default_on_file,
            "cb_person_cred_hist_length": cb_person_cred_hist_length,
            "loan_status": loan_status,
        })

    df["loan_status"] = df["loan_status"].astype(int)
    df["cb_person_default_on_file"] = df["cb_person_default_on_file"].astype(str)
    return df


def get_feature_names(preprocessor: ColumnTransformer) -> list[str]:
    """
    Get clean human-readable feature names from a fitted ColumnTransformer.
    """
    raw_names = preprocessor.get_feature_names_out()
    clean_names = []
    for name in raw_names:
        if name.startswith("num__"):
            clean_names.append(name[len("num__"):])
        elif name.startswith("cat__"):
            clean_names.append(name[len("cat__"):])
        else:
            clean_names.append(str(name))
    return clean_names


def create_preprocessing_pipeline() -> ColumnTransformer:
    """
    Build and return a ColumnTransformer preprocessing pipeline.
    """
    numeric_transformer = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ])

    categorical_transformer = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
    ])

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", numeric_transformer, NUMERIC_FEATURES),
            ("cat", categorical_transformer, CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )
    return preprocessor


def split_data(
    df: pd.DataFrame,
    target_column: str = "loan_status",
    test_size: float = 0.15,
    val_size: float = 0.15,
    random_state: int = 42,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.Series, pd.Series, pd.Series]:
    """
    Perform stratified train/validation/test split (default 70/15/15).
    """
    X = df.drop(columns=[target_column])
    y = df[target_column]

    X_temp, X_test, y_temp, y_test = train_test_split(
        X, y,
        test_size=test_size,
        stratify=y,
        random_state=random_state,
    )

    val_adj_size = val_size / (1 - test_size)

    X_train, X_val, y_train, y_val = train_test_split(
        X_temp, y_temp,
        test_size=val_adj_size,
        stratify=y_temp,
        random_state=random_state,
    )

    return X_train, X_val, X_test, y_train, y_val, y_test


if __name__ == "__main__":
    print("Loading sample data...")
    df = load_data()
    print(f"Dataset shape: {df.shape}")
    print(f"Target distribution: {df['loan_status'].value_counts().to_dict()}")

    X_train, X_val, X_test, y_train, y_val, y_test = split_data(df)
    print(f"Train: {X_train.shape[0]}, Val: {X_val.shape[0]}, Test: {X_test.shape[0]}")

    preprocessor = create_preprocessing_pipeline()
    X_train_transformed = preprocessor.fit_transform(X_train)
    feature_names = get_feature_names(preprocessor)
    print(f"Transformed feature count: {len(feature_names)}")
    print(f"Feature names: {feature_names}")
    print(f"Transformed train shape: {X_train_transformed.shape}")
    print("Phase 1 data pipeline setup complete!")
