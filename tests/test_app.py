from fastapi.testclient import TestClient
from app.engine import calculate_item_risk, evaluate_network
from app.main import app
from app.models import ClinicMedicine, RiskLevel, SimulationParams

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"


def test_critical_stockout_detection_and_cold_chain_simulation():
    item = ClinicMedicine(
        id="test-1",
        clinic_name="Test PHC",
        district="TestDist",
        distance_km_from_hub=60.0,
        medicine_name="Insulin Glargine",
        category="Chronic Care",
        cold_chain_required=True,
        current_stock=20,
        daily_consumption=10.0,
        lead_time_days=4.0,
        safety_stock=15,
    )
    res = calculate_item_risk(item, SimulationParams(demand_multiplier=1.0, cold_chain_disruption=True))
    assert res.risk_level == RiskLevel.CRITICAL
    assert res.adjusted_daily_burn == 12.5
    assert res.days_of_stock_remaining < 2.0


def test_smart_peer_redistribution_matching():
    low = ClinicMedicine(
        id="low-1",
        clinic_name="Low PHC",
        district="A",
        distance_km_from_hub=70,
        medicine_name="ORS",
        category="Pediatric",
        current_stock=10,
        daily_consumption=10.0,
        lead_time_days=4.0,
        safety_stock=15,
    )
    surplus = ClinicMedicine(
        id="hub-1",
        clinic_name="Surplus Hub",
        district="B",
        distance_km_from_hub=10,
        medicine_name="ORS",
        category="Pediatric",
        current_stock=500,
        daily_consumption=10.0,
        lead_time_days=2.0,
        safety_stock=20,
    )
    assessments = evaluate_network([low, surplus], SimulationParams())
    assert assessments[0].item.id == "low-1"
    assert assessments[0].suggested_donor_id == "hub-1"
    assert assessments[0].suggested_transfer_qty > 0


def test_email_auth_and_cloud_backup_restore():
    # Register a new clinic user
    reg = client.post(
        "/api/auth/register",
        json={"email": "clinic.test@medpulse.in", "password": "StrongPass123", "clinic_label": "Test PHC"},
    )
    assert reg.status_code == 200
    token = reg.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Unauthenticated backup must fail
    unauth = client.post("/api/backup/save")
    assert unauth.status_code == 401

    # Save backup while authenticated
    save_resp = client.post("/api/backup/save", headers=headers)
    assert save_resp.status_code == 200
    assert save_resp.json()["item_count"] >= 5

    # Restore backup while authenticated
    restore_resp = client.post("/api/backup/restore", headers=headers)
    assert restore_resp.status_code == 200


def test_api_dashboard_transfer_and_assistant():
    dash = client.post("/api/dashboard", json={"demand_multiplier": 1.0, "lead_time_delay_days": 0, "cold_chain_disruption": False})
    assert dash.status_code == 200
    data = dash.json()
    assert data["summary"]["critical"] >= 1

    transfer = client.post(
        "/api/transfer",
        json={
            "from_id": "chc-sitapur-insulin",
            "to_id": "phc-rampur-insulin",
            "quantity": 10,
            "requested_by_persona": "state_coordinator",
        },
    )
    assert transfer.status_code == 200

    assist = client.post(
        "/api/assistant",
        json={
            "message": "Check cold-chain status",
            "persona": "cold_chain_officer",
            "simulation": {"demand_multiplier": 1.0, "lead_time_delay_days": 0, "cold_chain_disruption": False},
        },
    )
    assert assist.status_code == 200
    assert "Cold-Chain" in assist.json()["reply"]