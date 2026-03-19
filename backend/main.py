import os
import shutil
import jwt
import bcrypt
import requests # Telegram-க்காக புதிய இம்போர்ட்
from datetime import datetime, timedelta
from typing import List, Annotated, Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, WebSocket, WebSocketDisconnect, UploadFile, File, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from pydantic import BaseModel

import models, schemas
from database import engine, SessionLocal

# --- Telegram Bot Settings ---
# இங்கே உங்களின் Token மற்றும் Chat ID-ஐ கட்டாயம் மாற்றவும்
TELEGRAM_BOT_TOKEN = "8513873139:AAHeIfRi5XClZvXBRfY6PfIrRog3RMiRal4" 
TELEGRAM_CHAT_ID = "884592575"

def send_telegram_message(text: str):
    """Telegram-க்கு Notification அனுப்பும் ஃபங்ஷன்"""
    if TELEGRAM_BOT_TOKEN == "உங்களின்_BOT_TOKEN_இங்கே_போடவும்" or not TELEGRAM_BOT_TOKEN:
        return # டோக்கன் இல்லை என்றால் மெசேஜ் போகாது
        
    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": TELEGRAM_CHAT_ID,
        "text": text,
        "parse_mode": "HTML"
    }
    try:
        requests.post(url, json=payload, timeout=5)
    except Exception as e:
        print(f"Telegram Notification Failed: {e}")

# --- 1. Security & JWT Settings ---
SECRET_KEY = "un_ragasiya_saavi_123_very_long_secret_key_32_chars" 
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token", auto_error=False)

def get_password_hash(password: str):
    pwd_bytes = password.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed_password = bcrypt.hashpw(pwd_bytes, salt)
    return hashed_password.decode('utf-8')

def verify_password(plain_password: str, hashed_password: str):
    password_byte_enc = plain_password.encode('utf-8')
    hashed_password_byte_enc = hashed_password.encode('utf-8')
    try:
        return bcrypt.checkpw(password_byte_enc, hashed_password_byte_enc)
    except Exception:
        return False

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

# --- 2. Database Connection ---
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# --- 3. Token Verification ---
async def get_current_user(token: Annotated[Optional[str], Depends(oauth2_scheme)], db: Session = Depends(get_db)):
    if not token:
        return None
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid token!",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None: raise credentials_exception
    except Exception:
        raise credentials_exception
    user = db.query(models.User).filter(models.User.username == username).first()
    return user

# --- 4. WebSocket Manager ---
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: str):
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except Exception:
                pass

manager = ConnectionManager()

# --- 5. Custom Schemas ---
class ProjectUpdate(BaseModel):
    name: str

class TaskUpdate(BaseModel):
    status: Optional[str] = None
    assignee_name: Optional[str] = None

# --- 6. FastAPI App Setup ---
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"], 
    allow_headers=["*"],
)

models.Base.metadata.create_all(bind=engine)

os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# --- 7. Auth APIs ---
@app.post("/users/", response_model=schemas.UserOut)
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.username == user.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already taken")
    
    hashed_pw = get_password_hash(user.password)
    db_user = models.User(username=user.username, hashed_password=hashed_pw, email=user.email)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.post("/token", response_model=schemas.Token)
