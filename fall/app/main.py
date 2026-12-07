from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI
from pydantic import BaseModel, Field
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from app.config import load_config
from app.imu_model import RuntimeImuPredictor
from app.pipeline import FallMonitorPipeline

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

ROOT = Path(__file__).resolve().parents[1]
WEB_DIR = ROOT / "web"

config = load_config()
pipeline = FallMonitorPipeline(config)
imu_predictor = RuntimeImuPredictor()

app = FastAPI(title="ElderGuard Fall Risk Server", version="0.1.0")
app.mount("/static", StaticFiles(directory=WEB_DIR), name="static")
app.mount("/events", StaticFiles(directory=config.events.data_dir), name="events")


class ImuPredictRequest(BaseModel):
    samples: list[dict] = Field(min_length=1, max_length=240)
    windowSize: int = Field(default=120, ge=20, le=240)


@app.on_event("startup")
def startup() -> None:
    imu_predictor.load()
    pipeline.start()


@app.on_event("shutdown")
def shutdown() -> None:
    pipeline.close()


@app.get("/")
def index() -> FileResponse:
    return FileResponse(WEB_DIR / "index.html")


@app.get("/api/status")
def status():
    return pipeline.status()


@app.get("/api/events")
def events(limit: int = 30):
    return {"items": pipeline.events.recent(limit)}


@app.post("/api/imu/predict")
def predict_imu(payload: ImuPredictRequest):
    return imu_predictor.predict(payload.samples, payload.windowSize)


@app.post("/api/start")
def start():
    pipeline.start()
    return {"ok": True, "status": pipeline.status()}


@app.post("/api/stop")
def stop():
    pipeline.stop()
    return {"ok": True, "status": pipeline.status()}


@app.get("/stream.mjpg")
async def stream():
    return StreamingResponse(
        pipeline.mjpeg_stream(),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )
