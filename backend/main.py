from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from auth import router as auth_router
from database import init_db
from routes.tracks import router as tracks_router

init_db()

app = FastAPI(title="DuoCode API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(tracks_router)


@app.get("/healthcheck")
def healthcheck():
    return {"status": "ok", "message": "Servico funcionando"}