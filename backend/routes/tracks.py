import json
import random
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from auth import get_current_user
from database import MAX_LIVES, REGENERATION_MINUTES, get_db, sync_user_hearts

router = APIRouter(tags=["tracks"])

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "exercises.json"
EXECUTION_TIMEOUT_SECONDS = 1.5
REVIEW_SESSIONS: dict[str, dict] = {}


class SubmitExerciseRequest(BaseModel):
    answer: str | None = None
    code: str | None = None


class ReviewAnswerRequest(BaseModel):
    session_id: str
    exercise_id: str
    answer: str


def _load_catalog() -> dict:
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def _format_friendly_error(stderr: str) -> str:
    if "SyntaxError" in stderr:
        return "Erro de sintaxe: verifique dois-pontos (:), parênteses ou aspas."
    if "IndentationError" in stderr:
        return "Erro de indentação: verifique os espaços no início das linhas."
    if "NameError" in stderr:
        return "Erro de nome: variável ou função não definida."
    if "TypeError" in stderr:
        return "Erro de tipo: operação entre tipos incompatíveis."
    if "ZeroDivisionError" in stderr:
        return "Erro matemático: divisão por zero."
    if "ValueError" in stderr:
        return "Erro de valor: não foi possível converter o valor informado."
    last_line = stderr.strip().splitlines()[-1] if stderr.strip() else ""
    return f"Erro ao executar o código: {last_line}"


def _sanitize_exercise(ex: dict) -> dict:
    base = {
        "id": ex["id"],
        "track_id": ex["track_id"],
        "type": ex["type"],
        "question": ex["question"],
    }
    if ex["type"] == "multiple_choice":
        base["options"] = ex["options"]
    else:
        base["title"] = ex.get("title", "Desafio de Código")
        base["starter_code"] = ex.get("starter_code", "# Escreva seu código\n")
    return base


def _consume_user_life(conn, user_id: int) -> dict:
    hearts = sync_user_hearts(conn, user_id)
    new_lives = max(0, hearts["lives"] - 1)
    next_regen = hearts["next_regeneration_at"]
    if next_regen is None:
        next_regen = (
            datetime.now(timezone.utc) + timedelta(minutes=REGENERATION_MINUTES)
        ).isoformat()
    conn.execute(
        "UPDATE users SET lives = ?, next_regeneration_at = ? WHERE id = ?",
        (new_lives, next_regen, user_id),
    )
    return sync_user_hearts(conn, user_id)


@router.get("/tracks")
def list_tracks(user: dict = Depends(get_current_user)):
    catalog = _load_catalog()
    exercises = catalog["exercises"]

    with get_db() as conn:
        rows = conn.execute(
            "SELECT track_id, exercise_id FROM user_progress WHERE user_id = ? AND completed = 1",
            (user["id"],),
        ).fetchall()

    completed_by_track: dict[str, set[str]] = {}
    for r in rows:
        completed_by_track.setdefault(r["track_id"], set()).add(r["exercise_id"])

    tracks_out = []
    for track in catalog["tracks"]:
        tid = track["id"]
        track_exs = [e for e in exercises if e["track_id"] == tid]
        total = len(track_exs)
        done = len(completed_by_track.get(tid, set()))
        tracks_out.append(
            {
                **track,
                "total_exercises": total,
                "completed_exercises": done,
                "progress_percent": round((done / total) * 100) if total else 0,
            }
        )

    return {
        "tracks": tracks_out,
        "total_completed": sum(t["completed_exercises"] for t in tracks_out),
        "total_exercises": len(exercises),
    }


