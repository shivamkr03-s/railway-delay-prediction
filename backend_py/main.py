from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware

try:
    from .models import get_session_factory
    from .delay_model import train_and_compare_models
except ImportError:
    from models import get_session_factory
    from delay_model import train_and_compare_models

app = FastAPI(title="TrackSense – Sonpur Division API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
SessionLocal = get_session_factory()


@app.get("/api/health")
def health():
    return {"ok": True, "service": "tracksense-python-fastapi"}


@app.get("/api/model/benchmark")
def model_benchmark():
    return train_and_compare_models()


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    await ws.send_json({"type": "connected", "payload": {"engine": "fastapi-ws"}})
    try:
        while True:
            _ = await ws.receive_text()
    except Exception:
        pass
