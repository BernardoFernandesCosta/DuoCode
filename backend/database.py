import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA_DIR / "duocode.db"

MAX_LIVES = 5
REGENERATION_MINUTES = 30


@contextmanager
def get_db():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                google_sub TEXT UNIQUE,
                email TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                avatar_url TEXT,
                xp INTEGER NOT NULL DEFAULT 0,
                lives INTEGER NOT NULL DEFAULT 5,
                next_regeneration_at TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS user_progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                exercise_id TEXT NOT NULL,
                track_id TEXT NOT NULL,
                exercise_type TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 1,
                attempts INTEGER NOT NULL DEFAULT 1,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, exercise_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )


def sync_user_hearts(conn, user_id: int) -> dict:
    row = conn.execute(
        "SELECT lives, next_regeneration_at FROM users WHERE id = ?",
        (user_id,),
    ).fetchone()

    lives = row["lives"]
    next_regen = row["next_regeneration_at"]
    now = datetime.now(timezone.utc)

    if next_regen is not None:
        next_time = datetime.fromisoformat(next_regen)
        while lives < MAX_LIVES and now >= next_time:
            lives += 1
            next_time += timedelta(minutes=REGENERATION_MINUTES)

        if lives >= MAX_LIVES:
            lives = MAX_LIVES
            next_regen = None
        else:
            next_regen = next_time.isoformat()

        conn.execute(
            "UPDATE users SET lives = ?, next_regeneration_at = ? WHERE id = ?",
            (lives, next_regen, user_id),
        )

    seconds_remaining = 0
    if next_regen is not None:
        seconds_remaining = max(
            0, int((datetime.fromisoformat(next_regen) - now).total_seconds())
        )

    return {
        "lives": lives,
        "max_lives": MAX_LIVES,
        "is_blocked": lives <= 0,
        "next_regeneration_at": next_regen,
        "next_regeneration_seconds": seconds_remaining,
    }