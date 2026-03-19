from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime

# --- Token Schemas ---
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None

# --- User Schemas ---
class UserCreate(BaseModel):
    username: str
    password: str
    email: Optional[EmailStr] = None

class UserOut(BaseModel):
    id: int
    username: str
    email: Optional[str] = None

    class Config:
        from_attributes = True

# --- Member Schemas (புதியது) ---
class MemberCreate(BaseModel):
    member_name: str # பிளைன் டெக்ஸ்ட் பெயருக்காக

class MemberResponse(BaseModel):
    id: int
    member_name: Optional[str] = None
    username: Optional[str] = None # ஒருவேளை ரிஜிஸ்டர் யூசராக இருந்தால்

    class Config:
        from_attributes = True

# --- Project Schemas ---
class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None
    org_id: Optional[int] = None 

class ProjectResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    
    class Config:
        from_attributes = True

# --- Task Schemas ---
class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    project_id: int
    assignee_name: Optional[str] = None # மெம்பர் பெயரை அசைன் செய்ய

class TaskResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    status: str
    project_id: int
    assignee_name: Optional[str] = None

    class Config:
        from_attributes = True

# --- Comment Schemas ---
class CommentCreate(BaseModel):
    text: str
    task_id: int
    user_name: Optional[str] = "Anonymous"

class CommentResponse(BaseModel):
    id: int
    text: str
    task_id: int
    timestamp: datetime

    class Config:
        from_attributes = True
        
# --- Activity Log Schemas ---
class ActivityLogResponse(BaseModel):
    id: int
    action: str
    timestamp: datetime
    project_id: Optional[int] = None
    task_id: Optional[int] = None

    class Config:
        from_attributes = True