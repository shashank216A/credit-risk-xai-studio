import React, { useEffect, useState } from "react";

function useAnimatedNumber(target, duration = 900) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (target == null || Number.isNaN(target)) {
      setValue(0);
      return;
    }
    let startTime = null;
    let rafId = null;
    const to = Number(target);

    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(to * eased);
      if (progress < 1) rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => rafId && cancelAnimationFrame(rafId);
  }, [target, duration]);

  return value;
}

function RiskGauge({ riskPercentage, thresholdPct, isApproved }) {
  const animatedRisk = useAnimatedNumber(riskPercentage, 1000);
  const radius = 84;
  const cx = 110;
  const cy = 104;
  const circumference = Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, animatedRisk));
  const dashOffset = circumference * (1 - clamped / 100);

  const safeThresh = Math.max(0, Math.min(100, thresholdPct || 50));
  const tickAngle = Math.PI * (1 - safeThresh / 100);
  const x1 = cx + (radius - 14) * Math.cos(tickAngle);
  const y1 = cy - (radius - 14) * Math.sin(tickAngle);
  const x2 = cx + (radius + 12) * Math.cos(tickAngle);
  const y2 = cy - (radius + 12) * Math.sin(tickAngle);

  const glowColor = isApproved
    ? "rgba(16, 185, 129, 0.55)"
    : "rgba(244, 63, 94, 0.55)";

  return (
    <div className="relative flex flex-col items-center">
      <svg width="220" height="132" viewBox="0 0 220 132" className="overflow-visible">
        <defs>
          <linearGradient id="riskArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#f43f5e" />
          </linearGradient>
        </defs>
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="url(#riskArcGrad)"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ filter: `drop-shadow(0 0 8px ${glowColor})` }}
        />
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="#e2e8f0"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <text x={cx - radius} y={cy + 20} textAnchor="middle" fill="#64748b" fontSize="10">0%</text>
        <text x={cx + radius} y={cy + 20} textAnchor="middle" fill="#64748b" fontSize="10">100%</text>
        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          fill={isApproved ? "#34d399" : "#fb7185"}
          fontSize="32"
          fontWeight="800"
          style={{ fontFamily: "JetBrains Mono, monospace" }}
        >
          {animatedRisk.toFixed(1)}%
        </text>
        <text x={cx} y={cy + 2} textAnchor="middle" fill="#94a3b8" fontSize="11" fontWeight="500">
          Default Probability
        </text>
      </svg>
      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
        <span className="inline-block h-2.5 w-0.5 rounded-full bg-slate-200" />
        <span>Cutoff threshold: {safeThresh.toFixed(1)}%</span>
      </div>
    </div>
  );
}

