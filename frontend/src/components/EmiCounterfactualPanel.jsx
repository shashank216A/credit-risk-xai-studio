import React, { useMemo, useState } from "react";
import { calculateEmi, formatMoney } from "../services/api";

const TENURES = [12, 24, 36, 48, 60];

export function EmiCounterfactualPanel({
  form,
  prediction,
  currency = "USD",
  onApplyQuickFix,
}) {
  const [tenure, setTenure] = useState(36);

  const emiStats = useMemo(
    () => calculateEmi(form.loan_amnt, form.loan_int_rate, tenure),
    [form.loan_amnt, form.loan_int_rate, tenure]
  );

  const monthlyIncome = Math.max(1, Number(form.person_income || 1) / 12);
  const emiToIncomePct = (emiStats.emi / monthlyIncome) * 100;

  // Out-of-distribution & risky-field alerts
  const alerts = useMemo(() => {
    const list = [];
    if (Number(form.loan_int_rate) > 18) {
      list.push(`High APR (${form.loan_int_rate}%) significantly raises default probability.`);
    }
    if (Number(form.loan_percent_income) > 0.4) {
      list.push(
        `Loan-to-income ratio (${(Number(form.loan_percent_income) * 100).toFixed(0)}%) exceeds the 40% safe threshold.`
      );
    }
    if (form.cb_person_default_on_file === "Yes") {
      list.push("Prior default flag on file heavily penalizes credit risk.");
    }
    if (Number(form.person_emp_length) < 2) {
      list.push("Short employment history (< 2 yrs) lowers stability score.");
    }
    if (Number(form.loan_amnt) > Number(form.person_income)) {
      list.push("Loan amount exceeds annual income (out-of-distribution alert).");
    }
    return list;
  }, [form]);

  // Actionable What-If Counterfactuals when REJECTED
  const counterfactuals = useMemo(() => {
    if (!prediction || prediction.decision !== "REJECTED") return [];
    const tips = [];
    if (Number(form.loan_percent_income) > 0.25) {
      const targetRatio = 0.2;
      const suggestedLoan = Math.max(
        1000,
        Math.round(Number(form.person_income) * targetRatio)
      );
      tips.push({
        label: `Reduce loan to ${formatMoney(suggestedLoan, currency)} (20% LTI)`,
        patch: { loan_amnt: suggestedLoan, loan_percent_income: targetRatio },
      });
    }
    if (["D", "E", "C"].includes(form.loan_grade)) {
      tips.push({
        label: "Improve loan grade to B & APR to 9.5%",
        patch: { loan_grade: "B", loan_int_rate: 9.5 },
      });
    }
    if (form.cb_person_default_on_file === "Yes") {
      tips.push({
        label: "Clear prior default flag on file",
        patch: { cb_person_default_on_file: "No" },
      });
    }
    if (Number(form.cb_person_cred_hist_length) < 18) {
      tips.push({
        label: "Extend credit history to 24 months",
        patch: { cb_person_cred_hist_length: 24 },
      });
    }
    return tips.slice(0, 3);
  }, [prediction, form, currency]);

  return (
    <div className="space-y-4">
      {/* EMI Calculator Card */}
      <div className="glass-card animate-fade-up rounded-2xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              EMI & Repayment Estimator
            </h3>
            <p className="text-[11px] text-slate-400">
              Live monthly installment at {Number(form.loan_int_rate).toFixed(1)}% APR
            </p>
          </div>
          <div className="flex gap-1 rounded-xl border border-slate-700/60 bg-slate-900/60 p-0.5 text-[11px]">
            {TENURES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTenure(m)}
                className={`rounded-lg px-2 py-1 font-mono-num font-medium transition ${
                  tenure === m
                    ? "bg-indigo-500 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Monthly EMI
            </div>
            <div className="font-mono-num mt-0.5 text-sm font-bold text-cyan-300">
              {formatMoney(emiStats.emi, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Total Interest
            </div>
            <div className="font-mono-num mt-0.5 text-sm font-bold text-amber-300">
              {formatMoney(emiStats.totalInterest, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              EMI / Income
            </div>
            <div
              className={`font-mono-num mt-0.5 text-sm font-bold ${
                emiToIncomePct <= 25
                  ? "text-emerald-400"
                  : emiToIncomePct <= 40
                    ? "text-amber-400"
                    : "text-rose-400"
              }`}
            >
              {emiToIncomePct.toFixed(1)}%
            </div>
          </div>
        </div>
      </div>

      {/* Inline Risk Alerts & Counterfactuals */}
      {(alerts.length > 0 || counterfactuals.length > 0) && (
        <div className="glass-card animate-fade-up rounded-2xl p-5">
          {alerts.length > 0 && (
            <div className="mb-3">
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-amber-300">
                Risk & Bounds Alerts ({alerts.length})
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {alerts.map((msg, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-1.5"
                  >
                    <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-amber-400" />
                    <span>{msg}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {counterfactuals.length > 0 && (
            <div>
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-indigo-300">
                What-If: Quick Fixes to Lower Risk
              </h4>
              <div className="flex flex-wrap gap-2">
                {counterfactuals.map((tip, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onApplyQuickFix(tip.patch)}
                    className="rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:scale-[1.02] hover:bg-indigo-500/25 active:scale-95"
                  >
                    + {tip.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
