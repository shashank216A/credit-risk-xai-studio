import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
} from "recharts";

const GRADE_SCORES = { A: 98, B: 80, C: 60, D: 38, E: 18 };

function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, val));
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-700/80 bg-slate-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur-md">
      <div className="font-semibold text-slate-100">{item.metric}</div>
      <div className="mt-1 font-mono-num text-indigo-300">
        Score: {Math.round(item.score)} / 100
      </div>
      <div className="mt-0.5 text-slate-400">{item.detail}</div>
    </div>
  );
}

export function ApplicantProfileChart({ formData }) {
  const radarData = useMemo(() => {
    const income = Number(formData?.person_income || 0);
    const emp = Number(formData?.person_emp_length || 0);
    const rate = Number(formData?.loan_int_rate || 0);
    const ratio = Number(formData?.loan_percent_income || 0);
    const credHist = Number(formData?.cb_person_cred_hist_length || 0);
    const grade = formData?.loan_grade || "C";
    const defaultFlag = formData?.cb_person_default_on_file === "Yes";

    return [
      {
        metric: "Income",
        score: clamp((income / 100000) * 100, 8, 100),
        detail: `₹${Math.round(income * 84).toLocaleString("en-IN")} / yr`,
      },
      {
        metric: "Credit Hist.",
        score: clamp((credHist / 30) * 100, 8, 100),
        detail: `${credHist} mos`,
      },
      {
        metric: "Low Debt",
        score: clamp((1 - ratio / 0.6) * 100, 5, 100),
        detail: `${(ratio * 100).toFixed(0)}% of income`,
      },
      {
        metric: "Rate Health",
        score: clamp((1 - (rate - 4) / 22) * 100, 5, 100),
        detail: `${rate.toFixed(1)}% APR`,
      },
      {
        metric: "Stability",
        score: clamp((emp / 15) * 100, 10, 100),
        detail: `${emp} yrs employed`,
      },
      {
        metric: "Grade",
        score: defaultFlag
          ? Math.max(8, (GRADE_SCORES[grade] || 50) - 25)
          : GRADE_SCORES[grade] || 50,
        detail: `Grade ${grade}${defaultFlag ? " (prior default)" : ""}`,
      },
    ];
  }, [formData]);

  const avgScore = useMemo(() => {
    const sum = radarData.reduce((acc, item) => acc + item.score, 0);
    return Math.round(sum / radarData.length);
  }, [radarData]);

  const healthColor =
    avgScore >= 70
      ? "text-emerald-400"
      : avgScore >= 45
        ? "text-amber-400"
        : "text-rose-400";

  const strokeColor =
    avgScore >= 70 ? "#10b981" : avgScore >= 45 ? "#f59e0b" : "#f43f5e";

  return (
    <div className="glass-card animate-fade-up rounded-2xl p-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Live Credit Health Snapshot
          </h3>
          <p className="text-xs text-slate-400">
            Updates dynamically as you adjust applicant details
          </p>
        </div>
        <div className="text-right">
          <div className={`font-mono-num text-xl font-bold ${healthColor}`}>
            {avgScore}
            <span className="text-xs font-normal text-slate-500">/100</span>
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500">
            Profile Index
          </div>
        </div>
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
            <PolarGrid stroke="rgba(148, 163, 184, 0.18)" />
            <PolarAngleAxis
              dataKey="metric"
              tick={{ fill: "#94a3b8", fontSize: 11 }}
            />
            <PolarRadiusAxis
              angle={30}
              domain={[0, 100]}
              tick={false}
              axisLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <Radar
              name="Applicant"
              dataKey="score"
              stroke={strokeColor}
              strokeWidth={2.5}
              fill={strokeColor}
              fillOpacity={0.22}
              isAnimationActive={true}
              animationDuration={500}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
