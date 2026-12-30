"""
Phase 4: Pydantic v2 Schemas for Credit-Risk API
"""

from typing import List, Literal
from pydantic import BaseModel, Field


class LoanContribution(BaseModel):
    """Individual SHAP contribution record."""
    feature: str
    raw_value: float = Field(description="Original applicant value for this feature")
    shap_value: float = Field(description="SHAP value impact on default risk")
    direction: Literal["increases_risk", "reduces_risk", "no_effect"] = Field(
        description="Direction of SHAP impact"
    )


class LoanApplicationRequest(BaseModel):
    """Request body for loan default prediction."""
    loan_amnt: float = Field(..., gt=0, description="Loan amount in dollars")
    person_income: float = Field(..., gt=0, description="Applicant's annual income in dollars")
    person_emp_length: float = Field(..., ge=0, le=50, description="Years of employment")
    loan_intent: Literal[
        "education",
        "debt_consolidation",
        "home",
        "personal",
        "major_purchase",
        "small_business",
    ] = Field(..., description="Purpose of the loan")
    loan_grade: Literal["A", "B", "C", "D", "E"] = Field(
        ..., description="Loan grade rating (A = best, E = worst)"
    )
    loan_int_rate: float = Field(..., ge=0, le=100, description="Interest rate percentage")
    loan_percent_income: float = Field(
        ..., ge=0, le=1, description="Loan amount as fraction of income (0 to 1)"
    )
    cb_person_default_on_file: Literal["Yes", "No"] = Field(
        ..., description="Has borrower defaulted before?"
    )
    cb_person_cred_hist_length: int = Field(
        ..., ge=0, description="Credit history length in months"
    )


class PredictionResponse(BaseModel):
    """Response body containing decision, risk score, and SHAP explanations."""
    decision: Literal["APPROVED", "REJECTED"]
    risk_score: float
    threshold: float
    base_value: float
    top_reasons: List[str]
    contributions: List[LoanContribution]


class BatchPredictionRequest(BaseModel):
    """Batch request containing up to 100 loan applications."""
    applications: List[LoanApplicationRequest] = Field(..., min_length=1, max_length=100)


class BatchResultItem(BaseModel):
    index: int
    decision: Literal["APPROVED", "REJECTED"]
    risk_score: float
    threshold: float
    loan_amnt: float
    loan_grade: str
    top_reason: str


class BatchSummary(BaseModel):
    total: int
    approved: int
    rejected: int
    avg_risk_score: float


class BatchPredictionResponse(BaseModel):
    results: List[BatchResultItem]
    summary: BatchSummary
