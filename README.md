# Credit-Risk AI Predictor (Explainable Loan Default Studio)

An Explainable AI (XAI) credit-risk assessment and loan default prediction web app powered by **FastAPI**, **scikit-learn**, **SHAP**, and **React** — featuring a dark glassmorphic fintech UI, live **Indian Rupee (`₹` / INR)** formatting, interactive model analytics, batch CSV scoring, and an HD **3D Solar System** backdrop.

## Key Features

### Explainable ML & Backend (`backend/`)
- **Preprocessing Pipeline (`src/data_pipeline.py`):** Stratified 70/15/15 train/validation/test split, median imputation + `StandardScaler` for numeric features, and most-frequent imputation + `OneHotEncoder` for categorical features.
- **Model Training & Cost Calibration (`src/train.py`):** Trains `LogisticRegression`, `RandomForestClassifier`, and `HistGradientBoostingClassifier`, evaluates ROC-AUC, PR-AUC, Brier Score, Precision, and Recall, and picks a cost-optimal decision threshold (FP cost = 1, FN cost = 5).
- **SHAP Explainability Engine (`src/explain.py`):** Per-applicant SHAP attributions plus top 3 plain-English decision reasons.
- **FastAPI Service (`app/main.py`):**
  - `GET /health` — Model load status and active threshold
  - `GET /model-info` — Validation metrics, sample counts, feature count, and cost matrix
  - `GET /evaluation-curves` — Live ROC curve, Precision-Recall curve, and cost-weighted confusion matrix on the validation split
  - `POST /predict` — Single-applicant default probability, decision, and SHAP attributions
  - `POST /predict-batch` — Score up to 100 loan applications in one request with summary KPIs

### Interactive Frontend (`frontend/`)
- **Dark Glassmorphism + HD 3D Solar System (`SolarSystem3D.jsx`):** Delta-time paced 3D-projected planets with Saturn/Uranus rings, asteroid belt, shooting comets, smooth fly-in camera zoom (`0.45x`–`4.5x`), drag-to-orbit, decision-reactive aura, and `3D Space` showcase mode.
- **Animated Risk Gauge & Threshold Simulator (`DecisionBanner.jsx`):** Sweeping SVG semi-circle gauge with cutoff tick mark, API latency badge (`ms`), underwriting memo, and a live `5%`–`95%` threshold slider.
- **3-View SHAP Explorer (`ShapWaterfallChart.jsx`):** Switch between `Chart`, `Breakdown`, and cumulative `Waterfall` views, plus **JSON export** and **Print / PDF** report support.
- **EMI Calculator & What-If Counterfactuals (`EmiCounterfactualPanel.jsx`):** Live monthly EMI estimator (`12m`–`60m`) in **`₹` (INR default, `en-IN` formatting)** with `USD` & `EUR` toggle, inline risk/bounds alerts, and clickable quick-fix suggestions for `REJECTED` loans.
- **Live Credit Health Radar (`ApplicantProfileChart.jsx`):** 6-axis Recharts radar chart updating dynamically as you edit inputs or pick one of 6 persona presets.
- **Model Analytics & Batch CSV Modal (`BatchAndAnalyticsModal.jsx`):** Interactive ROC/PR curves, confusion matrix heatmap, CSV upload/paste scoring, and downloadable scored CSV output.
- **History, Compare & Productivity:** `localStorage` run history with Scenario A vs. B side-by-side comparison, `Ctrl+K` command palette, shareable scenario URLs, optional SFX chimes, and a *How It Works* 6-phase pipeline modal.

## Quick Start

### 1. Backend (FastAPI)
```powershell
cd backend
pip install -r ../requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- API docs: `127.0.0.1:8000/docs`
- Health check: `127.0.0.1:8000/health`

*(Pre-trained artifacts are already saved in `backend/models/` so you can start serving immediately without retraining.)*

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```

Open **`localhost:5173`** in your browser.

### Optional: Retrain Pipeline
```powershell
cd backend
python -m src.data_pipeline
python -m src.train
python -m src.explain
```

## Keyboard Shortcuts
- **`Ctrl+K`** — Open Command Palette
- **`Space`** — Pause/Resume orbits (in `3D Space` mode)
- **`+` / `−`** — Zoom in/out inside the Solar System
- **`R`** — Reset camera zoom (in `3D Space` mode)
- **`Esc`** — Close modals or exit `3D Space` mode

## Disclaimer
This project uses synthetic credit-risk data for educational and portfolio demonstration purposes. It is **not** financial or lending advice.

## License
MIT — see [LICENSE](LICENSE).
