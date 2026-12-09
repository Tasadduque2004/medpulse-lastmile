from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.assistant import ask_prevention_assistant
from app.engine import evaluate_network
from app.models import (
    AssistantQuery,
    RestockRequest,
    RiskLevel,
    SimulationParams,
    TransferRequest,
)
from app.storage import InventoryRepository

app = FastAPI(
    title="MedPulse AI - Last-Mile Medicine Stockout Prevention",
    version="1.0.0",
)

repo = InventoryRepository()


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/", include_in_schema=False)
async def serve_frontend():
    return FileResponse("static/index.html")


@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "storage_backend": repo.backend_mode}


@app.post("/api/dashboard")
async def get_dashboard(sim: SimulationParams):
    items = repo.list_items()
    assessments = evaluate_network(items, sim)
    critical_count = sum(1 for a in assessments if a.risk_level == RiskLevel.CRITICAL)
    warning_count = sum(1 for a in assessments if a.risk_level == RiskLevel.WARNING)
    healthy_count = sum(1 for a in assessments if a.risk_level == RiskLevel.HEALTHY)
    cold_chain_at_risk = sum(
        1 for a in assessments if a.item.cold_chain_required and a.risk_level != RiskLevel.HEALTHY
    )

    return {
        "storage_backend": repo.backend_mode,
        "summary": {
            "total_tracked": len(assessments),
            "critical": critical_count,
            "warning": warning_count,
            "healthy": healthy_count,
            "cold_chain_at_risk": cold_chain_at_risk,
        },
        "assessments": [a.model_dump() for a in assessments],
        "audit_logs": repo.list_logs(),
    }


@app.post("/api/transfer")
async def execute_transfer(req: TransferRequest):
    ok, msg = repo.transfer_stock(
        req.from_id, req.to_id, req.quantity, req.requested_by_persona.value
    )
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"message": msg}


@app.post("/api/restock")
async def execute_restock(req: RestockRequest):
    ok, msg = repo.restock_item(
        req.item_id, req.quantity, req.requested_by_persona.value
    )
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"message": msg}


@app.post("/api/assistant")
async def query_assistant(payload: AssistantQuery):
    items = repo.list_items()
    assessments = evaluate_network(items, payload.simulation)
    result = await ask_prevention_assistant(payload.message, payload.persona, assessments)
    return result