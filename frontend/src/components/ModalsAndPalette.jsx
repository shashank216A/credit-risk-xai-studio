import React, { useEffect, useState } from "react";

const PHASES = [
  { num: "01", title: "Data Pipeline", desc: "Stratified 70/15/15 split, median/mode imputation, StandardScaler & OneHotEncoder." },
  { num: "02", title: "Model Training", desc: "LogisticRegression, RandomForest & HistGradientBoosting evaluated on ROC-AUC & PR-AUC." },
  { num: "03", title: "Cost Calibration", desc: "Optimal threshold selected with 5x higher penalty for false negatives vs. false positives." },
  { num: "04", title: "SHAP Engine", desc: "Per-applicant feature attributions converted into plain-English underwriting factors." },
  { num: "05", title: "FastAPI Service", desc: "Singleton model loading at startup with Pydantic v2 validation and sub-50ms inference." },
  { num: "06", title: "React + 3D UI", desc: "Glassmorphic dashboard with live radar, waterfall SHAP, EMI math & HD 3D Solar System." },
];

export function CommandPalette({ open, onClose, actions = [] }) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  if (!open) return null;

  const filtered = actions.filter((a) =>
    a.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/75 px-4 pt-24 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-card animate-pop-in w-full max-w-lg overflow-hidden rounded-2xl border border-indigo-400/30 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-slate-700/70 px-4 py-3">
          <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z" />
          </svg>
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or preset..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] text-slate-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500">
              No matching commands
            </div>
          ) : (
            filtered.map((action, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  action.onSelect();
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-slate-200 transition hover:bg-indigo-500/20 hover:text-white"
              >
                <span>{action.label}</span>
                {action.badge && (
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                    {action.badge}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function AboutPipelineModal({ open, onClose, modelInfo }) {
  if (!open) return null;
  const metrics = modelInfo?.validation_metrics || {};

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-card animate-pop-in max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-indigo-400/25 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">
              How It Works — 6-Phase ML Pipeline
            </h2>
            <p className="text-xs text-slate-400">
              Architecture & live backend diagnostics
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-700"
          >
            Close
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PHASES.map((p) => (
            <div
              key={p.num}
              className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5"
            >
              <div className="font-mono-num text-[10px] font-bold text-indigo-400">
                PHASE {p.num}
              </div>
              <div className="mt-0.5 text-sm font-semibold text-slate-100">
                {p.title}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {p.desc}
              </p>
            </div>
          ))}
        </div>

        {modelInfo && (
          <div className="mt-5 rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-widest text-cyan-300">
              Live Model Diagnostics
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <div className="text-slate-400">Precision</div>
                <div className="font-mono-num font-bold text-slate-100">
                  {metrics.precision != null ? Number(metrics.precision).toFixed(3) : "—"}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Recall</div>
                <div className="font-mono-num font-bold text-slate-100">
                  {metrics.recall != null ? Number(metrics.recall).toFixed(3) : "—"}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Brier Score</div>
                <div className="font-mono-num font-bold text-slate-100">
                  {metrics.brier_score != null ? Number(metrics.brier_score).toFixed(3) : "—"}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Features</div>
                <div className="font-mono-num font-bold text-slate-100">
                  {modelInfo.feature_count ?? "—"}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
