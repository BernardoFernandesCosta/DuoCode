import os
import secrets
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests

from database import get_db, sync_user_hearts

router = APIRouter(prefix="/auth", tags=["auth"])

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")


class GoogleLoginRequest(BaseModel):
    credential: str


class DemoLoginRequest(BaseModel):
    name: str
    email: str


def get_current_user(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Faça login para continuar.")

    token = authorization.removeprefix("Bearer ").strip()
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT u.* FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()

        if not row:
            raise HTTPException(status_code=401, detail="Sessão expirada ou inválida.")

        hearts = sync_user_hearts(conn, row["id"])
        user = dict(row)
        user["hearts"] = hearts
        return user


def _create_session_for_user(conn, google_sub: str | None, email: str, name: str, avatar_url: str | None):
    existing = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    if existing:
        conn.execute(
            "UPDATE users SET name = ?, avatar_url = COALESCE(?, avatar_url), google_sub = COALESCE(?, google_sub) WHERE id = ?",
            (name, avatar_url, google_sub, existing["id"]),
        )
        user_id = existing["id"]
    else:
        cur = conn.execute(
            "INSERT INTO users (google_sub, email, name, avatar_url) VALUES (?, ?, ?, ?)",
            (google_sub, email, name, avatar_url),
        )
        user_id = cur.lastrowid

    token = secrets.token_urlsafe(32)
    conn.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, user_id))

    user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    hearts = sync_user_hearts(conn, user_id)

    return {
        "token": token,
        "user": {
            "id": user_row["id"],
            "name": user_row["name"],
            "email": user_row["email"],
            "avatar_url": user_row["avatar_url"],
            "xp": user_row["xp"],
            "hearts": hearts,
        },
    }


@router.post("/google")
def login_with_google(payload: GoogleLoginRequest):
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=500,
            detail="GOOGLE_CLIENT_ID não configurado no backend.",
        )

    try:
        idinfo = id_token.verify_oauth2_token(
            payload.credential,
            google_requests.Request(),
            GOOGLE_CLIENT_ID,
        )
    except ValueError:
        raise HTTPException(status_code=401, detail="Token do Google inválido.")

    email = idinfo.get("email")
    name = idinfo.get("name") or email.split("@")[0]
    avatar_url = idinfo.get("picture")
    google_sub = idinfo.get("sub")

    if not email:
        raise HTTPException(status_code=400, detail="Conta Google sem e-mail.")

    with get_db() as conn:
        return _create_session_for_user(conn, google_sub, email, name, avatar_url)


@router.post("/demo")
def login_demo(payload: DemoLoginRequest):
    email = payload.email.strip().lower()
    name = payload.name.strip() or "Estudante DuoCode"
    if "@" not in email:
        raise HTTPException(status_code=422, detail="Informe um e-mail válido.")

    with get_db() as conn:
        return _create_session_for_user(conn, None, email, name, None)


@router.get("/me")
def get_me(user: dict = Depends(get_current_user)):
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "avatar_url": user["avatar_url"],
        "xp": user["xp"],
        "hearts": user["hearts"],
    }


@router.post("/logout")
def logout(authorization: str | None = Header(default=None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.removeprefix("Bearer ").strip()
        with get_db() as conn:
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    return {"status": "ok"}