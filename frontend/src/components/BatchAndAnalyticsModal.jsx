import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { api, formatMoney } from "../services/api";

const SAMPLE_CSV = `loan_amnt,person_income,person_emp_length,loan_intent,loan_grade,loan_int_rate,loan_percent_income,cb_person_default_on_file,cb_person_cred_hist_length
5000,80000,10,education,A,6.0,0.06,No,25
50000,22000,1,debt_consolidation,E,22.0,0.45,Yes,3
18000,68000,6,home,B,9.5,0.26,No,18
28000,52000,3,small_business,D,18.5,0.42,Yes,8
12000,95000,12,major_purchase,A,7.2,0.13,No,30`;

function parseCsvToApplications(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) throw new Error("CSV must have a header row and at least 1 data row.");

  const headers = lines[0].split(",").map((h) => h.trim());
  const required = [
    "loan_amnt",
    "person_income",
    "person_emp_length",
    "loan_intent",
    "loan_grade",
    "loan_int_rate",
    "loan_percent_income",
    "cb_person_default_on_file",
    "cb_person_cred_hist_length",
  ];
  const missing = required.filter((col) => !headers.includes(col));
  if (missing.length > 0) {
    throw new Error(`Missing required CSV columns: ${missing.join(", ")}`);
  }

  return lines.slice(1, 101).map((line) => {
    const vals = line.split(",").map((v) => v.trim());
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = vals[i];
    });
    return {
      loan_amnt: Number(obj.loan_amnt),
      person_income: Number(obj.person_income),
      person_emp_length: Number(obj.person_emp_length),
      loan_intent: obj.loan_intent,
      loan_grade: obj.loan_grade,
      loan_int_rate: Number(obj.loan_int_rate),
      loan_percent_income: Number(obj.loan_percent_income),
      cb_person_default_on_file: obj.cb_person_default_on_file,
      cb_person_cred_hist_length: parseInt(obj.cb_person_cred_hist_length, 10),
    };
  });
}