@router.get("/tracks/{track_id}/session")
def get_random_track_session(
    track_id: str,
    count: int = 5,
    user: dict = Depends(get_current_user),
):
    if user["hearts"]["lives"] <= 0:
        raise HTTPException(
            status_code=403,
            detail="Você está sem vidas! Faça uma revisão para recuperar uma vida.",
        )

    catalog = _load_catalog()
    track = next((t for t in catalog["tracks"] if t["id"] == track_id), None)
    if not track:
        raise HTTPException(status_code=404, detail="Trilha não encontrada.")

    pool = [e for e in catalog["exercises"] if e["track_id"] == track_id]
    if not pool:
        raise HTTPException(status_code=400, detail="Trilha sem exercícios.")

    with get_db() as conn:
        done_rows = conn.execute(
            "SELECT exercise_id FROM user_progress WHERE user_id = ? AND track_id = ? AND completed = 1",
            (user["id"], track_id),
        ).fetchall()
    done_ids = {r["exercise_id"] for r in done_rows}

    uncompleted = [e for e in pool if e["id"] not in done_ids]
    completed = [e for e in pool if e["id"] in done_ids]

    # Prioriza questões inéditas da trilha e mistura múltipla escolha + código aleatoriamente
    chosen = []
    if len(uncompleted) >= count:
        chosen = random.sample(uncompleted, count)
    else:
        chosen = list(uncompleted)
        remaining = count - len(chosen)
        if completed and remaining > 0:
            chosen.extend(random.sample(completed, min(remaining, len(completed))))

    random.shuffle(chosen)

    return {
        "track": track,
        "exercises": [_sanitize_exercise(ex) for ex in chosen],
        "hearts": user["hearts"],
    }


@router.post("/exercises/{exercise_id}/submit")
def submit_exercise(
    exercise_id: str,
    payload: SubmitExerciseRequest,
    user: dict = Depends(get_current_user),
):
    if user["hearts"]["lives"] <= 0:
        raise HTTPException(
            status_code=403,
            detail="Você está sem vidas! Faça uma revisão para recuperar uma vida.",
        )

    catalog = _load_catalog()
    ex = next((e for e in catalog["exercises"] if e["id"] == exercise_id), None)
    if not ex:
        raise HTTPException(status_code=404, detail="Exercício não encontrado.")

    is_correct = False
    correct_answer_text = None
    output = ""
    error_msg = None
    passed_tests = None
    total_tests = None

    if ex["type"] == "multiple_choice":
        if not payload.answer:
            raise HTTPException(status_code=422, detail="Selecione uma alternativa.")
        answer = payload.answer.strip().upper()
        valid_ids = [opt["id"] for opt in ex["options"]]
        if answer not in valid_ids:
            raise HTTPException(status_code=422, detail="Alternativa inválida.")

        correct_id = ex["correct_answer"]
        correct_opt = next(o for o in ex["options"] if o["id"] == correct_id)
        correct_answer_text = correct_opt["text"]
        is_correct = answer == correct_id

    elif ex["type"] == "code":
        code = payload.code or ""
        test_cases = ex["test_cases"]
        total_tests = len(test_cases)
        passed_tests = 0

        if not code.strip():
            error_msg = "Digite algum código antes de executar."
        else:
            for tc in test_cases:
                try:
                    res = subprocess.run(
                        [sys.executable, "-c", code],
                        input=tc.get("input", ""),
                        capture_output=True,
                        text=True,
                        timeout=EXECUTION_TIMEOUT_SECONDS,
                    )
                except subprocess.TimeoutExpired:
                    error_msg = "Tempo limite excedido (mais de 1.5s). Verifique laços infinitos."
                    break

                if res.returncode != 0:
                    output = res.stdout.strip()
                    error_msg = _format_friendly_error(res.stderr)
                    break

                output = res.stdout.strip()
                if output == tc["expected_output"].strip():
                    passed_tests += 1

            if error_msg is None:
                is_correct = passed_tests == total_tests
                if not is_correct:
                    error_msg = (
                        f"Seu código passou em {passed_tests} de {total_tests} testes. "
                        "Revise a lógica e tente novamente."
                    )

    xp_gained = 0
    with get_db() as conn:
        prev = conn.execute(
            "SELECT completed FROM user_progress WHERE user_id = ? AND exercise_id = ?",
            (user["id"], exercise_id),
        ).fetchone()

        if is_correct:
            if not prev or prev["completed"] == 0:
                xp_gained = 15 if ex["type"] == "code" else 10
                conn.execute(
                    "UPDATE users SET xp = xp + ? WHERE id = ?",
                    (xp_gained, user["id"]),
                )
            conn.execute(
                """
                INSERT INTO user_progress (user_id, exercise_id, track_id, exercise_type, completed, attempts)
                VALUES (?, ?, ?, ?, 1, 1)
                ON CONFLICT(user_id, exercise_id) DO UPDATE SET
                    completed = 1,
                    attempts = attempts + 1,
                    updated_at = CURRENT_TIMESTAMP
                """,
                (user["id"], exercise_id, ex["track_id"], ex["type"]),
            )
            hearts = sync_user_hearts(conn, user["id"])
        else:
            conn.execute(
                """
                INSERT INTO user_progress (user_id, exercise_id, track_id, exercise_type, completed, attempts)
                VALUES (?, ?, ?, ?, 0, 1)
                ON CONFLICT(user_id, exercise_id) DO UPDATE SET
                    attempts = attempts + 1,
                    updated_at = CURRENT_TIMESTAMP
                """,
                (user["id"], exercise_id, ex["track_id"], ex["type"]),
            )
            hearts = _consume_user_life(conn, user["id"])

        new_xp = conn.execute(
            "SELECT xp FROM users WHERE id = ?", (user["id"],)
        ).fetchone()["xp"]

    return {
        "is_correct": is_correct,
        "correct_answer": correct_answer_text,
        "output": output,
        "error": error_msg,
        "passed_tests": passed_tests,
        "total_tests": total_tests,
        "xp_gained": xp_gained,
        "total_xp": new_xp,
        "hearts": hearts,
    }


