from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import jwt
import hashlib

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()
JWT_SECRET = "notekhata_secret_key_2024"

# Helper functions
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(password: str, hashed: str) -> bool:
    return hash_password(password) == hashed

def create_jwt_token(username: str, role: str, university_id: str = None) -> str:
    payload = {
        "username": username,
        "role": role,
        "university_id": university_id,
        "exp": datetime.now(timezone.utc).timestamp() + 86400  # 24 hours
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")

def verify_jwt_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = verify_jwt_token(token)
    user = await db.users.find_one({"username": payload["username"]})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

# Database Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    password: str
    role: str  # admin, teacher, student
    university_id: Optional[str] = None
    university_selected: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    username: str
    password: str
    role: str
    university_id: Optional[str] = None

class UserLogin(BaseModel):
    username: str
    password: str

class University(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    levels: int = 4
    semesters_per_level: int = 2
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UniversityCreate(BaseModel):
    name: str
    levels: int = 4
    semesters_per_level: int = 2

class Subject(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    university_id: str
    level: int
    semester: int
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SubjectCreate(BaseModel):
    name: str
    university_id: str
    level: int
    semester: int

class Resource(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    type: str  # pdf, doc, ppt, etc.
    url: str
    uploader_name: str
    subject_id: str
    approved: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ResourceCreate(BaseModel):
    name: str
    type: str
    url: str
    subject_id: str

class LoginResponse(BaseModel):
    token: str
    user: dict
    university_selected: bool

# Initialize database with test data
async def init_db():
    # Check if test data already exists
    existing_university = await db.universities.find_one({"name": "Test University"})
    if existing_university:
        return
    
    # Create Test University
    test_university = University(name="Test University", levels=4, semesters_per_level=2)
    university_result = await db.universities.insert_one(test_university.dict())
    university_id = test_university.id
    
    # Create test users
    users = [
        User(username="admin", password=hash_password("aaaaaaaa"), role="admin"),
        User(username="teacher", password=hash_password("aaaaaaaa"), role="teacher", university_id=university_id, university_selected=True),
        User(username="student", password=hash_password("aaaaaaaa"), role="student", university_id=university_id, university_selected=True)
    ]
    
    for user in users:
        await db.users.insert_one(user.dict())
    
    # Create sample subjects
    subjects_data = [
        ("Physics 1", 1, 1), ("Math 1", 1, 1), ("Chemistry 1", 1, 1), ("Biology", 1, 1), ("Bangla", 1, 1),
        ("Physics 2", 1, 2), ("Math 2", 1, 2), ("Chemistry 2", 1, 2), ("Botany", 1, 2), ("English", 1, 2),
        ("General Math", 2, 1), ("Higher Math", 2, 1), ("Zoology", 2, 1), ("ICT", 2, 1),
        ("Computer Programming", 2, 2), ("Production Planning", 2, 2), ("Automation Engineering", 2, 2)
    ]
    
    subjects = []
    for name, level, semester in subjects_data:
        subject = Subject(name=name, university_id=university_id, level=level, semester=semester)
        subjects.append(subject.dict())
    
    await db.subjects.insert_many(subjects)

# Authentication endpoints
@api_router.post("/auth/login", response_model=LoginResponse)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"username": user_data.username})
    if not user or not verify_password(user_data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_jwt_token(user["username"], user["role"], user.get("university_id"))
    
    # Remove password and _id from response
    user_response = {k: v for k, v in user.items() if k not in ["password", "_id"]}
    
    return LoginResponse(
        token=token,
        user=user_response,
        university_selected=user.get("university_selected", False)
    )

@api_router.get("/auth/me")
async def get_current_user_info(current_user: dict = Depends(get_current_user)):
    return {k: v for k, v in current_user.items() if k not in ["password", "_id"]}

# University endpoints
@api_router.get("/universities", response_model=List[University])
async def get_universities():
    universities = await db.universities.find().to_list(1000)
    return [University(**uni) for uni in universities]

@api_router.post("/universities", response_model=University)
async def create_university(university: UniversityCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can create universities")
    
    uni_obj = University(**university.dict())
    await db.universities.insert_one(uni_obj.dict())
    return uni_obj

@api_router.put("/users/{user_id}/select-university")
async def select_university(user_id: str, university_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["id"] != user_id:
        raise HTTPException(status_code=403, detail="Can only update your own university selection")
    
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"university_id": university_id, "university_selected": True}}
    )
    return {"message": "University selected successfully"}

# Subject endpoints
@api_router.get("/universities/{university_id}/levels/{level}/semesters/{semester}/subjects", response_model=List[Subject])
async def get_subjects(university_id: str, level: int, semester: int, current_user: dict = Depends(get_current_user)):
    subjects = await db.subjects.find({
        "university_id": university_id,
        "level": level,
        "semester": semester
    }).to_list(1000)
    return [Subject(**subject) for subject in subjects]

@api_router.post("/subjects", response_model=Subject)
async def create_subject(subject: SubjectCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "teacher"]:
        raise HTTPException(status_code=403, detail="Only admins and teachers can create subjects")
    
    subject_obj = Subject(**subject.dict())
    await db.subjects.insert_one(subject_obj.dict())
    return subject_obj

@api_router.get("/universities/{university_id}/structure")
async def get_university_structure(university_id: str, current_user: dict = Depends(get_current_user)):
    university = await db.universities.find_one({"id": university_id})
    if not university:
        raise HTTPException(status_code=404, detail="University not found")
    
    return {
        "levels": university["levels"],
        "semesters_per_level": university["semesters_per_level"]
    }

# Resource endpoints
@api_router.get("/subjects/{subject_id}/resources", response_model=List[Resource])
async def get_resources(subject_id: str, current_user: dict = Depends(get_current_user)):
    query = {"subject_id": subject_id}
    
    # Only show approved resources to students
    if current_user["role"] == "student":
        query["approved"] = True
    
    resources = await db.resources.find(query).to_list(1000)
    return [Resource(**resource) for resource in resources]

@api_router.post("/resources", response_model=Resource)
async def create_resource(resource: ResourceCreate, current_user: dict = Depends(get_current_user)):
    resource_obj = Resource(**resource.dict(), uploader_name=current_user["username"])
    await db.resources.insert_one(resource_obj.dict())
    return resource_obj

@api_router.put("/resources/{resource_id}/approve")
async def approve_resource(resource_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "teacher"]:
        raise HTTPException(status_code=403, detail="Only admins and teachers can approve resources")
    
    await db.resources.update_one(
        {"id": resource_id},
        {"$set": {"approved": True}}
    )
    return {"message": "Resource approved successfully"}

@api_router.get("/resources/pending", response_model=List[Resource])
async def get_pending_resources(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "teacher"]:
        raise HTTPException(status_code=403, detail="Only admins and teachers can view pending resources")
    
    resources = await db.resources.find({"approved": False}).to_list(1000)
    return [Resource(**resource) for resource in resources]

# University management endpoints
@api_router.put("/universities/{university_id}")
async def update_university(university_id: str, update_data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "teacher"]:
        raise HTTPException(status_code=403, detail="Only admins and teachers can update universities")
    
    if current_user["role"] == "teacher" and current_user.get("university_id") != university_id:
        raise HTTPException(status_code=403, detail="Teachers can only update their own university")
    
    await db.universities.update_one(
        {"id": university_id},
        {"$set": update_data}
    )
    return {"message": "University updated successfully"}

# Basic endpoints
@api_router.get("/")
async def root():
    return {"message": "NoteKhata API is running"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    await init_db()
    logger.info("Database initialized with test data")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()