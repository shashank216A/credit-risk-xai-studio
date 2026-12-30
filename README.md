# Credit-Risk Loan Default Predictor

## Overview

This is an Explainable AI system for credit risk assessment and loan default prediction.
The system uses multiple classification models with SHAP-based explanations to
provide transparent decisions on loan approval/rejection.

## Architecture

The application follows a 6-phase development pipeline:

### Phase 1: Project Setup, Data Pipeline & EDA
- Data loading and stratified train/validation/test split (70/15/15)
- ColumnTransformer preprocessing pipeline with:
  - Median imputation for numeric features
  - StandardScaler for numeric feature scaling
  - Most_frequent imputation + OneHotEncoder for categorical features
- `get_feature_names()` helper for mapping transformed columns back

### Phase 2: Model Training, Comparison & Threshold Calibration
- Three models trained:
  - LogisticRegression (class_weight='balanced')
  - RandomForestClassifier (class_weight='balanced')
  - HistGradientBoostingClassifier
- Evaluation metrics: ROC-AUC, PR-AUC, Brier Score, Recall, Precision
- Cost-optimal threshold selection (FP costs 5x more than FN)
- Best model saved with preprocessor, feature names, metadata
- SHAP background sample (~100 rows) saved for initialization

### Phase 3: SHAP Explainability Engine
- `CreditExplainer` class loading model, preprocessor, feature names, background data
- Proper handling of SHAP value dimensions across SHAP versions
- `explain_single(applicant_dict)` returning:
  - `base_value`: Average expected log-odds/probability
  - `probability_of_default`: Float 0.0 to 1.0
  - `decision`: "APPROVED" or "REJECTED" based on threshold
  - `contributions`: Sorted list of SHAP feature contributions
  - `top_reasons`: Top 3 plain-English decision reasons

### Phase 4: FastAPI Backend Service
- REST API with CORS enabled for React frontend
- Endpoints:
  - `GET /health` - Model status
  - `GET /model-info` - Validation metrics & threshold
  - `POST /predict` - Full prediction with SHAP explanations
- Singleton model loading at startup for fast inference

### Phase 5: React Frontend Dashboard
- Vite + Tailwind CSS + Recharts interface
- Loan application form with validation
- Decision banner (APPROVED/REJECTED with color coding)
- SHAP waterfall chart (vertical bar chart with risk/green coloring)
- Example data loading buttons

### Phase 6: Containerization & Polish
- Docker containers for backend and frontend
- pytest test suite for API verification
- docker-compose.yml for orchestration

## Directory Structure

```
credit-risk-loan-default-predictor/
├── backend/
│   ├── data/              # Raw & processed datasets
│   ├── models/            # Saved pipeline (.joblib), SHAP background, config
│   ├── notebooks/         # EDA & experimentation
│   ├── src/
│   │   ├── data_pipeline.py    # Preprocessing pipeline
│   │   ├── train.py            # Model training & comparison
│   │   ├── evaluate.py         # Evaluation & threshold tuning
│   │   └── explain.py          # SHAP explainability engine
│   ├── app/
│   │   ├── main.py             # FastAPI entry point & CORS
│   │   ├── schemas.py          # Pydantic v2 models
│   │   └── service.py          # Model loading & prediction
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ApplicationForm.jsx
│   │   │   ├── DecisionBanner.jsx
│   │   │   └── ShapWaterfallChart.jsx
│   │   ├── services/api.js
│   │   └── App.jsx
│   └── package.json
├── phase6_docker.py         # Docker/generate scripts
├── requirements.txt
└── README.md
```

## Quick Start

### Local Development (without Docker)

1. **Backend**:
   ```bash
   cd backend
   pip install -r requirements.txt
   python -m src.data_pipeline      # Phase 1: Generate data & test pipeline
   python -m src.train              # Phase 2: Train models & save artifacts
   python -m src.explain            # Phase 3: Test SHAP explainer
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

2. **Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   # App available at http://localhost:5173
   ```

3. **Access the API**:
   - API at `http://localhost:8000`
   - Health: `GET /health`
   - Model info: `GET /model-info`
   - Predict: `POST /predict` with JSON body

### With Docker

```bash
docker-compose up --build
```

- Backend: `http://localhost:8000`
- Frontend: `http://localhost:3000`
- Vite dev server: `http://localhost:5173` (if using override)

## Model Artifacts

After running Phase 2 training, the following files are saved to `backend/models/`:
- `best_model.joblib` - Trained model + preprocessor combo
- `feature_names.json` - List of transformed feature names
- `metadata.json` - Training metrics, optimal threshold, class imbalance info
- `X_train_bg.npy` - SHAP background sample (100 rows)

## Using the SHAP Explanations

The `top_reasons` field contains 3 plain-English sentences explaining the decision,
e.g.:
- "High loan-to-income ratio (0.42) increased default risk."
- "Low income ($20,000) increased default risk."
- "Previous defaults on file increased default risk."

The `contributions` list shows each feature's SHAP value, sorted by absolute impact.
Positive SHAP values increase default risk (red in the waterfall chart),
negative values reduce default risk (green).

## API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/health` | GET | Returns model loaded status and version |
| `/model-info` | GET | Returns validation metrics and optimal threshold |
| `/predict` | POST | Takes LoanApplicationRequest, returns PredictionResponse with SHAP explanations |

## Sample curl command

```bash
curl -X POST "http://localhost:8000/predict" \
  -H "Content-Type: application/json" \
  -d '{
    "loan_amnt": 5000,
    "person_income": 80000,
    "person_emp_length": 10,
    "loan_intent": "education",
    "loan_grade": "A",
    "loan_int_rate": 6,
    "loan_percent_income": 0.05,
    "cb_person_default_on_file": "No",
    "cb_person_cred_hist_length": 25
  }'
```

## License

This project is for educational and demonstration purposes.