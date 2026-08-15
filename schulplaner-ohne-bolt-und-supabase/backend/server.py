
import base64, hashlib, hmac, json, os, secrets, sqlite3, time, uuid
from contextlib import contextmanager
from typing import Optional

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.getenv("DATABASE_PATH", os.path.join(BASE_DIR, "school.db"))
SECRET = os.getenv("APP_SECRET", "change-this-secret-in-production").encode()

app = FastAPI(title="SchulPlaner API", version="1.0.0")
cors_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

@contextmanager
def connection():
    c = db()
    try:
        yield c
        c.commit()
    finally:
        c.close()

def init_db():
    with connection() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('teacher','student')),
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS subjects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            course_type TEXT CHECK(course_type IN ('GK','LK') OR course_type IS NULL),
            is_abitur_exam INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS grades (
            id TEXT PRIMARY KEY,
            subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
            student_name TEXT NOT NULL,
            value REAL NOT NULL CHECK(value >= 1 AND value <= 6),
            category TEXT,
            weight REAL NOT NULL DEFAULT 1,
            date TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS appointments (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            date TEXT NOT NULL,
            subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS timetable_entries (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            weekday INTEGER NOT NULL CHECK(weekday >= 0 AND weekday <= 6),
            period INTEGER NOT NULL CHECK(period >= 1 AND period <= 12),
            subject_id TEXT REFERENCES subjects(id) ON DELETE CASCADE,
            room TEXT,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_subjects_user ON subjects(user_id);
        CREATE INDEX IF NOT EXISTS idx_grades_subject ON grades(subject_id);
        CREATE INDEX IF NOT EXISTS idx_appointments_user ON appointments(user_id);
        CREATE INDEX IF NOT EXISTS idx_timetable_user ON timetable_entries(user_id);
        """)

@app.on_event("startup")
def startup():
    init_db()

def now():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

def hash_password(password: str, salt: Optional[bytes] = None):
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 210_000)
    return base64.urlsafe_b64encode(salt).decode() + "." + base64.urlsafe_b64encode(digest).decode()

def verify_password(password, stored):
    try:
        s, d = stored.split(".", 1)
        salt = base64.urlsafe_b64decode(s.encode())
        expected = base64.urlsafe_b64decode(d.encode())
        actual = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 210_000)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False

def make_token(user_id):
    payload = {"sub": user_id, "exp": int(time.time()) + 60 * 60 * 24 * 30}
    raw = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode()).decode().rstrip("=")
    sig = hmac.new(SECRET, raw.encode(), hashlib.sha256).hexdigest()
    return raw + "." + sig

def current_user(authorization: Optional[str]):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Nicht authentifiziert.")
    token = authorization.split(" ", 1)[1]
    try:
        raw, sig = token.rsplit(".", 1)
        if not hmac.compare_digest(sig, hmac.new(SECRET, raw.encode(), hashlib.sha256).hexdigest()):
            raise ValueError()
        payload = json.loads(base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4)))
        if payload["exp"] < time.time():
            raise ValueError()
        uid = payload["sub"]
    except Exception:
        raise HTTPException(401, "Sitzung abgelaufen. Bitte erneut anmelden.")
    with connection() as c:
        user = c.execute("SELECT id,email,full_name,role,created_at FROM users WHERE id=?", (uid,)).fetchone()
    if not user:
        raise HTTPException(401, "Benutzer nicht gefunden.")
    return dict(user)

class AuthIn(BaseModel):
    email: str
    password: str
    full_name: Optional[str] = None
    role: Optional[str] = None

class SubjectIn(BaseModel):
    name: str
    course_type: Optional[str] = None
    is_abitur_exam: bool = False

class GradeIn(BaseModel):
    subject_id: str
    student_name: str
    value: float = Field(ge=1, le=6)
    category: Optional[str] = None
    weight: float = Field(default=1, gt=0)
    date: str

class AppointmentIn(BaseModel):
    title: str
    date: str
    subject_id: Optional[str] = None

class TimetableIn(BaseModel):
    weekday: int = Field(ge=0, le=6)
    period: int = Field(ge=1, le=12)
    subject_id: Optional[str] = None
    room: Optional[str] = None

@app.get("/api/health")
def health():
    return {"ok": True}

@app.post("/api/auth/register")
def register(data: AuthIn):
    if len(data.password) < 6:
        raise HTTPException(400, "Passwort muss mindestens 6 Zeichen lang sein.")
    role = data.role if data.role in ("teacher","student") else "student"
    name = (data.full_name or "").strip()
    if not name:
        raise HTTPException(400, "Bitte einen Namen eingeben.")
    email = data.email.strip().lower()
    with connection() as c:
        if c.execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
            raise HTTPException(409, "Für diese E-Mail existiert bereits ein Konto.")
        uid = str(uuid.uuid4())
        c.execute("INSERT INTO users VALUES (?,?,?,?,?,?)", (uid,email,hash_password(data.password),name,role,now()))
        user = c.execute("SELECT id,email,full_name,role,created_at FROM users WHERE id=?", (uid,)).fetchone()
    return {"token": make_token(uid), "user": dict(user)}

@app.post("/api/auth/login")
def login(data: AuthIn):
    email = data.email.strip().lower()
    with connection() as c:
        row = c.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    if not row or not verify_password(data.password, row["password_hash"]):
        raise HTTPException(401, "E-Mail oder Passwort ist falsch.")
    user = {k: row[k] for k in ("id","email","full_name","role","created_at")}
    return {"token": make_token(row["id"]), "user": user}

@app.get("/api/auth/me")
def me(authorization: Optional[str] = Header(None)):
    return {"user": current_user(authorization)}

def owned_subject(c, uid, sid):
    return c.execute("SELECT * FROM subjects WHERE id=? AND user_id=?", (sid,uid)).fetchone()

@app.get("/api/subjects")
def list_subjects(authorization: Optional[str] = Header(None)):
    u = current_user(authorization)
    with connection() as c:
        rows = c.execute("SELECT * FROM subjects WHERE user_id=? ORDER BY name", (u["id"],)).fetchall()
    return [dict(r, is_abitur_exam=bool(r["is_abitur_exam"])) for r in rows]

@app.post("/api/subjects")
def create_subject(data: SubjectIn, authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    if data.course_type not in (None,"GK","LK"):
        raise HTTPException(400,"Ungültiger Kurstyp.")
    sid=str(uuid.uuid4())
    with connection() as c:
        c.execute("INSERT INTO subjects VALUES (?,?,?,?,?,?)",(sid,data.name.strip(),u["id"],data.course_type,int(data.is_abitur_exam),now()))
        r=c.execute("SELECT * FROM subjects WHERE id=?",(sid,)).fetchone()
    return dict(r,is_abitur_exam=bool(r["is_abitur_exam"]))

@app.patch("/api/subjects/{sid}")
def update_subject(sid: str, data: SubjectIn, authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    with connection() as c:
        if not owned_subject(c,u["id"],sid): raise HTTPException(404,"Fach nicht gefunden.")
        if data.course_type not in (None,"GK","LK"): raise HTTPException(400,"Ungültiger Kurstyp.")
        c.execute("UPDATE subjects SET name=?,course_type=?,is_abitur_exam=? WHERE id=?",(data.name.strip(),data.course_type,int(data.is_abitur_exam),sid))
        r=c.execute("SELECT * FROM subjects WHERE id=?",(sid,)).fetchone()
    return dict(r,is_abitur_exam=bool(r["is_abitur_exam"]))

@app.delete("/api/subjects/{sid}")
def delete_subject(sid: str, authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    with connection() as c:
        if not owned_subject(c,u["id"],sid): raise HTTPException(404,"Fach nicht gefunden.")
        c.execute("DELETE FROM subjects WHERE id=?",(sid,))
    return {"ok":True}

@app.get("/api/grades")
def list_grades(authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    with connection() as c:
        rows=c.execute("""SELECT g.* FROM grades g JOIN subjects s ON s.id=g.subject_id
                          WHERE s.user_id=? ORDER BY g.date DESC""",(u["id"],)).fetchall()
    return [dict(r) for r in rows]

@app.post("/api/grades")
def create_grade(data: GradeIn, authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    gid=str(uuid.uuid4())
    with connection() as c:
        if not owned_subject(c,u["id"],data.subject_id): raise HTTPException(404,"Fach nicht gefunden.")
        c.execute("INSERT INTO grades VALUES (?,?,?,?,?,?,?,?)",(gid,data.subject_id,data.student_name.strip(),data.value,data.category,data.weight,data.date,now()))
        r=c.execute("SELECT * FROM grades WHERE id=?",(gid,)).fetchone()
    return dict(r)

@app.delete("/api/grades/{gid}")
def delete_grade(gid: str, authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    with connection() as c:
        r=c.execute("""SELECT g.id FROM grades g JOIN subjects s ON s.id=g.subject_id
                       WHERE g.id=? AND s.user_id=?""",(gid,u["id"])).fetchone()
        if not r: raise HTTPException(404,"Note nicht gefunden.")
        c.execute("DELETE FROM grades WHERE id=?",(gid,))
    return {"ok":True}

@app.get("/api/appointments")
def list_appointments(authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    with connection() as c:
        rows=c.execute("SELECT * FROM appointments WHERE user_id=? ORDER BY date",(u["id"],)).fetchall()
    return [dict(r) for r in rows]

@app.post("/api/appointments")
def create_appointment(data: AppointmentIn, authorization: Optional[str] = Header(None)):
    u=current_user(authorization); aid=str(uuid.uuid4())
    with connection() as c:
        if data.subject_id and not owned_subject(c,u["id"],data.subject_id): raise HTTPException(404,"Fach nicht gefunden.")
        c.execute("INSERT INTO appointments VALUES (?,?,?,?,?,?)",(aid,u["id"],data.title.strip(),data.date,data.subject_id,now()))
        r=c.execute("SELECT * FROM appointments WHERE id=?",(aid,)).fetchone()
    return dict(r)

@app.delete("/api/appointments/{aid}")
def delete_appointment(aid: str, authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    with connection() as c:
        c.execute("DELETE FROM appointments WHERE id=? AND user_id=?",(aid,u["id"]))
    return {"ok":True}

@app.get("/api/timetable")
def list_timetable(authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    with connection() as c:
        rows=c.execute("SELECT * FROM timetable_entries WHERE user_id=? ORDER BY period,weekday",(u["id"],)).fetchall()
    return [dict(r) for r in rows]

@app.post("/api/timetable")
def create_timetable(data: TimetableIn, authorization: Optional[str] = Header(None)):
    u=current_user(authorization); tid=str(uuid.uuid4())
    with connection() as c:
        if data.subject_id and not owned_subject(c,u["id"],data.subject_id): raise HTTPException(404,"Fach nicht gefunden.")
        c.execute("INSERT INTO timetable_entries VALUES (?,?,?,?,?,?,?)",(tid,u["id"],data.weekday,data.period,data.subject_id,data.room,now()))
        r=c.execute("SELECT * FROM timetable_entries WHERE id=?",(tid,)).fetchone()
    return dict(r)

@app.delete("/api/timetable/{tid}")
def delete_timetable(tid: str, authorization: Optional[str] = Header(None)):
    u=current_user(authorization)
    with connection() as c:
        c.execute("DELETE FROM timetable_entries WHERE id=? AND user_id=?",(tid,u["id"]))
    return {"ok":True}


# In production the same FastAPI process can serve the Vite build.
FRONTEND_DIST = os.path.abspath(os.path.join(BASE_DIR, "..", "dist"))
if os.path.isdir(FRONTEND_DIST):
    from fastapi.staticfiles import StaticFiles
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")), name="assets")

    @app.get("/{full_path:path}")
    def frontend(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(404, "Nicht gefunden.")
        candidate = os.path.join(FRONTEND_DIST, full_path)
        if os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))
