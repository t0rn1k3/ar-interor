from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import uvicorn

app = FastAPI()

class Generate3DRequest(BaseModel):
    product_image_url: str

class Generate3DResponse(BaseModel):
    task_status: str
    glb_output_url: str

@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.post("/generate-3d", response_model=Generate3DResponse)
def generate_3d(request: Generate3DRequest):
    # Placeholder logic for generating 3D model
    task_status = "processing"
    glb_output_url = f"https://example.com/output/{request.product_image_url}.glb"
    return Generate3DResponse(task_status=task_status, glb_output_url=glb_output_url)

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