@router.get("/review/session")
def start_review(user: dict = Depends(get_current_user)):
    catalog = _load_catalog()
    mc_pool = [e for e in catalog["exercises"] if e["type"] == "multiple_choice"]
    selected = random.sample(mc_pool, min(3, len(mc_pool)))
    session_id = str(random.randint(100000, 999999))

    REVIEW_SESSIONS[session_id] = {
        "user_id": user["id"],
        "exercise_ids": [e["id"] for e in selected],
        "answered": [],
        "completed": False,
        "rewarded": False,
    }

    return {
        "session_id": session_id,
        "exercises": [_sanitize_exercise(e) for e in selected],
    }


@router.post("/review/validate")
def validate_review(payload: ReviewAnswerRequest, user: dict = Depends(get_current_user)):
    session = REVIEW_SESSIONS.get(payload.session_id)
    if not session or session["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Sessão de revisão não encontrada.")
    if payload.exercise_id not in session["exercise_ids"]:
        raise HTTPException(status_code=403, detail="Questão não pertence a esta revisão.")

    catalog = _load_catalog()
    ex = next((e for e in catalog["exercises"] if e["id"] == payload.exercise_id), None)
    if not ex:
        raise HTTPException(status_code=404, detail="Questão não encontrada.")

    is_correct = payload.answer.strip().upper() == ex["correct_answer"]
    if is_correct and payload.exercise_id not in session["answered"]:
        session["answered"].append(payload.exercise_id)

    if len(session["answered"]) >= len(session["exercise_ids"]):
        session["completed"] = True

    hearts = user["hearts"]
    if session["completed"] and not session["rewarded"]:
        session["rewarded"] = True
        with get_db() as conn:
            current = sync_user_hearts(conn, user["id"])
            new_lives = min(MAX_LIVES, current["lives"] + 1)
            next_regen = None if new_lives >= MAX_LIVES else current["next_regeneration_at"]
            conn.execute(
                "UPDATE users SET lives = ?, next_regeneration_at = ? WHERE id = ?",
                (new_lives, next_regen, user["id"]),
            )
            hearts = sync_user_hearts(conn, user["id"])

    return {
        "is_correct": is_correct,
        "completed": session["completed"],
        "hearts": hearts,
    }