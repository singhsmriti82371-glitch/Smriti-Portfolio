import hashlib
import json
import os
import secrets
import sqlite3
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "portfolio.db"
STATIC_DIR = BASE_DIR / "static"
UPLOAD_DIR = STATIC_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

DEFAULT_ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "smriti2026")
ALLOWED_SECTIONS = ("projects", "journey", "wins", "participated", "school", "certificates")
DEFAULT_THEME = "bright"
ALLOWED_THEMES = ("bright", "peach", "lavender", "sage")
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_UPLOAD_BYTES = 12 * 1024 * 1024

app = FastAPI(title="Smriti Singh — Portfolio & Admin Studio", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def hash_pw(password: str, salt: str) -> str:
    return hashlib.sha256(f"{salt}:{password}".encode("utf-8")).hexdigest()


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    has_tbl = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='profile'"
    ).fetchone()
    if not has_tbl:
        init_db_on_conn(conn)
    return conn


def init_db_on_conn(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS admin_auth (
            id INTEGER PRIMARY KEY CHECK(id = 1),
            password_hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS profile (
            id INTEGER PRIMARY KEY CHECK(id = 1),
            name TEXT NOT NULL,
            greeting TEXT NOT NULL,
            headline TEXT NOT NULL,
            bio TEXT NOT NULL,
            location TEXT NOT NULL,
            college TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT NOT NULL,
            show_phone INTEGER DEFAULT 0,
            linkedin TEXT NOT NULL,
            github TEXT NOT NULL,
            hackerrank TEXT NOT NULL,
            leetcode TEXT NOT NULL,
            photo_url TEXT NOT NULL,
            resume_url TEXT NOT NULL,
            theme TEXT NOT NULL,
            skills_json TEXT NOT NULL,
            certs_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            section TEXT NOT NULL,
            title TEXT NOT NULL,
            subtitle TEXT DEFAULT '',
            badge TEXT DEFAULT '',
            date_label TEXT DEFAULT '',
            description TEXT DEFAULT '',
            image_url TEXT DEFAULT '',
            live_url TEXT DEFAULT '',
            code_url TEXT DEFAULT '',
            tags_json TEXT DEFAULT '[]',
            sort_order INTEGER DEFAULT 0,
            updated_at TEXT NOT NULL
        );
        """
    )

    if cur.execute("SELECT COUNT(*) FROM admin_auth").fetchone()[0] == 0:
        salt = secrets.token_hex(8)
        cur.execute(
            "INSERT INTO admin_auth (id, password_hash, salt, updated_at) VALUES (1, ?, ?, ?)",
            (hash_pw(DEFAULT_ADMIN_PASSWORD, salt), salt, now_iso()),
        )

    if cur.execute("SELECT COUNT(*) FROM profile").fetchone()[0] == 0:
        skills = [
            "JavaScript", "HTML", "CSS", "Python", "C", "Java",
            "AI Prompt Engineering", "MySQL", "PHP",
            "DSA & OOP", "Machine Learning", "AI Agents", "OpenCV", "MediaPipe",
            "Arduino", "Raspberry Pi", "ESP32-CAM", "IoT", "Debate", "Sports",
        ]
        certs = [
            "NASA Space Apps Challenge — Galactic Problem Solver (2026)",
            "Navonmesh 2026 — National Level Hackathon (SSIPMT × Qualcomm)",
            "AI Training Certificate",
            "1st Position — Project Expo",
            "Avishkar Participation Certificate",
            "3rd Position — Lenovo LEAP Challenge 2026",
            "Arduino Programming & IoT Workshop",
            "Raspberry Pi Course",
        ]
        cur.execute(
            """INSERT INTO profile (
                id, name, greeting, headline, bio, location, college, email, phone, show_phone,
                linkedin, github, hackerrank, leetcode, photo_url, resume_url, theme,
                skills_json, certs_json, updated_at
            ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'bright', ?, ?, ?)""",
            (
                "Smriti Singh",
                "Full Stack Engineer at Ashbourne Intelligence",
                "B.Tech CSE (AI) Student at SSIPMT, Raipur (2025–2029) · 3× Hackathon Winner · Frontend & AI Developer",
                "Passionate about Software Development, Artificial Intelligence, and Robotics, with a strong interest in building innovative solutions that solve real-world problems. Currently pursuing B.Tech in Computer Science and Engineering (Artificial Intelligence) at SSIPMT, Raipur (2029 Batch).",
                "Raipur, Chhattisgarh, India",
                "SSIPMT, Raipur (2025–2029)",
                "singhsmriti82371@gmail.com",
                "",
                "https://www.linkedin.com/in/smriti-singh06",
                "https://github.com/singhsmriti82371-glitch",
                "https://www.hackerrank.com/profile/singhsmriti82371",
                "https://leetcode.com/u/Smriti_Singh_",
                "/static/images/smriti-portrait.jpg",
                "",
                json.dumps(skills),
                json.dumps(certs),
                now_iso(),
            ),
        )

    if cur.execute("SELECT COUNT(*) FROM items").fetchone()[0] == 0:
        ts = now_iso()
        seed_items = [
            # 1. PROJECTS (Things I've Built)
            ("projects", "GoldenMinute AI", "Emergency Crash Response", "Live Web App", "2026",
             "Road-crash detection with 3 separate role portals (Patient, Medical, Admin), offline vector map, escrow payout lock, and ICU readiness matching.",
             "/static/images/goldenminute-dashboard.jpg", "https://goldenminute-ai-7b4v.onrender.com",
             "https://github.com/singhsmriti82371-glitch/GoldenMinuteAI",
             ["Python", "JavaScript", "HTML", "CSS", "Offline Map"], 1),
            ("projects", "CYBERNEXUS X", "Cyber Patrolling & Intelligence", "Live Web App", "2026",
             "Agentic AI investigation workspace with interactive intelligence graph, SHA-256 tamper-evident vault, and draft Section 79(3)(b) notice exports.",
             "/static/images/cybernexus-dashboard.jpg", "https://cybernexus-x-jv8z.onrender.com",
             "https://github.com/singhsmriti82371-glitch/CYBERNEXUS-X",
             ["Python", "JavaScript", "AI Prompt Engineering", "AI Agents"], 2),
            ("projects", "EARTHNEX AI", "Earth System Intelligence", "Live Web App", "2026",
             "Interactive climate & hazard dashboard combining live NASA/USGS events, AQI telemetry, mineral deposits, and river pollution pathways.",
             "/static/images/earthnex.jpg", "https://earthnex-ai.onrender.com",
             "https://github.com/singhsmriti82371-glitch/EARTHNEX-AI",
             ["Python", "JavaScript", "HTML", "CSS", "NASA Data"], 3),
            ("projects", "Bridge AI", "Quad-Accessibility Emergency PWA", "Live PWA", "2026",
             "Inclusive emergency dispatch app designed for blind, deaf, non-verbal, and motor-impaired users with gestures, captions & live real-time alerts.",
             "/static/images/lifebridge-dashboard.jpg", "https://bridge-ai-dvvy.onrender.com",
             "https://github.com/singhsmriti82371-glitch/Bridge-AI",
             ["Python", "JavaScript", "HTML", "CSS", "PWA", "MediaPipe"], 4),
            ("projects", "Smart Page Scanner", "IoT Automated Book Scanner", "Hardware", "2026",
             "Automated page-turning and capture prototype built using Arduino Uno, IR obstacle sensor, servo motor, ESP32-CAM, and Python web receiver.",
             "/static/images/scanner.jpg", "",
             "https://github.com/singhsmriti82371-glitch/Smart-Page-Scanner",
             ["Python", "C", "Arduino Uno", "ESP32-CAM", "IR Sensor", "IoT"], 5),
            ("projects", "FACENOVA AI", "Face Liveness & Tracking", "Vision AI", "2026",
             "Real-time multi-face detection, tracking, and facial-challenge verification (blink, smile, head turn) powered by OpenCV & MediaPipe.",
             "/static/images/coding-lifebridge.jpg", "",
             "https://github.com/singhsmriti82371-glitch/FACENOVA-AI",
             ["Python", "OpenCV", "MediaPipe", "AI Prompt Engineering"], 6),

            # 2. HACKATHON WINS
            ("wins", "SSIPMT Project Expo", "1st Position Winner", "1st Place", "2026",
             "Won 1st position competing across engineering student teams with a live working hardware & software showcase.",
             "/static/images/award.jpg", "", "", ["Winner", "Project Expo", "SSIPMT"], 1),
            ("wins", "Lenovo LEAP Challenge 2026", "Innovation Challenge", "3rd Place", "2026",
             "Secured podium finish (3rd position) presenting an innovative real-world tech solution at the Lenovo LEAP Challenge.",
             "/static/images/hackathon-judging-1.jpg", "", "", ["Podium", "Lenovo LEAP", "Innovation"], 2),
            ("wins", "CGIT Technical Competition", "Technical Winner", "Winner", "2026",
             "Winner in technical competition demonstrating strong problem solving, coding, and live prototype presentation.",
             "/static/images/hackathon-judging-2.jpg", "", "", ["Winner", "CGIT", "Tech"], 3),
            ("wins", "IIIT HackOSoul", "Shortlisted Top 50 / 642", "Top 50", "2026",
             "Selected among the top 50 finalist teams out of 642 national applications at IIIT HackOSoul.",
             "/static/images/iiit-naya-raipur-gate.jpg", "", "", ["Finalist", "IIIT", "Top 8%"], 4),
            ("wins", "Smart India Hackathon", "Internal Round Qualified", "Qualified", "2026",
             "Led team through the SIH college internal round with an architecture-backed, live demo prototype.",
             "/static/images/iiit-podium-talk.jpg", "", "", ["SIH", "Team Lead"], 5),

            # 3. HACKATHONS PARTICIPATED
            ("participated", "Smart India Hackathon (SIH)", "National Level", "Qualified", "2026",
             "Led problem statement analysis, full-stack architecture, and live prototype pitching.",
             "/static/images/hackathon-judging-1.jpg", "", "", ["National", "Team Lead"], 1),
            ("participated", "NASA Space Apps Challenge", "Global Hackathon", "Participant", "2026",
             "Explored open Earth & space datasets to build climate-aware data visualization concepts.",
             "/static/images/cert-nasa-space-apps.jpg", "", "", ["NASA", "Open Data"], 2),
            ("participated", "IIT Bhilai Merge / Alpha", "IIT Hackathon", "Participant", "2026",
             "Collaborated under tight deadlines on AI-powered software engineering solutions.",
             "/static/images/hackathon-judging-2.jpg", "", "", ["IIT Bhilai", "AI"], 3),
            ("participated", "IIIT HackOSoul", "642 Teams Applied", "Top 50", "2026",
             "Competed against 642 teams nationwide and earned a spot in the top 50 finalist round.",
             "/static/images/iiit-naya-raipur-gate.jpg", "", "", ["IIIT", "Top 50"], 4),
            ("participated", "CSVTU Hack Paradise", "University Hackathon", "Participant", "2026",
             "Rapid prototyping and team pitching at the state university innovation hackathon.",
             "/static/images/csvtu-campus-night.jpg", "", "", ["CSVTU", "Prototype"], 5),
            ("participated", "CGIT Octocode & LEAP", "Inter-College Tech Events", "Winner", "2026",
             "Active competitor across Octocode and Lenovo LEAP innovation tracks.",
             "/static/images/scanner.jpg", "", "", ["CGIT", "Coding"], 6),
            ("participated", "NIT Youth Conclave", "National Tech Forum", "Participant", "2026",
             "Connected with builders, pitched student tech ideas, and sharpened product storytelling.",
             "/static/images/iiit-podium-talk.jpg", "", "", ["NIT", "Leadership"], 7),
            ("participated", "SSIPMT Navonmesh", "Qualcomm × SSIPMT Hackathon", "Participant", "2026",
             "Participated in Navonmesh 2026 (Team RobotX), a National Level Hackathon organised by SSIPMT Raipur in collaboration with Qualcomm (Nov 1–2, 2026).",
             "/static/images/cert-navonmesh-2026.jpg", "", "", ["SSIPMT", "Qualcomm", "RobotX"], 8),

            # 4. MY JOURNEY SO FAR
            ("journey", "Ashbourne Intelligence", "Full Stack Engineer · US", "Present", "Dec 2026 – Now",
             "Contributing across frontend and backend product engineering in a remote US environment.",
             "/static/images/coding-lifebridge.jpg", "", "", ["Experience", "Full Stack"], 1),
            ("journey", "CodeAlpha", "Frontend Developer Intern", "Internship", "Dec 2026",
             "Built responsive web interfaces and improved user-friendly UI/UX flows.",
             "/static/images/cybernexus-dashboard.jpg", "", "", ["Internship", "Frontend"], 2),
            ("journey", "CREWAVE", "Campus Ambassador · Raipur", "Leadership", "Dec 2026",
             "Represented student outreach, community building, and event coordination on campus.",
             "/static/images/iiit-podium-talk.jpg", "", "", ["Community", "Leadership"], 3),
            ("journey", "OnPoint Media", "Digital Marketing Experience", "Experience", "2026",
             "Worked on social content strategy, communication, and brand storytelling.",
             "/static/images/campus-poster-frame.jpg", "", "", ["Marketing", "Content"], 4),
            ("journey", "SSIPMT, Raipur", "B.Tech CSE (AI)", "Education", "2025 – 2029",
             "Pursuing Computer Science & Engineering (AI) while leading hackathons and shipping live apps.",
             "/static/images/csvtu-campus-night.jpg", "", "", ["B.Tech", "AI"], 5),
            ("journey", "Holy Cross, Byron Bazar", "Higher Secondary (PCM)", "Education", "School",
             "Built strong foundations in Mathematics, Physics, debate, and sports.",
             "/static/images/award.jpg", "", "", ["PCM", "Raipur"], 6),
        ]
        cur.executemany(
            """INSERT INTO items (
                section, title, subtitle, badge, date_label, description,
                image_url, live_url, code_url, tags_json, sort_order, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            [(s, t, sub, b, dl, d, img, lv, cd, json.dumps(tg), so, ts) for s, t, sub, b, dl, d, img, lv, cd, tg, so in seed_items],
        )

    # Ensure newly added School Achievements & Certificates sections are seeded on existing DBs too
    if cur.execute("SELECT COUNT(*) FROM items WHERE section = 'school'").fetchone()[0] == 0:
        ts = now_iso()
        school_seed = [
            ("school", "NCC Certificate", "National Cadet Corps", "School", "School",
             "Earned NCC certification demonstrating discipline, teamwork, and leadership. Upload your real NCC certificate photo here via /admin.",
             "/static/images/award.jpg", "", "", ["NCC", "Leadership", "School"], 1),
            ("school", "Robotics Certificates", "Robotics & Electronics", "Robotics", "School",
             "School-level robotics certificates and hands-on electronics participation. Upload your real certificate photo here via /admin.",
             "/static/images/scanner.jpg", "", "", ["Robotics", "Arduino", "School"], 2),
            ("school", "Debate & Sports Achievements", "Co-Curricular Excellence", "Achievement", "School",
             "Active participation and recognition in school debate competitions and sports events.",
             "/static/images/hackathon.jpg", "", "", ["Debate", "Sports", "School"], 3),
            ("school", "Higher Secondary (PCM)", "Holy Cross, Byron Bazar, Raipur", "Academics", "School",
             "Completed Mathematics (PCM stream) at Holy Cross, Byron Bazar, Raipur, Chhattisgarh.",
             "/static/images/desk.jpg", "", "", ["PCM", "Holy Cross"], 4),
        ]
        cur.executemany(
            """INSERT INTO items (
                section, title, subtitle, badge, date_label, description,
                image_url, live_url, code_url, tags_json, sort_order, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            [(s, t, sub, b, dl, d, img, lv, cd, json.dumps(tg), so, ts) for s, t, sub, b, dl, d, img, lv, cd, tg, so in school_seed],
        )

    if cur.execute("SELECT COUNT(*) FROM items WHERE section = 'certificates'").fetchone()[0] == 0:
        ts = now_iso()
        cert_seed = [
            ("certificates", "NASA Space Apps Challenge", "Galactic Problem Solver", "Verified", "Nov 2026",
             "2026 NASA Space Apps Challenge certificate proudly presented to Smriti Singh for outstanding participation and efforts to address challenges on Earth and in space (November 14–15, 2026).",
             "/static/images/cert-nasa-space-apps.jpg", "", "", ["NASA", "Certificate", "Verified"], 1),
            ("certificates", "Navonmesh 2026 — Qualcomm × SSIPMT", "Team RobotX · Participation & Badge", "Certificate", "Nov 2026",
             "National Level Hackathon certificate and participant badge for Smriti Singh (Team RobotX), organised by SSIPMT Raipur in collaboration with Qualcomm (1st–2nd November 2026).",
             "/static/images/cert-navonmesh-2026.jpg", "", "", ["Navonmesh", "Qualcomm", "RobotX"], 2),
            ("certificates", "Speaking at IIIT Naya Raipur", "Stage Presentation", "Event Photo", "2026",
             "Presenting on stage at the auditorium podium at IIIT Naya Raipur.",
             "/static/images/iiit-podium-talk.jpg", "", "", ["IIIT Naya Raipur", "Speaking"], 3),
            ("certificates", "IIIT Naya Raipur Campus", "Dr. SPM IIIT-NR Gate", "Event Photo", "2026",
             "At the main gate of Dr. Shyama Prasad Mukherjee International Institute of Information Technology, Naya Raipur.",
             "/static/images/iiit-naya-raipur-gate.jpg", "", "", ["IIIT Naya Raipur", "Campus"], 4),
            ("certificates", "Hackathon Judging Round", "Live Team Demo", "Event Photo", "2026",
             "Demonstrating our working prototype live in front of judges and faculty mentors during hackathon evaluation.",
             "/static/images/hackathon-judging-1.jpg", "", "", ["Hackathon", "Pitch"], 5),
            ("certificates", "Mentor Evaluation Session", "Technical Q&A", "Event Photo", "2026",
             "Walkthrough and technical discussion with jury members during the project evaluation round.",
             "/static/images/hackathon-judging-2.jpg", "", "", ["Hackathon", "Mentorship"], 6),
            ("certificates", "Building LifeBridge AI", "Live Coding Session", "Behind the Scenes", "2026",
             "Developing the FastAPI backend and accessibility flows for Bridge AI / LifeBridge AI during a build sprint.",
             "/static/images/coding-lifebridge.jpg", "", "", ["LifeBridge AI", "FastAPI", "Coding"], 7),
            ("certificates", "Campus Showcase Moment", "College Exhibition", "Campus Photo", "2026",
             "Captured during a campus exhibition and creative showcase.",
             "/static/images/campus-poster-frame.jpg", "", "", ["Campus", "Exhibition"], 8),
            ("certificates", "University Campus — Evening", "CSVTU Bhilai", "Campus Photo", "2026",
             "Evening view of Chhattisgarh Swami Vivekanand Technical University campus.",
             "/static/images/csvtu-campus-night.jpg", "", "", ["CSVTU", "Campus"], 9),
            ("certificates", "Lenovo LEAP Challenge 2026", "3rd Position Certificate", "3rd Place", "2026",
             "Replace this image with your real Lenovo LEAP 2026 certificate photo in /admin.",
             "/static/images/award.jpg", "", "", ["Lenovo LEAP", "Winner"], 10),
            ("certificates", "SSIPMT Project Expo", "1st Position Certificate", "1st Place", "2026",
             "Replace this image with your real Project Expo 1st position certificate photo in /admin.",
             "/static/images/award.jpg", "", "", ["Project Expo", "1st Place"], 11),
            ("certificates", "AI Training Certificate", "Artificial Intelligence", "Certificate", "2026",
             "Replace this image with your real AI training certificate photo in /admin.",
             "/static/images/desk.jpg", "", "", ["AI", "Training"], 12),
            ("certificates", "Avishkar Certificate", "Participation Certificate", "Certificate", "2026",
             "Replace this image with your real Avishkar participation certificate photo in /admin.",
             "/static/images/hackathon.jpg", "", "", ["Avishkar", "Innovation"], 13),
            ("certificates", "Arduino, IoT & Raspberry Pi", "Hardware Workshops", "Certificate", "2026",
             "Replace this image with your real Arduino, IoT & Raspberry Pi workshop certificates in /admin.",
             "/static/images/scanner.jpg", "", "", ["Arduino", "IoT", "Raspberry Pi"], 14),
        ]
        cur.executemany(
            """INSERT INTO items (
                section, title, subtitle, badge, date_label, description,
                image_url, live_url, code_url, tags_json, sort_order, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            [(s, t, sub, b, dl, d, img, lv, cd, json.dumps(tg), so, ts) for s, t, sub, b, dl, d, img, lv, cd, tg, so in cert_seed],
        )

    conn.commit()


def init_db() -> None:
    conn = sqlite3.connect(str(DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    init_db_on_conn(conn)
    conn.close()


init_db()


def require_admin(authorization: Optional[str] = Header(default=None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Admin login required")
    token = authorization[7:].strip()
    conn = get_db()
    row = conn.execute("SELECT token FROM sessions WHERE token = ?", (token,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=401, detail="Invalid or expired admin session")
    return token


def serialize_profile(row: sqlite3.Row, include_private: bool = False) -> Dict[str, Any]:
    return {
        "name": row["name"],
        "greeting": row["greeting"],
        "headline": row["headline"],
        "bio": row["bio"],
        "location": row["location"],
        "college": row["college"],
        "email": row["email"],
        "phone": row["phone"] if (include_private or row["show_phone"]) else "",
        "show_phone": bool(row["show_phone"]),
        "linkedin": row["linkedin"],
        "github": row["github"],
        "hackerrank": row["hackerrank"],
        "leetcode": row["leetcode"],
        "photo_url": row["photo_url"],
        "resume_url": row["resume_url"],
        "theme": row["theme"],
        "skills": json.loads(row["skills_json"] or "[]"),
        "certs": json.loads(row["certs_json"] or "[]"),
        "updated_at": row["updated_at"],
    }


def serialize_item(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "section": row["section"],
        "title": row["title"],
        "subtitle": row["subtitle"],
        "badge": row["badge"],
        "date_label": row["date_label"],
        "description": row["description"],
        "image_url": row["image_url"],
        "live_url": row["live_url"],
        "code_url": row["code_url"],
        "tags": json.loads(row["tags_json"] or "[]"),
        "sort_order": row["sort_order"],
    }


# ---- Models ----
class LoginIn(BaseModel):
    password: str


class PasswordChangeIn(BaseModel):
    old_password: str
    new_password: str


class ProfileIn(BaseModel):
    name: str
    greeting: str = ""
    headline: str = ""
    bio: str = ""
    location: str = ""
    college: str = ""
    email: str = ""
    phone: str = ""
    show_phone: bool = False
    linkedin: str = ""
    github: str = ""
    hackerrank: str = ""
    leetcode: str = ""
    photo_url: str = ""
    resume_url: str = ""
    theme: str = "peach"
    skills: List[str] = []
    certs: List[str] = []


class ItemIn(BaseModel):
    section: str
    title: str
    subtitle: str = ""
    badge: str = ""
    date_label: str = ""
    description: str = ""
    image_url: str = ""
    live_url: str = ""
    code_url: str = ""
    tags: List[str] = []
    sort_order: int = 0


# ---- Public Routes ----
@app.get("/api/health")
def health():
    return {"status": "ok", "service": "Smriti Singh Portfolio"}


@app.get("/api/portfolio")
def get_portfolio(authorization: Optional[str] = Header(default=None)):
    is_admin = False
    conn = get_db()
    if authorization and authorization.startswith("Bearer "):
        tok = authorization[7:].strip()
        is_admin = bool(conn.execute("SELECT 1 FROM sessions WHERE token = ?", (tok,)).fetchone())
    prof = conn.execute("SELECT * FROM profile WHERE id = 1").fetchone()
    rows = conn.execute("SELECT * FROM items ORDER BY section, sort_order, id").fetchall()
    conn.close()

    grouped: Dict[str, List[Dict[str, Any]]] = {s: [] for s in ALLOWED_SECTIONS}
    for r in rows:
        if r["section"] in grouped:
            grouped[r["section"]].append(serialize_item(r))

    return {
        "profile": serialize_profile(prof, include_private=is_admin),
        "sections": grouped,
        "is_admin": is_admin,
    }


# ---- Admin Auth Routes ----
@app.post("/api/admin/login")
def admin_login(payload: LoginIn):
    conn = get_db()
    row = conn.execute("SELECT * FROM admin_auth WHERE id = 1").fetchone()
    if hash_pw(payload.password, row["salt"]) != row["password_hash"]:
        conn.close()
        raise HTTPException(status_code=401, detail="Wrong password")
    token = secrets.token_hex(24)
    conn.execute("INSERT INTO sessions (token, created_at) VALUES (?, ?)", (token, now_iso()))
    conn.commit()
    conn.close()
    return {"token": token}


@app.post("/api/admin/logout")
def admin_logout(token: str = Depends(require_admin)):
    conn = get_db()
    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    conn.commit()
    conn.close()
    return {"ok": True}


@app.post("/api/admin/password")
def admin_change_password(payload: PasswordChangeIn, token: str = Depends(require_admin)):
    if len(payload.new_password) < 4:
        raise HTTPException(status_code=400, detail="New password must be at least 4 characters")
    conn = get_db()
    row = conn.execute("SELECT * FROM admin_auth WHERE id = 1").fetchone()
    if hash_pw(payload.old_password, row["salt"]) != row["password_hash"]:
        conn.close()
        raise HTTPException(status_code=401, detail="Current password is incorrect")
    new_salt = secrets.token_hex(8)
    conn.execute(
        "UPDATE admin_auth SET password_hash = ?, salt = ?, updated_at = ? WHERE id = 1",
        (hash_pw(payload.new_password, new_salt), new_salt, now_iso()),
    )
    conn.commit()
    conn.close()
    return {"ok": True}


# ---- Admin CRUD Routes ----
@app.put("/api/admin/profile")
def update_profile(payload: ProfileIn, token: str = Depends(require_admin)):
    theme = payload.theme if payload.theme in ALLOWED_THEMES else DEFAULT_THEME
    conn = get_db()
    conn.execute(
        """UPDATE profile SET
            name=?, greeting=?, headline=?, bio=?, location=?, college=?, email=?, phone=?, show_phone=?,
            linkedin=?, github=?, hackerrank=?, leetcode=?, photo_url=?, resume_url=?, theme=?,
            skills_json=?, certs_json=?, updated_at=?
        WHERE id = 1""",
        (
            payload.name.strip(),
            payload.greeting.strip(),
            payload.headline.strip(),
            payload.bio.strip(),
            payload.location.strip(),
            payload.college.strip(),
            payload.email.strip(),
            payload.phone.strip(),
            1 if payload.show_phone else 0,
            payload.linkedin.strip(),
            payload.github.strip(),
            payload.hackerrank.strip(),
            payload.leetcode.strip(),
            payload.photo_url.strip(),
            payload.resume_url.strip(),
            theme,
            json.dumps([s.strip() for s in payload.skills if s.strip()]),
            json.dumps([c.strip() for c in payload.certs if c.strip()]),
            now_iso(),
        ),
    )
    row = conn.execute("SELECT * FROM profile WHERE id = 1").fetchone()
    conn.commit()
    conn.close()
    return {"profile": serialize_profile(row, include_private=True)}


@app.post("/api/admin/items")
def create_item(payload: ItemIn, token: str = Depends(require_admin)):
    if payload.section not in ALLOWED_SECTIONS:
        raise HTTPException(status_code=400, detail="Invalid section")
    if not payload.title.strip():
        raise HTTPException(status_code=400, detail="Title is required")
    conn = get_db()
    cur = conn.cursor()
    order = payload.sort_order
    if order == 0:
        mx = cur.execute("SELECT COALESCE(MAX(sort_order), 0) FROM items WHERE section = ?", (payload.section,)).fetchone()[0]
        order = int(mx) + 1
    cur.execute(
        """INSERT INTO items (
            section, title, subtitle, badge, date_label, description,
            image_url, live_url, code_url, tags_json, sort_order, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            payload.section, payload.title.strip(), payload.subtitle.strip(), payload.badge.strip(),
            payload.date_label.strip(), payload.description.strip(), payload.image_url.strip(),
            payload.live_url.strip(), payload.code_url.strip(),
            json.dumps([t.strip() for t in payload.tags if t.strip()]), order, now_iso(),
        ),
    )
    new_id = cur.lastrowid
    row = cur.execute("SELECT * FROM items WHERE id = ?", (new_id,)).fetchone()
    conn.commit()
    conn.close()
    return {"item": serialize_item(row)}


@app.put("/api/admin/items/{item_id}")
def update_item(item_id: int, payload: ItemIn, token: str = Depends(require_admin)):
    if payload.section not in ALLOWED_SECTIONS:
        raise HTTPException(status_code=400, detail="Invalid section")
    conn = get_db()
    exists = conn.execute("SELECT id FROM items WHERE id = ?", (item_id,)).fetchone()
    if not exists:
        conn.close()
        raise HTTPException(status_code=404, detail="Item not found")
    conn.execute(
        """UPDATE items SET
            section=?, title=?, subtitle=?, badge=?, date_label=?, description=?,
            image_url=?, live_url=?, code_url=?, tags_json=?, sort_order=?, updated_at=?
        WHERE id = ?""",
        (
            payload.section, payload.title.strip(), payload.subtitle.strip(), payload.badge.strip(),
            payload.date_label.strip(), payload.description.strip(), payload.image_url.strip(),
            payload.live_url.strip(), payload.code_url.strip(),
            json.dumps([t.strip() for t in payload.tags if t.strip()]), payload.sort_order, now_iso(), item_id,
        ),
    )
    row = conn.execute("SELECT * FROM items WHERE id = ?", (item_id,)).fetchone()
    conn.commit()
    conn.close()
    return {"item": serialize_item(row)}


@app.delete("/api/admin/items/{item_id}")
def delete_item(item_id: int, token: str = Depends(require_admin)):
    conn = get_db()
    conn.execute("DELETE FROM items WHERE id = ?", (item_id,))
    conn.commit()
    conn.close()
    return {"ok": True}


@app.post("/api/admin/upload")
async def upload_photo(file: UploadFile = File(...), token: str = Depends(require_admin)):
    ext = Path(file.filename or "photo.jpg").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(status_code=400, detail="Upload a JPG, PNG, WEBP, or GIF image")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image too large (max 12 MB)")
    fname = f"upload_{uuid.uuid4().hex[:10]}{ext}"
    dest = UPLOAD_DIR / fname
    dest.write_bytes(data)
    return {"url": f"/static/uploads/{fname}", "filename": fname, "bytes": len(data)}


@app.get("/api/admin/images")
def list_images(token: str = Depends(require_admin)):
    results: List[Dict[str, Any]] = []
    images_dir = STATIC_DIR / "images"
    for folder, prefix, source in ((UPLOAD_DIR, "/static/uploads/", "uploads"), (images_dir, "/static/images/", "images")):
        if not folder.exists():
            continue
        files = sorted(
            [f for f in folder.iterdir() if f.is_file() and f.suffix.lower() in ALLOWED_IMAGE_EXTS],
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )
        for f in files:
            st = f.stat()
            results.append({
                "name": f.name,
                "url": f"{prefix}{f.name}",
                "source": source,
                "bytes": st.st_size,
            })
    return {"images": results}


class BackupImportIn(BaseModel):
    profile: Optional[Dict[str, Any]] = None
    items: Optional[List[Dict[str, Any]]] = None


@app.post("/api/admin/import")
def import_backup(payload: BackupImportIn, token: str = Depends(require_admin)):
    conn = get_db()
    cur = conn.cursor()
    ts = now_iso()
    if payload.profile:
        p = payload.profile
        theme = p.get("theme", DEFAULT_THEME)
        if theme not in ALLOWED_THEMES:
            theme = DEFAULT_THEME
        cur.execute(
            """UPDATE profile SET
                name=?, greeting=?, headline=?, bio=?, location=?, college=?, email=?, phone=?, show_phone=?,
                linkedin=?, github=?, hackerrank=?, leetcode=?, photo_url=?, resume_url=?, theme=?,
                skills_json=?, certs_json=?, updated_at=?
            WHERE id = 1""",
            (
                str(p.get("name", "Smriti Singh")).strip(),
                str(p.get("greeting", "")).strip(),
                str(p.get("headline", "")).strip(),
                str(p.get("bio", "")).strip(),
                str(p.get("location", "")).strip(),
                str(p.get("college", "")).strip(),
                str(p.get("email", "")).strip(),
                str(p.get("phone", "")).strip(),
                1 if p.get("show_phone") else 0,
                str(p.get("linkedin", "")).strip(),
                str(p.get("github", "")).strip(),
                str(p.get("hackerrank", "")).strip(),
                str(p.get("leetcode", "")).strip(),
                str(p.get("photo_url", "")).strip(),
                str(p.get("resume_url", "")).strip(),
                theme,
                json.dumps([str(s).strip() for s in (p.get("skills") or []) if str(s).strip()]),
                json.dumps([str(c).strip() for c in (p.get("certs") or []) if str(c).strip()]),
                ts,
            ),
        )
    if payload.items is not None:
        valid_items = [it for it in payload.items if isinstance(it, dict) and it.get("section") in ALLOWED_SECTIONS and str(it.get("title", "")).strip()]
        cur.execute("DELETE FROM items")
        for idx, it in enumerate(valid_items, start=1):
            cur.execute(
                """INSERT INTO items (
                    section, title, subtitle, badge, date_label, description,
                    image_url, live_url, code_url, tags_json, sort_order, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    it["section"],
                    str(it.get("title", "")).strip(),
                    str(it.get("subtitle", "")).strip(),
                    str(it.get("badge", "")).strip(),
                    str(it.get("date_label", "")).strip(),
                    str(it.get("description", "")).strip(),
                    str(it.get("image_url", "")).strip(),
                    str(it.get("live_url", "")).strip(),
                    str(it.get("code_url", "")).strip(),
                    json.dumps([str(t).strip() for t in (it.get("tags") or []) if str(t).strip()]),
                    int(it.get("sort_order") or idx),
                    ts,
                ),
            )
    conn.commit()
    conn.close()
    return {"ok": True}


@app.get("/api/admin/export")
def export_backup(token: str = Depends(require_admin)):
    conn = get_db()
    prof = conn.execute("SELECT * FROM profile WHERE id = 1").fetchone()
    rows = conn.execute("SELECT * FROM items ORDER BY section, sort_order, id").fetchall()
    conn.close()
    return JSONResponse(
        content={
            "exported_at": now_iso(),
            "profile": serialize_profile(prof, include_private=True),
            "items": [serialize_item(r) for r in rows],
        },
        headers={"Content-Disposition": 'attachment; filename="smriti_portfolio_backup.json"'},
    )


@app.middleware("http")
async def no_cache_html(request, call_next):
    resp = await call_next(request)
    if request.url.path == "/" or request.url.path.endswith((".html", ".js", ".css")):
        resp.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    return resp


@app.get("/")
def serve_index():
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/admin")
def serve_admin():
    return FileResponse(str(STATIC_DIR / "index.html"))


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8050"))
    print(f"\n  Smriti Singh Portfolio running at http://127.0.0.1:{port}\n")
    uvicorn.run(app, host="127.0.0.1", port=port)
