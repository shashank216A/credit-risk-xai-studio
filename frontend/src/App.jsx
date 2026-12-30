import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ApplicationForm } from "./components/ApplicationForm";
import { ApplicantProfileChart } from "./components/ApplicantProfileChart";
import { DecisionBanner } from "./components/DecisionBanner";
import { EmiCounterfactualPanel } from "./components/EmiCounterfactualPanel";
import { HistoryCompareDrawer } from "./components/HistoryCompareDrawer";
import { BatchAndAnalyticsModal } from "./components/BatchAndAnalyticsModal";
import { AboutPipelineModal, CommandPalette } from "./components/ModalsAndPalette";
import { ShapWaterfallChart } from "./components/ShapWaterfallChart";
import { SolarSystem3D } from "./components/SolarSystem3D";
import {
  api,
  CURRENCIES,
  decodeScenarioFromUrl,
  encodeScenarioToUrl,
  PRESETS,
} from "./services/api";

const DEFAULT_VALUES = {
  loan_amnt: 5000,
  person_income: 80000,
  person_emp_length: 10,
  loan_intent: "education",
  loan_grade: "A",
  loan_int_rate: 6,
  loan_percent_income: 0.05,
  cb_person_default_on_file: "No",
  cb_person_cred_hist_length: 25,
};

const HISTORY_KEY = "credit_risk_history_v1";

function playChime(isApproved) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isApproved ? 587.33 : 246.94, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      isApproved ? 880 : 196,
      ctx.currentTime + 0.18
    );
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
  } catch {
    // ignore audio errors
  }
}

function StatCard({ label, value, accent }) {
  return (
    <div className="glass-card animate-fade-up rounded-2xl px-4 py-3.5 transition hover:-translate-y-0.5 hover:border-indigo-400/30">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
        {label}
      </div>
      <div className={`font-mono-num mt-1 text-lg font-bold ${accent}`}>
        {value}
      </div>
    </div>
  );
}

const MIN_ZOOM = 0.45;
const MAX_ZOOM = 4.5;

