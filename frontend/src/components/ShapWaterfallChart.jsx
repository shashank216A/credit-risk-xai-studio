import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from "recharts";

function formatFeatureLabel(name) {
  return String(name)
    .replace(/^cb_person_/, "")
    .replace(/^person_/, "")
    .replace(/^loan_/, "")
    .replace(/_/g, " ");
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const isRisk = item.shap_value > 0;
  return (
    <div className="rounded-xl border border-slate-700/80 bg-slate-900/95 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-md">
      <div className="font-semibold text-slate-100">{item.feature}</div>
      <div className="mt-1 text-slate-400">
        Raw value: <span className="font-mono-num text-slate-200">{String(item.raw_value)}</span>
      </div>
      <div
        className={`mt-0.5 font-mono-num font-semibold ${
          isRisk ? "text-rose-400" : "text-emerald-400"
        }`}
      >
        SHAP impact: {item.shap_value > 0 ? "+" : ""}
        {Number(item.shap_value).toFixed(4)}
      </div>
    </div>
  );
}

export function ShapWaterfallChart({
  contributions = [],
  baseValue = 0,
  onExportJson,
}) {
  const [viewMode, setViewMode] = useState("chart");

  const { topFeatures, posSum, negSum, maxAbs, waterfallSteps } = useMemo(() => {
    const sorted = [...contributions]
      .sort((a, b) => Math.abs(b.shap_value) - Math.abs(a.shap_value))
      .slice(0, 8)
      .map((item) => ({
        ...item,
        label: formatFeatureLabel(item.feature),
      }));

    const pos = sorted.reduce(
      (acc, i) => acc + (i.shap_value > 0 ? i.shap_value : 0),
      0
    );
    const neg = sorted.reduce(
      (acc, i) => acc + (i.shap_value < 0 ? i.shap_value : 0),
      0
    );
    const max = sorted.reduce(
      (acc, i) => Math.max(acc, Math.abs(i.shap_value)),
      0.0001
    );

    let running = Number(baseValue || 0);
    const steps = sorted.map((item) => {
      const start = running;
      const end = running + Number(item.shap_value || 0);
      running = end;
      return { ...item, start, end };
    });

    return {
      topFeatures: sorted,
      posSum: pos,
      negSum: neg,
      maxAbs: max,
      waterfallSteps: steps,
    };
  }, [contributions, baseValue]);

  if (topFeatures.length === 0) return null;

  return (
    <div className="glass-card animate-fade-up rounded-2xl p-6 [animation-delay:120ms]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-100">
            SHAP Feature Contributions
          </h2>
          <p className="text-xs text-slate-400">
            Top {topFeatures.length} features driving this prediction
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-700/70 bg-slate-900/70 p-0.5 text-xs">
            {[
              { id: "chart", label: "Chart" },
              { id: "breakdown", label: "Breakdown" },
              { id: "waterfall", label: "Waterfall" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                  viewMode === tab.id
                    ? "bg-indigo-500 text-white shadow-sm shadow-indigo-500/40"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {onExportJson && (
            <button
              type="button"
              onClick={onExportJson}
              className="rounded-xl border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-indigo-400/50 hover:text-white"
              title="Export prediction JSON"
            >
              JSON
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl border border-slate-700/70 bg-slate-900/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-indigo-400/50 hover:text-white"
            title="Print / Save PDF report"
          >
            Print
          </button>
        </div>
      </div>

      {/* Summary Impact Pills */}
      <div className="mb-5 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-300/80">
            Risk Push
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-bold text-rose-400">
            +{posSum.toFixed(3)}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
            Safety Pull
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-bold text-emerald-400">
            {negSum.toFixed(3)}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/10 px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-300/80">
            Net Shift
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-bold text-indigo-300">
            {posSum + negSum > 0 ? "+" : ""}
            {(posSum + negSum).toFixed(3)}
          </div>
        </div>
      </div>

      {viewMode === "chart" && (
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topFeatures}
              layout="vertical"
              margin={{ top: 6, right: 24, left: 16, bottom: 6 }}
            >
              <defs>
                <linearGradient id="riskBarGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#e11d48" />
                  <stop offset="100%" stopColor="#fb7185" />
                </linearGradient>
                <linearGradient id="safeBarGrad" x1="1" y1="0" x2="0" y2="0">
                  <stop offset="0%" stopColor="#059669" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(148, 163, 184, 0.12)" />
              <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={{ stroke: "rgba(148, 163, 184, 0.2)" }} tickLine={false} />
              <YAxis type="category" dataKey="label" width={132} tick={{ fontSize: 11, fill: "#cbd5e1" }} axisLine={false} tickLine={false} />
              <ReferenceLine x={0} stroke="rgba(226, 232, 240, 0.35)" strokeWidth={1.5} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(148, 163, 184, 0.06)" }} />
              <Bar dataKey="shap_value" radius={[6, 6, 6, 6]} isAnimationActive={true} animationDuration={750}>
                {topFeatures.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={
                      entry.shap_value > 0
                        ? "url(#riskBarGrad)"
                        : entry.shap_value < 0
                          ? "url(#safeBarGrad)"
                          : "#64748b"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {viewMode === "breakdown" && (
        <div className="space-y-3">
          {topFeatures.map((item, idx) => {
            const isRisk = item.shap_value > 0;
            const widthPct = Math.max(4, (Math.abs(item.shap_value) / maxAbs) * 100);
            return (
              <div
                key={item.feature}
                className="animate-fade-up rounded-xl border border-slate-700/50 bg-slate-900/50 p-3"
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold capitalize text-slate-200">
                      {item.label}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] text-slate-400">
                      {String(item.raw_value)}
                    </span>
                  </div>
                  <span className={`font-mono-num font-bold ${isRisk ? "text-rose-400" : "text-emerald-400"}`}>
                    {isRisk ? "+" : ""}
                    {Number(item.shap_value).toFixed(4)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      isRisk
                        ? "bg-gradient-to-r from-rose-600 to-rose-400"
                        : "bg-gradient-to-r from-emerald-600 to-emerald-400"
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === "waterfall" && (
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-slate-700/60 bg-slate-900/70 px-3.5 py-2">
            <span className="font-semibold text-slate-300">Base Expected Value</span>
            <span className="font-mono-num font-bold text-indigo-300">
              {Number(baseValue || 0).toFixed(4)}
            </span>
          </div>
          {waterfallSteps.map((s) => {
            const isRisk = s.shap_value > 0;
            return (
              <div
                key={s.feature}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/40 bg-slate-900/45 px-3.5 py-2"
              >
                <span className="font-medium capitalize text-slate-200">
                  {s.label}
                </span>
                <div className="flex items-center gap-2 font-mono-num text-[11px]">
                  <span className="text-slate-500">{s.start.toFixed(3)}</span>
                  <span className={isRisk ? "font-bold text-rose-400" : "font-bold text-emerald-400"}>
                    {isRisk ? "+" : ""}
                    {Number(s.shap_value).toFixed(3)}
                  </span>
                  <span className="text-slate-500">→</span>
                  <span className="font-semibold text-slate-100">{s.end.toFixed(3)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
