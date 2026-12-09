from typing import Optional
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.assistant import ask_prevention_assistant
from app.auth import AuthAndBackupService
from app.engine import evaluate_network
from app.models import (
    AssistantQuery,
    AuthRequest,
    RestockRequest,
    RiskLevel,
    SimulationParams,
    TransferRequest,
)
from app.storage import InventoryRepository

app = FastAPI(
    title="MedPulse AI - Last-Mile Medicine Stockout Prevention",
    version="1.1.0",
)

repo = InventoryRepository()
auth_service = AuthAndBackupService(repo)


def _extract_user(authorization: Optional[str]) -> Optional[dict]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    return auth_service.verify_token(token)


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


@app.post("/api/auth/register")
async def register_user(req: AuthRequest):
    ok, res = auth_service.register(req.email, req.password, req.clinic_label or "Health Node")
    if not ok:
        raise HTTPException(status_code=400, detail=res["detail"])
    return res


@app.post("/api/auth/login")
async def login_user(req: AuthRequest):
    ok, res = auth_service.login(req.email, req.password)
    if not ok:
        raise HTTPException(status_code=401, detail=res["detail"])
    return res


@app.get("/api/auth/me")
async def current_user(authorization: Optional[str] = Header(default=None)):
    user = _extract_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    backup = auth_service.get_backup_meta(user["email"])
    return {
        "email": user["email"],
        "clinic_label": user["clinic_label"],
        "last_backup": backup.get("updated_at") if backup else None,
    }


@app.post("/api/backup/save")
async def save_cloud_backup(authorization: Optional[str] = Header(default=None)):
    user = _extract_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Please sign in with your email to enable cloud backup.")
    return auth_service.save_backup(user["email"])


@app.post("/api/backup/restore")
async def restore_cloud_backup(authorization: Optional[str] = Header(default=None)):
    user = _extract_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Please sign in with your email to restore cloud backup.")
    ok, res = auth_service.restore_backup(user["email"])
    if not ok:
        raise HTTPException(status_code=404, detail=res["detail"])
    return res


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
async def execute_transfer(req: TransferRequest, authorization: Optional[str] = Header(default=None)):
    user = _extract_user(authorization)
    actor = f"{req.requested_by_persona.value} ({user['email']})" if user else req.requested_by_persona.value
    ok, msg = repo.transfer_stock(req.from_id, req.to_id, req.quantity, actor)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    backup_info = auth_service.save_backup(user["email"]) if user else None
    return {"message": msg, "backup_synced": bool(backup_info), "last_backup": backup_info["updated_at"] if backup_info else None}


@app.post("/api/restock")
async def execute_restock(req: RestockRequest, authorization: Optional[str] = Header(default=None)):
    user = _extract_user(authorization)
    actor = f"{req.requested_by_persona.value} ({user['email']})" if user else req.requested_by_persona.value
    ok, msg = repo.restock_item(req.item_id, req.quantity, actor)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    backup_info = auth_service.save_backup(user["email"]) if user else None
    return {"message": msg, "backup_synced": bool(backup_info), "last_backup": backup_info["updated_at"] if backup_info else None}


@app.post("/api/assistant")
async def query_assistant(payload: AssistantQuery):
    items = repo.list_items()
    assessments = evaluate_network(items, payload.simulation)
    return await ask_prevention_assistant(payload.message, payload.persona, assessments)