async def login_for_access_token(form_data: Annotated[OAuth2PasswordRequestForm, Depends()], db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    access_token = create_access_token(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer"}

# --- 8. WebSocket Endpoint ---
@app.websocket("/ws/updates")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# --- 9. Project APIs ---
@app.get("/projects/", response_model=List[schemas.ProjectResponse])
def get_projects(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if not current_user: raise HTTPException(status_code=401)
    return db.query(models.Project).all()

@app.post("/projects/", response_model=schemas.ProjectResponse)
async def create_project(project: schemas.ProjectCreate, db: Session = Depends(get_db), current_user: Optional[models.User] = Depends(get_current_user)):
    new_project = models.Project(name=project.name, description=project.description, org_id=None)
    db.add(new_project)
    db.commit()
    db.refresh(new_project)
    
    user_id = current_user.id if current_user else None
    log = models.ActivityLog(action=f"Project '{project.name}' created", project_id=new_project.id, user_id=user_id)
    db.add(log)
    db.commit()
    
    await manager.broadcast("new_project")
    return new_project

@app.put("/projects/{project_id}")
async def update_project_name(project_id: int, project_data: ProjectUpdate, db: Session = Depends(get_db)):
    db_project = db.query(models.Project).filter(models.Project.id == project_id).first()
    if not db_project: raise HTTPException(status_code=404, detail="Project not found")
    
    old_name = db_project.name
    db_project.name = project_data.name
    db.commit()
    
    log = models.ActivityLog(action=f"Project name changed from '{old_name}' to '{project_data.name}'", project_id=project_id)
    db.add(log)
    db.commit()
    
    await manager.broadcast("project_updated")
    return {"message": "Project name updated"}

# --- 10. Member APIs ---
@app.post("/projects/{project_id}/add_member_text/")
async def add_member_text(project_id: int, member: schemas.MemberCreate, db: Session = Depends(get_db)):
    new_member = models.ProjectMember(project_id=project_id, member_name=member.member_name)
    db.add(new_member)
    db.commit()
    
    log = models.ActivityLog(action=f"Member '{member.member_name}' added", project_id=project_id)
    db.add(log)
    db.commit()
    await manager.broadcast("member_added")
    return {"message": "Member added successfully"}

@app.get("/projects/{project_id}/members/", response_model=List[schemas.MemberResponse])
def get_project_members(project_id: int, db: Session = Depends(get_db)):
    members = db.query(models.ProjectMember).filter(models.ProjectMember.project_id == project_id).all()
    for m in members:
        if m.user_id:
            user = db.query(models.User).filter(models.User.id == m.user_id).first()
            if user: m.username = user.username
    return members

# --- 11. Tasks, Comments & File APIs ---
@app.post("/tasks/", response_model=schemas.TaskResponse)
async def create_task(task: schemas.TaskCreate, db: Session = Depends(get_db), current_user: Optional[models.User] = Depends(get_current_user)):
    db_task = models.Task(title=task.title, description=task.description, project_id=task.project_id, assignee_name=task.assignee_name)
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    
    user_id = current_user.id if current_user else None
    log = models.ActivityLog(action=f"Task '{task.title}' created", task_id=db_task.id, project_id=task.project_id, user_id=user_id)
    db.add(log)
    db.commit()
    await manager.broadcast("new_task")
    
    # 📌 Telegram Notification: New Task
    assignee_text = f"\n👤 <b>Assignee:</b> {task.assignee_name}" if task.assignee_name else ""
    msg = f"📝 <b>New Task Added!</b>\n\n📌 <b>Title:</b> {task.title}\n💬 <b>Desc:</b> {task.description}{assignee_text}"
    send_telegram_message(msg)
    
    return db_task

@app.get("/tasks/", response_model=List[schemas.TaskResponse])
def get_tasks(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if not current_user: raise HTTPException(status_code=401)
    return db.query(models.Task).all()

@app.put("/tasks/{task_id}")
async def update_task(task_id: int, task_data: TaskUpdate, db: Session = Depends(get_db)):
    db_task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if task_data.status: db_task.status = task_data.status
    if task_data.assignee_name: db_task.assignee_name = task_data.assignee_name
    db.commit()
    
    log = models.ActivityLog(action=f"Task '{db_task.title}' updated", task_id=task_id, project_id=db_task.project_id)
    db.add(log)
    db.commit()
    await manager.broadcast("task_updated")
    return {"message": "Task updated"}

@app.get("/tasks/{task_id}/comments/", response_model=List[schemas.CommentResponse])
def get_task_comments(task_id: int, db: Session = Depends(get_db)):
    return db.query(models.Comment).filter(models.Comment.task_id == task_id).order_by(models.Comment.timestamp.asc()).all()

@app.post("/comments/", response_model=schemas.CommentResponse)
async def create_comment(comment: schemas.CommentCreate, db: Session = Depends(get_db)):
    db_comment = models.Comment(text=comment.text, task_id=comment.task_id, user_name=comment.user_name)
    db.add(db_comment)
    db.commit()
    db.refresh(db_comment)
    await manager.broadcast("new_comment")
    
    # 📌 Telegram Notification: New Comment
    db_task = db.query(models.Task).filter(models.Task.id == comment.task_id).first()
    task_title = db_task.title if db_task else "Unknown Task"
    msg = f"💬 <b>New Comment on '{task_title}'</b>\n\n👤 <b>By:</b> {comment.user_name}\n📝 <b>Message:</b> {comment.text}"
    send_telegram_message(msg)
    
    return db_comment

@app.post("/tasks/{task_id}/upload/")
async def upload_file(task_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if not current_user: raise HTTPException(status_code=401)
    
    db_task = db.query(models.Task).filter(models.Task.id == task_id).first()
    
    file_location = f"uploads/{task_id}_{file.filename}"
    with open(file_location, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    log = models.ActivityLog(action=f"📎 File '{file.filename}' attached to task '{db_task.title}'", project_id=db_task.project_id, task_id=task_id, user_id=current_user.id)
    db.add(log)
    db.commit()
    await manager.broadcast("file_uploaded")
    
    # 📌 Telegram Notification: File Upload
    msg = f"📎 <b>New File Uploaded!</b>\n\n📌 <b>Task:</b> {db_task.title}\n📁 <b>File Name:</b> {file.filename}"
    send_telegram_message(msg)
    
    return {"info": "File uploaded", "file_path": file_location}

# --- 12. Activity Logs ---
@app.get("/projects/{project_id}/logs/", response_model=List[schemas.ActivityLogResponse])
def get_activity_logs(project_id: int, db: Session = Depends(get_db)):
    return db.query(models.ActivityLog).filter(models.ActivityLog.project_id == project_id).order_by(models.ActivityLog.timestamp.desc()).all()