export function BatchAndAnalyticsModal({ open, onClose, currency = "USD" }) {
  const [tab, setTab] = useState("analytics");
  const [curves, setCurves] = useState(null);
  const [curvesLoading, setCurvesLoading] = useState(false);
  const [curvesError, setCurvesError] = useState(null);

  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [batchResult, setBatchResult] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchError, setBatchError] = useState(null);

  useEffect(() => {
    if (!open || tab !== "analytics" || curves) return;
    setCurvesLoading(true);
    setCurvesError(null);
    api
      .getEvaluationCurves()
      .then((data) => setCurves(data))
      .catch((err) => setCurvesError(err.message || "Failed to load evaluation curves"))
      .finally(() => setCurvesLoading(false));
  }, [open, tab, curves]);

  if (!open) return null;

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCsvText(String(ev.target?.result || ""));
      setBatchError(null);
    };
    reader.readAsText(file);
  };

  const handleRunBatch = async () => {
    setBatchLoading(true);
    setBatchError(null);
    try {
      const applications = parseCsvToApplications(csvText);
      const resp = await api.predictBatch(applications);
      setBatchResult(resp);
    } catch (err) {
      setBatchError(err.message || "Batch scoring failed");
    } finally {
      setBatchLoading(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!batchResult) return;
    const header = "row,decision,risk_score_pct,threshold_pct,loan_amnt,loan_grade,top_reason";
    const rows = batchResult.results.map(
      (r) =>
        `${r.index},${r.decision},${(r.risk_score * 100).toFixed(2)},${(r.threshold * 100).toFixed(1)},${r.loan_amnt},${r.loan_grade},"${String(r.top_reason).replace(/"/g, '""')}"`
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "credit-risk-batch-scored.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const cm = curves?.confusion_matrix;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-card animate-pop-in max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-indigo-400/30 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              Model Analytics & Batch CSV Scoring
            </h2>
            <p className="text-xs text-slate-400">
              Live validation curves from scikit-learn & multi-applicant scoring
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-700/70 bg-slate-900/70 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab("analytics")}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  tab === "analytics"
                    ? "bg-indigo-500 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                ROC / PR & Matrix
              </button>
              <button
                type="button"
                onClick={() => setTab("batch")}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  tab === "batch"
                    ? "bg-indigo-500 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Batch CSV
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        </div>

        {/* Analytics Tab */}
        {tab === "analytics" && (
          <div className="space-y-5">
            {curvesLoading && (
              <div className="py-10 text-center text-xs text-indigo-300">
                Computing live ROC, Precision-Recall & Confusion Matrix from validation set...
              </div>
            )}
            {curvesError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
                {curvesError} — restart the FastAPI backend so it loads the new `/evaluation-curves` endpoint.
              </div>
            )}

            {curves && (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* ROC Curve */}
                  <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-cyan-300">
                      ROC Curve (Validation Set)
                    </h3>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={curves.roc_curve} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                          <XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 10, fill: "#94a3b8" }} />
                          <YAxis dataKey="tpr" type="number" domain={[0, 1]} tick={{ fontSize: 10, fill: "#94a3b8" }} />
                          <Tooltip
                            contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 11 }}
                          />
                          <ReferenceLine
                            segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
                            stroke="#64748b"
                            strokeDasharray="4 4"
                          />
                          <Area
                            type="monotone"
                            dataKey="tpr"
                            stroke="#22d3ee"
                            fill="rgba(34,211,238,0.18)"
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* PR Curve */}
                  <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-indigo-300">
                      Precision-Recall Curve
                    </h3>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={curves.pr_curve} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                          <XAxis dataKey="recall" type="number" domain={[0, 1]} tick={{ fontSize: 10, fill: "#94a3b8" }} />
                          <YAxis dataKey="precision" type="number" domain={[0, 1]} tick={{ fontSize: 10, fill: "#94a3b8" }} />
                          <Tooltip
                            contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 11 }}
                          />
                          <Area
                            type="monotone"
                            dataKey="precision"
                            stroke="#818cf8"
                            fill="rgba(129,140,248,0.18)"
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Confusion Matrix */}
                {cm && (
                  <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                        Cost-Weighted Confusion Matrix (Cutoff {(cm.threshold * 100).toFixed(1)}%)
                      </h3>
                      <span className="font-mono-num text-xs text-slate-300">
                        Total Cost: <strong className="text-amber-300">{cm.total_cost}</strong> (FP×{curves.cost_matrix.fp_cost} + FN×{curves.cost_matrix.fn_cost})
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-center">
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                        <div className="text-[10px] uppercase tracking-wider text-emerald-300">True Negative (Good Approved)</div>
                        <div className="font-mono-num mt-1 text-2xl font-bold text-emerald-400">{cm.tn}</div>
                      </div>
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                        <div className="text-[10px] uppercase tracking-wider text-amber-300">False Positive (Cost ×{curves.cost_matrix.fp_cost})</div>
                        <div className="font-mono-num mt-1 text-2xl font-bold text-amber-400">{cm.fp}</div>
                      </div>
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                        <div className="text-[10px] uppercase tracking-wider text-rose-300">False Negative (Cost ×{curves.cost_matrix.fn_cost})</div>
                        <div className="font-mono-num mt-1 text-2xl font-bold text-rose-400">{cm.fn}</div>
                      </div>
                      <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
                        <div className="text-[10px] uppercase tracking-wider text-cyan-300">True Positive (Default Caught)</div>
                        <div className="font-mono-num mt-1 text-2xl font-bold text-cyan-400">{cm.tp}</div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Batch CSV Tab */}
        {tab === "batch" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-indigo-400/50">
                  Upload CSV
                  <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => setCsvText(SAMPLE_CSV)}
                  className="rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
                >
                  Load Sample CSV
                </button>
              </div>
              <button
                type="button"
                onClick={handleRunBatch}
                disabled={batchLoading}
                className="rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:opacity-95 disabled:opacity-60"
              >
                {batchLoading ? "Scoring Batch..." : "Score All Rows"}
              </button>
            </div>

            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={6}
              className="glass-input w-full rounded-xl p-3 font-mono-num text-[11px] leading-relaxed"
              placeholder="Paste CSV rows here..."
            />

            {batchError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                {batchError}
              </div>
            )}

            {batchResult && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-lg bg-slate-800 px-2.5 py-1 font-mono-num text-slate-200">
                      Total: <strong>{batchResult.summary.total}</strong>
                    </span>
                    <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono-num text-emerald-300">
                      Approved: <strong>{batchResult.summary.approved}</strong>
                    </span>
                    <span className="rounded-lg bg-rose-500/15 px-2.5 py-1 font-mono-num text-rose-300">
                      Rejected: <strong>{batchResult.summary.rejected}</strong>
                    </span>
                    <span className="rounded-lg bg-indigo-500/15 px-2.5 py-1 font-mono-num text-indigo-300">
                      Avg Risk: <strong>{(batchResult.summary.avg_risk_score * 100).toFixed(1)}%</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    Download Scored CSV
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-700/60">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/90 text-[10px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Decision</th>
                        <th className="px-3 py-2">Risk %</th>
                        <th className="px-3 py-2">Loan</th>
                        <th className="px-3 py-2">Grade</th>
                        <th className="px-3 py-2">Top Driver</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 bg-slate-950/40">
                      {batchResult.results.map((r) => (
                        <tr key={r.index} className="hover:bg-slate-900/60">
                          <td className="px-3 py-2 font-mono-num text-slate-400">{r.index}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                r.decision === "APPROVED"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-rose-500/20 text-rose-300"
                              }`}
                            >
                              {r.decision}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono-num font-semibold text-slate-200">
                            {(r.risk_score * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2 font-mono-num text-slate-300">
                            {formatMoney(r.loan_amnt, currency)}
                          </td>
                          <td className="px-3 py-2 font-semibold text-slate-200">{r.loan_grade}</td>
                          <td className="px-3 py-2 text-slate-400">{r.top_reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