export default function App() {
  const [form, setForm] = useState(
    () => decodeScenarioFromUrl() || DEFAULT_VALUES
  );
  const [prediction, setPrediction] = useState(null);
  const [error, setError] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [isPredicting, setIsPredicting] = useState(false);

  // Preferences & UI State
  const [currency, setCurrency] = useState("INR");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // History persisted in localStorage
  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    } catch {
      return [];
    }
  });

  // Solar System Controls
  const [spacePaused, setSpacePaused] = useState(false);
  const [spaceSpeed, setSpaceSpeed] = useState(1);
  const [spaceZoom, setSpaceZoom] = useState(1);
  const [showcaseMode, setShowcaseMode] = useState(false);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    api
      .checkHealth()
      .then(() => {
        setBackendStatus("online");
        return api.getModelInfo();
      })
      .then((info) => setModelInfo(info))
      .catch(() => {
        setBackendStatus("offline");
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 15)));
    } catch {
      // ignore storage quota errors
    }
  }, [history]);

  const adjustZoom = useCallback((delta) => {
    setSpaceZoom((prev) =>
      Number(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prev + delta)).toFixed(2))
    );
  }, []);

  const toggleShowcase = useCallback(() => {
    setShowcaseMode((prev) => {
      const next = !prev;
      if (next && spaceZoom < 1.35) setSpaceZoom(1.45);
      else if (!next) setSpaceZoom(1);
      return next;
    });
  }, [spaceZoom]);

  // Global keyboard shortcuts (Ctrl+K, Space, Esc, R, +, -)
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setAboutOpen(false);
        setAnalyticsOpen(false);
        if (showcaseMode) {
          setShowcaseMode(false);
          setSpaceZoom(1);
        }
        return;
      }
      if (showcaseMode) {
        if (e.code === "Space") {
          e.preventDefault();
          setSpacePaused((p) => !p);
        } else if (e.key.toLowerCase() === "r") {
          setSpaceZoom(1.45);
        } else if (e.key === "+" || e.key === "=") {
          adjustZoom(0.35);
        } else if (e.key === "-") {
          adjustZoom(-0.35);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showcaseMode, adjustZoom]);

  const handlePrediction = useCallback(
    (resp, usedForm) => {
      setPrediction(resp);
      if (soundEnabled) playChime(resp.decision === "APPROVED");
      const entry = {
        id: Date.now(),
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        form: usedForm || form,
        prediction: resp,
      };
      setHistory((prev) => [entry, ...prev].slice(0, 15));
    },
    [form, soundEnabled]
  );

  const handleShareLink = () => {
    const url = encodeScenarioToUrl(form);
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast("Shareable scenario link copied!");
  };

  const handleExportJson = () => {
    if (!prediction) return;
    const blob = new Blob([JSON.stringify({ form, prediction }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `credit-risk-${prediction.decision.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Prediction JSON downloaded!");
  };

  const handleApplyQuickFix = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    showToast("Applied quick fix — click Predict to re-score!");
  };

  const cycleSpeed = () => {
    setSpaceSpeed((prev) =>
      prev === 0.25 ? 0.5 : prev === 0.5 ? 1 : prev === 1 ? 2 : 0.25
    );
  };

  const paletteActions = useMemo(
    () => [
      ...PRESETS.map((p) => ({
        label: `Load preset: ${p.label}`,
        badge: "Preset",
        onSelect: () => {
          setForm({ ...p.data });
          setError(null);
        },
      })),
      {
        label: showcaseMode ? "Exit 3D Space Mode" : "Enter 3D Space Mode",
        badge: "View",
        onSelect: toggleShowcase,
      },
      {
        label: spacePaused ? "Resume Solar System Orbits" : "Pause Solar System Orbits",
        badge: "3D",
        onSelect: () => setSpacePaused((p) => !p),
      },
      {
        label: "Copy Shareable Scenario Link",
        badge: "Share",
        onSelect: handleShareLink,
      },
      {
        label: "Open Model Analytics & Batch CSV",
        badge: "ML",
        onSelect: () => setAnalyticsOpen(true),
      },
      {
        label: "Open How It Works (6-Phase Pipeline)",
        badge: "Docs",
        onSelect: () => setAboutOpen(true),
      },
      {
        label: "Switch Currency: USD ($)",
        badge: "FX",
        onSelect: () => setCurrency("USD"),
      },
      {
        label: "Switch Currency: INR (₹)",
        badge: "FX",
        onSelect: () => setCurrency("INR"),
      },
      {
        label: "Switch Currency: EUR (€)",
        badge: "FX",
        onSelect: () => setCurrency("EUR"),
      },
    ],
    [showcaseMode, spacePaused, toggleShowcase]
  );

  const metrics = modelInfo?.validation_metrics;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#03060f] text-slate-100">
      {/* HD 3D Solar System Layer */}
      <SolarSystem3D
        decision={prediction?.decision || null}
        paused={spacePaused}
        speedMultiplier={spaceSpeed}
        zoom={spaceZoom}
        showcaseMode={showcaseMode}
        onWheelZoom={adjustZoom}
      />

      {/* Subtle Vignette */}
      <div
        className={`pointer-events-none fixed inset-0 z-[1] transition-opacity duration-500 ${
          showcaseMode ? "opacity-15" : "opacity-55"
        }`}
        style={{
          background:
            "radial-gradient(circle at center, transparent 15%, rgba(3, 6, 15, 0.85) 100%)",
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="animate-pop-in fixed left-1/2 top-5 z-50 -translate-x-1/2 rounded-full border border-indigo-400/40 bg-slate-950/90 px-4 py-2 text-xs font-semibold text-indigo-200 shadow-2xl backdrop-blur-xl">
          {toast}
        </div>
      )}

      {/* Subtle Helper Pill while inside 3D Space */}
      {showcaseMode && (
        <div className="animate-fade-up pointer-events-none fixed left-1/2 top-5 z-20 -translate-x-1/2 rounded-full border border-slate-700/60 bg-slate-950/60 px-4 py-1.5 text-xs text-slate-300 backdrop-blur-xl">
          Drag to orbit · Scroll or <strong className="text-cyan-300">+ / −</strong> to zoom · <strong className="text-indigo-300">Space</strong> pause · <strong className="text-indigo-300">ESC</strong> exit
        </div>
      )}

      {/* Dashboard Shell */}
      <div
        className={`relative z-10 transition-all duration-500 ${
          showcaseMode
            ? "pointer-events-none scale-[0.97] opacity-0"
            : "scale-100 opacity-100"
        }`}
      >
        {/* Header */}
        <header className="border-b border-slate-800/60 bg-slate-950/45 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 shadow-lg shadow-indigo-500/30">
                <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth="2.2" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                </svg>
              </div>
              <div>
                <h1 className="bg-gradient-to-r from-white via-indigo-100 to-cyan-200 bg-clip-text text-xl font-extrabold tracking-tight text-transparent sm:text-2xl">
                  Credit-Risk AI Predictor
                </h1>
                <p className="text-xs text-slate-300/80">
                  Explainable loan default intelligence powered by scikit-learn & SHAP
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-indigo-400/50 hover:text-white"
              >
                <span>Commands</span>
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] text-slate-400">
                  Ctrl+K
                </kbd>
              </button>

              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                aria-label="Select display currency"
                className="rounded-full border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5 text-xs font-semibold text-slate-200 focus:outline-none"
              >
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className={`rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
                  soundEnabled
                    ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-300"
                    : "border-slate-700/70 bg-slate-900/70 text-slate-400 hover:text-slate-200"
                }`}
                title="Toggle chime sound effects"
              >
                {soundEnabled ? "SFX On" : "SFX Off"}
              </button>

              <button
                type="button"
                onClick={handleShareLink}
                className="rounded-full border border-slate-700/70 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-indigo-400/50 hover:text-white"
              >
                Share
              </button>

              <button
                type="button"
                onClick={() => setAnalyticsOpen(true)}
                className="rounded-full border border-cyan-400/30 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/25"
              >
                Analytics & Batch
              </button>

              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-500/25"
              >
                How It Works
              </button>

              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md ${
                  backendStatus === "online"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : backendStatus === "offline"
                      ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                      : "border-slate-700 bg-slate-800/70 text-slate-300"
                }`}
              >
                <span className="relative flex h-2 w-2">
                  {backendStatus === "online" && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      backendStatus === "online"
                        ? "bg-emerald-400"
                        : backendStatus === "offline"
                          ? "bg-rose-400"
                          : "bg-slate-400"
                    }`}
                  />
                </span>
                {backendStatus === "online"
                  ? "API Live"
                  : backendStatus === "offline"
                    ? "API Offline"
                    : "Connecting..."}
              </span>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto max-w-6xl space-y-6 px-4 py-7 pb-24 sm:px-6">
          {error && (
            <div className="animate-fade-up flex items-center gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-300 backdrop-blur-md">
              {error}
            </div>
          )}

          {/* Model Telemetry Strip */}
          {modelInfo && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Active Model" value={modelInfo.model_name} accent="text-indigo-300" />
              <StatCard
                label="Threshold"
                value={`${(Number(modelInfo.optimal_threshold) * 100).toFixed(1)}%`}
                accent="text-cyan-300"
              />
              <StatCard
                label="ROC-AUC"
                value={metrics?.roc_auc != null ? Number(metrics.roc_auc).toFixed(3) : "—"}
                accent="text-emerald-300"
              />
              <StatCard
                label="PR-AUC"
                value={
                  metrics?.pr_auc != null
                    ? Number(metrics.pr_auc).toFixed(3)
                    : metrics?.brier_score != null
                      ? Number(metrics.brier_score).toFixed(3)
                      : "—"
                }
                accent="text-violet-300"
              />
            </div>
          )}

          {/* Two-Column Dashboard Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <ApplicationForm
                form={form}
                onFormChange={setForm}
                onPrediction={handlePrediction}
                onError={setError}
                onSubmittingChange={setIsPredicting}
                currency={currency}
                modelInfo={modelInfo}
              />
              <ApplicantProfileChart formData={form} />
            </div>

            <div className="space-y-6 lg:col-span-7">
              <DecisionBanner
                decision={prediction?.decision}
                riskPercentage={prediction ? prediction.risk_score * 100 : undefined}
                threshold={prediction?.threshold}
                topReasons={prediction?.top_reasons}
                latencyMs={prediction?.latencyMs}
                loading={isPredicting}
              />
              <EmiCounterfactualPanel
                form={form}
                prediction={prediction}
                currency={currency}
                onApplyQuickFix={handleApplyQuickFix}
              />
              {prediction && !isPredicting && (
                <ShapWaterfallChart
                  contributions={prediction.contributions}
                  baseValue={prediction.base_value}
                  onExportJson={handleExportJson}
                />
              )}
            </div>
          </div>

          {/* History & Side-by-Side Comparison */}
          <HistoryCompareDrawer
            history={history}
            currency={currency}
            onLoadEntry={(item) => {
              setForm({ ...item.form });
              setPrediction(item.prediction);
              showToast("Loaded scenario from history");
            }}
            onClearHistory={() => setHistory([])}
          />
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-800/60 bg-slate-950/50 py-5 text-center text-xs text-slate-500 backdrop-blur-md">
          Credit-Risk AI Predictor · FastAPI + scikit-learn + SHAP + React ·{" "}
          <span className="text-slate-400">
            Educational Demo — Not Financial Advice
          </span>
        </footer>
      </div>

      {/* Modals */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        actions={paletteActions}
      />
      <AboutPipelineModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        modelInfo={modelInfo}
      />
      <BatchAndAnalyticsModal
        open={analyticsOpen}
        onClose={() => setAnalyticsOpen(false)}
        currency={currency}
      />

      {/* Floating 3D Solar System Control Bar */}
      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-1 rounded-full border border-slate-700/70 bg-slate-950/75 p-1.5 text-xs shadow-2xl backdrop-blur-xl">
        <button
          type="button"
          onClick={() => adjustZoom(-0.35)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold text-slate-200 transition hover:bg-slate-800"
          title="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => setSpaceZoom(1)}
          className="font-mono-num min-w-[3rem] rounded-full px-1.5 py-1 text-center font-semibold text-indigo-300 transition hover:bg-slate-800"
          title="Reset zoom to 1.0x"
        >
          {spaceZoom.toFixed(1)}x
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(0.35)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold text-slate-200 transition hover:bg-slate-800"
          title="Zoom in"
        >
          +
        </button>

        <span className="mx-1 h-4 w-px bg-slate-700/70" />

        <button
          type="button"
          onClick={() => setSpacePaused((p) => !p)}
          className="rounded-full px-2.5 py-1.5 font-medium text-slate-200 transition hover:bg-slate-800"
          title={spacePaused ? "Resume orbits" : "Pause orbits"}
        >
          {spacePaused ? "Play" : "Pause"}
        </button>
        <button
          type="button"
          onClick={cycleSpeed}
          className="font-mono-num rounded-full px-2 py-1.5 font-semibold text-cyan-300 transition hover:bg-slate-800"
          title="Change orbit speed"
        >
          {spaceSpeed}x
        </button>
        <button
          type="button"
          onClick={toggleShowcase}
          className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
            showcaseMode
              ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/40"
              : "bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/30"
          }`}
        >
          {showcaseMode ? "Show UI" : "3D Space"}
        </button>
      </div>
    </div>
  );
}
