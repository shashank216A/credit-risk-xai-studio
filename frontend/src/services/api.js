/*
Phase 5: React Frontend - API Service & Helpers
Handles communication with the FastAPI backend at http://localhost:8000,
plus persona presets, currency formatting, EMI math, and shareable URLs.
*/

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const CURRENCIES = {
  INR: { code: "INR", symbol: "₹", rate: 84, label: "INR (₹)" },
  USD: { code: "USD", symbol: "$", rate: 1, label: "USD ($)" },
  EUR: { code: "EUR", symbol: "€", rate: 0.92, label: "EUR (€)" },
};

export function formatMoney(amountUsd, currency = "INR") {
  const c = CURRENCIES[currency] || CURRENCIES.INR;
  const converted = Number(amountUsd || 0) * c.rate;
  return `${c.symbol}${Math.round(converted).toLocaleString(c.code === "INR" ? "en-IN" : undefined)}`;
}

export function calculateEmi(principal, annualRatePct, tenureMonths = 36) {
  const P = Math.max(0, Number(principal || 0));
  const r = Math.max(0, Number(annualRatePct || 0)) / 100 / 12;
  const n = Math.max(1, Number(tenureMonths || 36));
  if (P === 0) return { emi: 0, totalPayable: 0, totalInterest: 0 };
  if (r === 0) return { emi: P / n, totalPayable: P, totalInterest: 0 };
  const pow = Math.pow(1 + r, n);
  const emi = (P * r * pow) / (pow - 1);
  const totalPayable = emi * n;
  return { emi, totalPayable, totalInterest: Math.max(0, totalPayable - P) };
}

export function encodeScenarioToUrl(form) {
  const params = new URLSearchParams();
  Object.entries(form).forEach(([k, v]) => params.set(k, String(v)));
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

export function decodeScenarioFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has("loan_amnt")) return null;
  const num = (k, fallback) => {
    const val = Number(params.get(k));
    return Number.isFinite(val) ? val : fallback;
  };
  return {
    loan_amnt: num("loan_amnt", 5000),
    person_income: num("person_income", 80000),
    person_emp_length: num("person_emp_length", 10),
    loan_intent: params.get("loan_intent") || "education",
    loan_grade: params.get("loan_grade") || "A",
    loan_int_rate: num("loan_int_rate", 6),
    loan_percent_income: num("loan_percent_income", 0.05),
    cb_person_default_on_file: params.get("cb_person_default_on_file") || "No",
    cb_person_cred_hist_length: Math.round(num("cb_person_cred_hist_length", 25)),
  };
}

export const PRESETS = [
  {
    id: "low_risk",
    label: "Low Risk",
    tone: "emerald",
    data: {
      loan_amnt: 5000,
      person_income: 80000,
      person_emp_length: 10,
      loan_intent: "education",
      loan_grade: "A",
      loan_int_rate: 6,
      loan_percent_income: 0.05,
      cb_person_default_on_file: "No",
      cb_person_cred_hist_length: 25,
    },
  },
  {
    id: "high_risk",
    label: "High Risk",
    tone: "rose",
    data: {
      loan_amnt: 50000,
      person_income: 20000,
      person_emp_length: 1,
      loan_intent: "debt_consolidation",
      loan_grade: "E",
      loan_int_rate: 22,
      loan_percent_income: 0.45,
      cb_person_default_on_file: "Yes",
      cb_person_cred_hist_length: 3,
    },
  },
  {
    id: "graduate",
    label: "Recent Grad",
    tone: "cyan",
    data: {
      loan_amnt: 12000,
      person_income: 46000,
      person_emp_length: 2,
      loan_intent: "education",
      loan_grade: "B",
      loan_int_rate: 10.5,
      loan_percent_income: 0.26,
      cb_person_default_on_file: "No",
      cb_person_cred_hist_length: 14,
    },
  },
  {
    id: "homebuyer",
    label: "Homebuyer",
    tone: "indigo",
    data: {
      loan_amnt: 35000,
      person_income: 125000,
      person_emp_length: 8,
      loan_intent: "home",
      loan_grade: "A",
      loan_int_rate: 7.4,
      loan_percent_income: 0.28,
      cb_person_default_on_file: "No",
      cb_person_cred_hist_length: 48,
    },
  },
  {
    id: "small_biz",
    label: "Small Biz",
    tone: "amber",
    data: {
      loan_amnt: 28000,
      person_income: 72000,
      person_emp_length: 5,
      loan_intent: "small_business",
      loan_grade: "C",
      loan_int_rate: 14.2,
      loan_percent_income: 0.39,
      cb_person_default_on_file: "No",
      cb_person_cred_hist_length: 20,
    },
  },
  {
    id: "debt_cons",
    label: "Debt Consol.",
    tone: "violet",
    data: {
      loan_amnt: 19000,
      person_income: 54000,
      person_emp_length: 4,
      loan_intent: "debt_consolidation",
      loan_grade: "D",
      loan_int_rate: 17.8,
      loan_percent_income: 0.35,
      cb_person_default_on_file: "Yes",
      cb_person_cred_hist_length: 11,
    },
  },
];

export const api = {
  async checkHealth() {
    const response = await fetch(`${API_BASE_URL}/health`);
    if (!response.ok) {
      throw new Error("Backend not available");
    }
    return response.json();
  },

  async getModelInfo() {
    const response = await fetch(`${API_BASE_URL}/model-info`);
    if (!response.ok) {
      throw new Error("Failed to fetch model info");
    }
    return response.json();
  },

  async predictApplication(application) {
    const start = performance.now();
    const response = await fetch(`${API_BASE_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(application),
    });
    const latencyMs = Math.round(performance.now() - start);

    if (!response.ok) {
      let detail = `API error: ${response.status}`;
      try {
        const errorData = await response.json();
        detail = errorData.detail || detail;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(detail);
    }

    const data = await response.json();
    return { ...data, latencyMs };
  },

  async getEvaluationCurves() {
    const response = await fetch(`${API_BASE_URL}/evaluation-curves`);
    if (!response.ok) {
      throw new Error("Failed to load evaluation curves");
    }
    return response.json();
  },

  async predictBatch(applications) {
    const response = await fetch(`${API_BASE_URL}/predict-batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applications }),
    });
    if (!response.ok) {
      let detail = `Batch API error: ${response.status}`;
      try {
        const errorData = await response.json();
        detail = errorData.detail || detail;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(detail);
    }
    return response.json();
  },

  loadHighRiskExample() {
    return { ...PRESETS[1].data };
  },

  loadLowRiskExample() {
    return { ...PRESETS[0].data };
  },
};
