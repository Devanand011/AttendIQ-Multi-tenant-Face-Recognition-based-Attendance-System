from pydantic import BaseModel
from typing import Optional

class OrgRegister(BaseModel):
    name: str
    email: str
    password: str
    geo_lat: float
    geo_lng: float
    geo_radius_meters: float = 100.0

class OrgResponse(BaseModel):
    id: int
    name: str
    email: str
    unique_slug: str
    geo_lat: float
    geo_lng: float
    geo_radius_meters: float

    class Config:
        from_attributes = True

class OrgLogin(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    unique_slug: str

class EmployeeCreate(BaseModel):
    name: str
    employee_code: str

class EmployeeResponse(BaseModel):
    id: int
    name: str
    employee_code: str
    org_id: int

    class Config:
        from_attributes = True

class FrameUpload(BaseModel):
    employee_id: int

class TrainResponse(BaseModel):
    message: str
    employees_trained: int