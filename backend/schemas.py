from pydantic import BaseModel, Field, ConfigDict
from typing import Optional

class PlaybookCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=500)
    category: str = Field(..., min_length=3, max_length=500)
    steps: str = Field(..., min_length=3)

class PlaybookResponse(PlaybookCreate):
    id: int

    model_config = ConfigDict(from_attributes=True)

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
    playbook_id: Optional[int]

    model_config = ConfigDict(from_attributes=True)



