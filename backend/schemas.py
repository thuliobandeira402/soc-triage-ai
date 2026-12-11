from pydantic import BaseModel, Field, ConfigDict, field_validator
from typing import Optional
import json

class PlaybookCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=500)
    category: str = Field(..., min_length=3, max_length=500)
    steps: str = Field(..., min_length=3)
    mitre_id: Optional[str] = Field(None, min_length=3, max_length=500)

class PlaybookResponse(PlaybookCreate):
    id: int

    model_config = ConfigDict(from_attributes=True)

class StudyRequest(BaseModel):
    query: str

class StudyResponse(BaseModel):
    answer: str
    references: list[dict]

class IncidentCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=500)
    description: str = Field(..., min_length=3)
    severity: str = Field(..., min_length=3, max_length=500)


class IncidentUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=3, max_length=500)
    description: Optional[str] = Field(None, min_length=3)
    severity: Optional[str] = Field(None, min_length=3, max_length=500)
    status: Optional[str] = Field(None, min_length=3, max_length=500)
    ai_recommendation: Optional[str] = Field(None, min_length=3)

class IncidentResponse(BaseModel):
    id: int
    title: str
    description: str
    severity: str
    status: str
    ai_recommendation: Optional[str]
    iocs: Optional[dict] = None
    playbook_id: Optional[int]

    @field_validator("iocs", mode="before")
    @classmethod
    def parse_iocs(cls, value):
        if isinstance(value, str):
            return json.loads(value)
        return value

    model_config = ConfigDict(from_attributes=True)




