import React, { useState } from "react";
import { api, CURRENCIES, formatMoney, PRESETS } from "../services/api";

const NUMERIC_FIELDS = new Set([
  "loan_amnt",
  "person_income",
  "person_emp_length",
  "loan_int_rate",
  "loan_percent_income",
  "cb_person_cred_hist_length",
]);

const GRADES = [
  { key: "A", active: "border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-emerald-500/20" },
  { key: "B", active: "border-teal-400 bg-teal-500/20 text-teal-300 shadow-teal-500/20" },
  { key: "C", active: "border-amber-400 bg-amber-500/20 text-amber-300 shadow-amber-500/20" },
  { key: "D", active: "border-orange-400 bg-orange-500/20 text-orange-300 shadow-orange-500/20" },
  { key: "E", active: "border-rose-400 bg-rose-500/20 text-rose-300 shadow-rose-500/20" },
];

const TONE_CLASSES = {
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20",
  rose: "border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20",
  cyan: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20",
  indigo: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20",
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20",
  violet: "border-violet-500/30 bg-violet-500/10 text-violet-300 hover:bg-violet-500/20",
};

const inputClass =
  "glass-input mt-1.5 block w-full rounded-xl px-3.5 py-2.5 text-sm font-mono-num";

export function ApplicationForm({
  form,
  onFormChange,
  onPrediction,
  onError,
  onSubmittingChange,
  currency = "INR",
  modelInfo,
}) {
  const [submitting, setSubmitting] = useState(false);
  const [autoSyncRatio, setAutoSyncRatio] = useState(false);

  const sym = (CURRENCIES[currency] || CURRENCIES.INR).symbol;

  const setField = (name, value) => {
    onFormChange((prev) => {
      const next = { ...prev, [name]: value };
      if (autoSyncRatio && (name === "loan_amnt" || name === "person_income")) {
        const loan = Number(next.loan_amnt || 0);
        const inc = Math.max(1, Number(next.person_income || 1));
        next.loan_percent_income = Number(Math.min(1, Math.max(0, loan / inc)).toFixed(2));
      }
      return next;
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setField(
      name,
      NUMERIC_FIELDS.has(name) ? (value === "" ? "" : Number(value)) : value
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    onSubmittingChange?.(true);
    onError(null);

    try {
      const payload = {
        ...form,
        loan_amnt: Number(form.loan_amnt),
        person_income: Number(form.person_income),
        person_emp_length: Number(form.person_emp_length),
        loan_int_rate: Number(form.loan_int_rate),
        loan_percent_income: Number(form.loan_percent_income),
        cb_person_cred_hist_length: parseInt(form.cb_person_cred_hist_length, 10),
      };
      const response = await api.predictApplication(payload);
      onPrediction(response, payload);
    } catch (err) {
      onError(err.message || "Failed to get prediction");
    } finally {
      setSubmitting(false);
      onSubmittingChange?.(false);
    }
  };

  const ratioVal = Number(form.loan_percent_income || 0);
  const ratioLabel =
    ratioVal <= 0.2 ? "Healthy" : ratioVal <= 0.35 ? "Moderate" : "Elevated";
  const ratioBadge =
    ratioVal <= 0.2
      ? "text-emerald-400"
      : ratioVal <= 0.35
        ? "text-amber-400"
        : "text-rose-400";

  return (
    <div className="glass-card animate-fade-up rounded-2xl p-6">
      <div className="mb-4">
        <h2 className="text-base font-bold text-slate-100">
          Loan Application Details
        </h2>
        <p className="text-xs text-slate-400">
          Quick-load a persona preset or tune parameters manually
        </p>
      </div>

      {/* 6 Smart Persona Presets */}
      <div className="mb-5 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              onFormChange({ ...p.data });
              onError(null);
            }}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition hover:scale-[1.03] active:scale-95 ${
              TONE_CLASSES[p.tone]
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-xs font-medium text-slate-300">
          Loan Amount ({sym}) ·{" "}
          <span className="font-mono-num text-cyan-300">{formatMoney(form.loan_amnt, currency)}</span>
          <input
            type="number"
            name="loan_amnt"
            value={form.loan_amnt}
            onChange={handleChange}
            min={100}
            step={100}
            required
            className={inputClass}
          />
        </label>

        <label className="block text-xs font-medium text-slate-300">
          Annual Income ({sym}) ·{" "}
          <span className="font-mono-num text-cyan-300">{formatMoney(form.person_income, currency)}</span>
          <input
            type="number"
            name="person_income"
            value={form.person_income}
            onChange={handleChange}
            min={1000}
            step={500}
            required
            className={inputClass}
          />
        </label>

        <label className="block text-xs font-medium text-slate-300">
          Years of Employment
          <input
            type="number"
            name="person_emp_length"
            value={form.person_emp_length}
            onChange={handleChange}
            min={0}
            max={50}
            step={1}
            required
            className={inputClass}
          />
        </label>

        <label className="block text-xs font-medium text-slate-300">
          Loan Intent
          <select
            name="loan_intent"
            value={form.loan_intent}
            onChange={handleChange}
            required
            className={`${inputClass} font-sans`}
          >
            <option value="education">Education</option>
            <option value="debt_consolidation">Debt Consolidation</option>
            <option value="home">Home</option>
            <option value="personal">Personal</option>
            <option value="major_purchase">Major Purchase</option>
            <option value="small_business">Small Business</option>
          </select>
        </label>

        {/* Grade Pill Selector */}
        <div className="sm:col-span-2">
          <div className="mb-1.5 text-xs font-medium text-slate-300">
            Loan Grade
          </div>
          <div className="grid grid-cols-5 gap-2">
            {GRADES.map((g) => {
              const selected = form.loan_grade === g.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setField("loan_grade", g.key)}
                  className={`rounded-xl border py-2 text-xs font-bold transition hover:scale-[1.03] active:scale-95 ${
                    selected
                      ? `${g.active} shadow-lg`
                      : "border-slate-700/80 bg-slate-900/60 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                  }`}
                >
                  {g.key}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block text-xs font-medium text-slate-300">
          Interest Rate (%)
          <input
            type="number"
            name="loan_int_rate"
            value={form.loan_int_rate}
            onChange={handleChange}
            min={0}
            max={100}
            step={0.1}
            required
            className={inputClass}
          />
        </label>

        <label className="block text-xs font-medium text-slate-300">
          Previous Default on File
          <select
            name="cb_person_default_on_file"
            value={form.cb_person_default_on_file}
            onChange={handleChange}
            required
            className={`${inputClass} font-sans`}
          >
            <option value="No">No</option>
            <option value="Yes">Yes</option>
          </select>
        </label>

        {/* Interactive Loan-to-Income Slider with Auto-Sync Toggle */}
        <div className="sm:col-span-2">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-300">
                Loan-to-Income Ratio
              </span>
              <button
                type="button"
                onClick={() => setAutoSyncRatio((v) => !v)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  autoSyncRatio
                    ? "bg-cyan-500/20 text-cyan-300"
                    : "bg-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {autoSyncRatio ? "Auto-Synced" : "Auto-Sync"}
              </button>
            </div>
            <span className={`font-mono-num font-semibold ${ratioBadge}`}>
              {(ratioVal * 100).toFixed(0)}% · {ratioLabel}
            </span>
          </div>
          <input
            type="range"
            name="loan_percent_income"
            min={0}
            max={0.8}
            step={0.01}
            value={ratioVal}
            onChange={handleChange}
            className="risk-slider mt-1 w-full"
          />
        </div>

        <label className="block text-xs font-medium text-slate-300 sm:col-span-2">
          Credit History Length (months)
          <input
            type="number"
            name="cb_person_cred_hist_length"
            value={form.cb_person_cred_hist_length}
            onChange={handleChange}
            min={0}
            max={600}
            step={1}
            required
            className={inputClass}
          />
        </label>

        <div className="pt-2 sm:col-span-2">
          <button
            type="submit"
            disabled={submitting}
            className="btn-shimmer flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:scale-[1.01] hover:shadow-indigo-500/45 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {submitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Assessing Risk...
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                </svg>
                Predict Loan Default Risk
              </>
            )}
          </button>
        </div>
      </form>

      {modelInfo && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-3.5 py-2.5 text-[11px] text-slate-400">
          <span>
            Engine: <strong className="text-slate-200">{modelInfo.model_name}</strong>
          </span>
          <span className="font-mono-num">
            Cutoff: <strong className="text-slate-200">{Number(modelInfo.optimal_threshold).toFixed(2)}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
