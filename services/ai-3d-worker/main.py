import os
from typing import Literal
from uuid import uuid4

import uvicorn
from fastapi import FastAPI
from pydantic import BaseModel, HttpUrl

# Where finished models are published. Override per environment.
OUTPUT_BASE_URL = os.environ.get(
    "GLB_OUTPUT_BASE_URL", "https://example.com/output"
).rstrip("/")

app = FastAPI(title="AI 3D Worker")


class Generate3DRequest(BaseModel):
    # HttpUrl rejects anything that is not a well-formed http(s) URL.
    product_image_url: HttpUrl


class Generate3DResponse(BaseModel):
    task_id: str
    task_status: Literal["processing", "completed", "failed"]
    glb_output_url: str


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/generate-3d", response_model=Generate3DResponse)
def generate_3d(request: Generate3DRequest) -> Generate3DResponse:
    # Stub: no model is generated yet. The output URL is derived from a fresh
    # task id, never from the caller-supplied image URL.
    task_id = uuid4().hex
    return Generate3DResponse(
        task_id=task_id,
        task_status="processing",
        glb_output_url=f"{OUTPUT_BASE_URL}/{task_id}.glb",
    )


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "8000")))
