from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator


class SubmitLabelRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    verdict_id: str = Field(min_length=1, max_length=128)
    reviewer_verdict: Literal["agree", "disagree", "partially_correct"]
    correction_note: str = Field(default="", max_length=1000)

    @model_validator(mode="after")
    def check_note(self):
        if self.reviewer_verdict != "agree" and not self.correction_note:
            raise ValueError("Explain the correction for future audits.")
        return self


class SubmitLabelResponse(SubmitLabelRequest):
    label_id: str
    reviewer: str
    reviewed_at: str


class AgreementMetricsResponse(BaseModel):
    total: int
    agree: int = 0
    disagree: int = 0
    partially_correct: int = 0
    agreement_rate_pct: float = 0.0
    by_version: dict[str, Any] = Field(default_factory=dict)