export function DecisionBanner({
  decision,
  riskPercentage,
  threshold,
  topReasons = [],
  latencyMs,
  loading = false,
}) {
  const [customThresh, setCustomThresh] = useState(null);

  useEffect(() => {
    setCustomThresh(null);
  }, [threshold, riskPercentage]);

  if (loading) {
    return (
      <div className="glass-card animate-fade-up flex flex-col items-center justify-center rounded-2xl p-10 text-center">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span className="animate-radar absolute inset-0 rounded-full border-2 border-indigo-400/70" />
          <span className="animate-radar absolute inset-0 rounded-full border-2 border-cyan-400/50 [animation-delay:0.8s]" />
          <div className="h-5 w-5 animate-pulse rounded-full bg-indigo-400 shadow-lg shadow-indigo-500/50" />
        </div>
        <p className="mt-4 text-sm font-semibold text-indigo-200">
          Analyzing credit profile & computing SHAP values...
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Evaluating default probability against the calibrated threshold
        </p>
      </div>
    );
  }

  if (!decision) {
    return (
      <div className="glass-card animate-fade-up relative overflow-hidden rounded-2xl p-10 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-400/20 bg-indigo-500/10">
          <div className="relative flex h-10 w-10 items-center justify-center">
            <span className="animate-radar absolute inset-0 rounded-full border border-indigo-400/40" />
            <svg className="h-6 w-6 text-indigo-300" fill="none" viewBox="0 0 24 24" strokeWidth="1.8" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
            </svg>
          </div>
        </div>
        <h3 className="text-base font-semibold text-slate-100">
          Ready for Risk Assessment
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
          Pick one of the 6 persona presets or enter applicant details on the left,
          then submit to reveal the animated risk gauge, underwriting memo, and SHAP explanations.
        </p>
      </div>
    );
  }

  const baseThreshPct = Number(threshold) * 100;
  const activeThreshPct = customThresh != null ? customThresh : baseThreshPct;
  const liveDecision = Number(riskPercentage) <= activeThreshPct ? "APPROVED" : "REJECTED";
  const isApproved = liveDecision === "APPROVED";
  const isSimulated = customThresh != null;

  return (
    <div
      key={`${decision}-${riskPercentage}`}
      className={`glass-card animate-fade-up relative overflow-hidden rounded-2xl p-6 transition-all ${
        isApproved
          ? "border-emerald-500/35 shadow-[0_0_50px_-18px_rgba(16,185,129,0.45)]"
          : "border-rose-500/35 shadow-[0_0_50px_-18px_rgba(244,63,94,0.45)]"
      }`}
    >
      <div
        className={`pointer-events-none absolute -top-20 right-10 h-44 w-44 rounded-full blur-3xl ${
          isApproved ? "bg-emerald-500/20" : "bg-rose-500/20"
        }`}
      />

      <div className="relative flex flex-col items-center justify-between gap-6 sm:flex-row">
        <div className="flex flex-col items-center text-center sm:items-start sm:text-left">
          <div className="animate-pop-in flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold tracking-widest ${
                isApproved
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                  : "border-rose-400/40 bg-rose-500/15 text-rose-300"
              }`}
            >
              {liveDecision}
            </span>
            {latencyMs != null && (
              <span className="font-mono-num rounded-full border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 text-[10px] font-medium text-cyan-300">
                {latencyMs} ms
              </span>
            )}
            {isSimulated && (
              <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[10px] font-semibold text-amber-300">
                Simulated Cutoff
              </span>
            )}
          </div>

          <h2 className="mt-3 text-lg font-bold text-slate-100">
            {isApproved ? "Low Default Risk Profile" : "Elevated Default Risk Detected"}
          </h2>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-300/90">
            {isApproved
              ? `Underwriting memo: Applicant's ${Number(riskPercentage).toFixed(1)}% estimated default risk is ${(activeThreshPct - Number(riskPercentage)).toFixed(1)} pts below the ${activeThreshPct.toFixed(1)}% cutoff.`
              : `Underwriting memo: Applicant's ${Number(riskPercentage).toFixed(1)}% estimated default risk exceeds the ${activeThreshPct.toFixed(1)}% cutoff by ${(Number(riskPercentage) - activeThreshPct).toFixed(1)} pts.`}
          </p>
        </div>

        <RiskGauge
          riskPercentage={riskPercentage}
          thresholdPct={activeThreshPct}
          isApproved={isApproved}
        />
      </div>

      {/* Interactive Threshold Sensitivity Slider */}
      <div className="relative mt-5 rounded-xl border border-slate-700/50 bg-slate-900/50 px-4 py-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="font-semibold text-slate-300">
            Threshold Sensitivity Simulator
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono-num font-bold text-indigo-300">
              {activeThreshPct.toFixed(1)}%
            </span>
            {isSimulated && (
              <button
                type="button"
                onClick={() => setCustomThresh(null)}
                className="text-[10px] text-slate-400 underline hover:text-white"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <input
          type="range"
          min={5}
          max={95}
          step={0.5}
          value={activeThreshPct}
          onChange={(e) => setCustomThresh(Number(e.target.value))}
          className="risk-slider w-full"
        />
      </div>

      {topReasons.length > 0 && (
        <div className="relative mt-5 border-t border-slate-700/60 pt-4">
          <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            Top Decision Factors
          </h3>
          <ul className="space-y-2 text-sm text-slate-200">
            {topReasons.map((reason, index) => (
              <li
                key={index}
                className="animate-fade-up flex items-start gap-2.5 rounded-xl border border-slate-700/50 bg-slate-800/45 px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm"
                style={{ animationDelay: `${180 + index * 80}ms` }}
              >
                <span
                  className={`mt-1.5 flex h-2 w-2 flex-shrink-0 rounded-full ${
                    isApproved ? "bg-emerald-400" : "bg-rose-400"
                  }`}
                />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
