import React, { useState } from "react";
import { formatMoney } from "../services/api";

export function HistoryCompareDrawer({
  history = [],
  currency = "USD",
  onLoadEntry,
  onClearHistory,
}) {
  const [compareIds, setCompareIds] = useState([]);

  if (history.length === 0) return null;

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const selected = compareIds
    .map((id) => history.find((h) => h.id === id))
    .filter(Boolean);

  return (
    <div className="glass-card animate-fade-up rounded-2xl p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-100">
            Assessment History & Compare ({history.length})
          </h3>
          <p className="text-[11px] text-slate-400">
            Click any run to reload, or select 2 runs to compare side-by-side
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCompareIds([]);
            onClearHistory();
          }}
          className="rounded-lg border border-slate-700/70 bg-slate-900/60 px-2.5 py-1 text-[11px] text-slate-400 transition hover:text-rose-300"
        >
          Clear All
        </button>
      </div>

      {/* History Chips */}
      <div className="flex gap-2.5 overflow-x-auto pb-2">
        {history.map((item) => {
          const isApproved = item.prediction.decision === "APPROVED";
          const isPinned = compareIds.includes(item.id);
          return (
            <div
              key={item.id}
              className={`min-w-[185px] flex-shrink-0 rounded-xl border p-3 transition ${
                isPinned
                  ? "border-indigo-400/70 bg-indigo-500/15"
                  : "border-slate-700/60 bg-slate-900/55 hover:border-slate-500/70"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isApproved
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {item.prediction.decision}
                </span>
                <span className="font-mono-num text-xs font-bold text-slate-200">
                  {(item.prediction.risk_score * 100).toFixed(1)}%
                </span>
              </div>
              <div className="mt-2 text-xs font-medium text-slate-200">
                {formatMoney(item.form.loan_amnt, currency)} · Grade {item.form.loan_grade}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {item.timestamp}
              </div>
              <div className="mt-2.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onLoadEntry(item)}
                  className="flex-1 rounded-lg bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  Load
                </button>
                <button
                  type="button"
                  onClick={() => toggleCompare(item.id)}
                  className={`flex-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                    isPinned
                      ? "bg-indigo-500 text-white"
                      : "bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25"
                  }`}
                >
                  {isPinned ? "Pinned" : "Compare"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Side-by-Side Comparison View */}
      {selected.length === 2 && (
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-700/60 pt-4 sm:grid-cols-2">
          {selected.map((s, idx) => {
            const approved = s.prediction.decision === "APPROVED";
            return (
              <div
                key={s.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  approved
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-rose-500/30 bg-rose-500/5"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-300">
                    Scenario {idx === 0 ? "A" : "B"}
                  </span>
                  <span
                    className={`font-bold ${
                      approved ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {s.prediction.decision} ({(s.prediction.risk_score * 100).toFixed(1)}%)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-300">
                  <span>Loan: {formatMoney(s.form.loan_amnt, currency)}</span>
                  <span>Income: {formatMoney(s.form.person_income, currency)}</span>
                  <span>Grade: {s.form.loan_grade}</span>
                  <span>APR: {s.form.loan_int_rate}%</span>
                  <span>LTI: {(Number(s.form.loan_percent_income) * 100).toFixed(0)}%</span>
                  <span>Default: {s.form.cb_person_default_on_file}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
