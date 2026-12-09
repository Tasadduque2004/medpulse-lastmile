import base64
import json
import os
from datetime import datetime, timezone
from typing import Dict, List, Tuple
from app.models import ClinicMedicine

SEED_DATA: List[dict] = [
    {
        "id": "phc-rampur-insulin",
        "clinic_name": "Rampur Rural PHC",
        "district": "Barabanki",
        "distance_km_from_hub": 68.0,
        "medicine_name": "Insulin Glargine",
        "category": "Chronic Care",
        "cold_chain_required": True,
        "current_stock": 22,
        "daily_consumption": 11.0,
        "lead_time_days": 4.0,
        "safety_stock": 20,
        "unit": "vials",
    },
    {
        "id": "chc-sitapur-insulin",
        "clinic_name": "Sitapur District Hub",
        "district": "Sitapur",
        "distance_km_from_hub": 12.0,
        "medicine_name": "Insulin Glargine",
        "category": "Chronic Care",
        "cold_chain_required": True,
        "current_stock": 240,
        "daily_consumption": 12.0,
        "lead_time_days": 2.0,
        "safety_stock": 30,
        "unit": "vials",
    },
    {
        "id": "phc-kheri-oxytocin",
        "clinic_name": "Lakhimpur Last-Mile Subcenter",
        "district": "Kheri",
        "distance_km_from_hub": 94.0,
        "medicine_name": "Oxytocin Injection",
        "category": "Maternal Health",
        "cold_chain_required": True,
        "current_stock": 18,
        "daily_consumption": 7.5,
        "lead_time_days": 5.0,
        "safety_stock": 18,
        "unit": "ampoules",
    },
    {
        "id": "chc-lucknow-oxytocin",
        "clinic_name": "Bakshi Ka Talab CHC",
        "district": "Lucknow",
        "distance_km_from_hub": 18.0,
        "medicine_name": "Oxytocin Injection",
        "category": "Maternal Health",
        "cold_chain_required": True,
        "current_stock": 190,
        "daily_consumption": 8.0,
        "lead_time_days": 2.0,
        "safety_stock": 24,
        "unit": "ampoules",
    },
    {
        "id": "phc-bahraich-ors",
        "clinic_name": "Nanpara Flood-Belt PHC",
        "district": "Bahraich",
        "distance_km_from_hub": 85.0,
        "medicine_name": "ORS Sachets (WHO Formula)",
        "category": "Pediatric / Waterborne",
        "cold_chain_required": False,
        "current_stock": 95,
        "daily_consumption": 32.0,
        "lead_time_days": 4.5,
        "safety_stock": 80,
        "unit": "sachets",
    },
    {
        "id": "hub-gonda-ors",
        "clinic_name": "Gonda Regional Warehouse",
        "district": "Gonda",
        "distance_km_from_hub": 15.0,
        "medicine_name": "ORS Sachets (WHO Formula)",
        "category": "Pediatric / Waterborne",
        "cold_chain_required": False,
        "current_stock": 920,
        "daily_consumption": 40.0,
        "lead_time_days": 2.0,
        "safety_stock": 100,
        "unit": "sachets",
    },
    {
        "id": "phc-unnao-amox",
        "clinic_name": "Safipur Village Clinic",
        "district": "Unnao",
        "distance_km_from_hub": 52.0,
        "medicine_name": "Amoxicillin 500mg",
        "category": "Essential Antibiotic",
        "cold_chain_required": False,
        "current_stock": 160,
        "daily_consumption": 25.0,
        "lead_time_days": 3.0,
        "safety_stock": 60,
        "unit": "strips",
    },
    {
        "id": "phc-shravasti-antivenom",
        "clinic_name": "Bhinga Forest Edge PHC",
        "district": "Shravasti",
        "distance_km_from_hub": 110.0,
        "medicine_name": "Polyvalent Anti-Snake Venom",
        "category": "Emergency Trauma",
        "cold_chain_required": True,
        "current_stock": 6,
        "daily_consumption": 2.2,
        "lead_time_days": 5.0,
        "safety_stock": 8,
        "unit": "vials",
    },
    {
        "id": "hub-ayodhya-antivenom",
        "clinic_name": "Ayodhya Medical Depot",
        "district": "Ayodhya",
        "distance_km_from_hub": 10.0,
        "medicine_name": "Polyvalent Anti-Snake Venom",
        "category": "Emergency Trauma",
        "cold_chain_required": True,
        "current_stock": 75,
        "daily_consumption": 2.0,
        "lead_time_days": 1.5,
        "safety_stock": 12,
        "unit": "vials",
    },
]


class InventoryRepository:
    """Manages medicine inventory with Firebase Cloud Firestore and safe in-memory fallback."""

    def __init__(self) -> None:
        self.db = None
        self.backend_mode = "In-Memory Fallback (Demo Mode)"
        self._memory_items: Dict[str, ClinicMedicine] = {
            row["id"]: ClinicMedicine(**row) for row in SEED_DATA
        }
        self._memory_logs: List[dict] = []
        self._init_firebase()

    def _init_firebase(self) -> None:
        raw_sa = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
        project_id = os.getenv("FIREBASE_PROJECT_ID", "").strip()
        if not raw_sa and not project_id:
            return
        try:
            import firebase_admin
            from firebase_admin import credentials, firestore

            if not firebase_admin._apps:
                if raw_sa:
                    if not raw_sa.startswith("{"):
                        raw_sa = base64.b64decode(raw_sa).decode("utf-8")
                    cred = credentials.Certificate(json.loads(raw_sa))
                    firebase_admin.initialize_app(cred)
                else:
                    firebase_admin.initialize_app(options={"projectId": project_id})

            self.db = firestore.client()
            self._seed_firestore_if_empty()
            self.backend_mode = "Firebase Cloud Firestore (Live)"
        except Exception as exc:
            self.db = None
            self.backend_mode = f"In-Memory Fallback (Firebase init skipped: {type(exc).__name__})"

    def _seed_firestore_if_empty(self) -> None:
        if not self.db:
            return
        col = self.db.collection("medicines")
        existing = list(col.limit(1).stream())
        if not existing:
            batch = self.db.batch()
            for row in SEED_DATA:
                batch.set(col.document(row["id"]), row)
            batch.commit()

    def list_items(self) -> List[ClinicMedicine]:
        if self.db:
            docs = self.db.collection("medicines").stream()
            return [ClinicMedicine(**doc.to_dict()) for doc in docs]
        return list(self._memory_items.values())

    def list_logs(self, limit: int = 12) -> List[dict]:
        if self.db:
            docs = (
                self.db.collection("audit_logs")
                .order_by("timestamp", direction="DESCENDING")
                .limit(limit)
                .stream()
            )
            return [doc.to_dict() for doc in docs]
        return list(reversed(self._memory_logs[-limit:]))

    def transfer_stock(self, from_id: str, to_id: str, quantity: int, actor: str) -> Tuple[bool, str]:
        if from_id == to_id:
            return False, "Source and destination clinics must be different."

        items = {item.id: item for item in self.list_items()}
        src = items.get(from_id)
        dst = items.get(to_id)
        if not src or not dst:
            return False, "Clinic medicine record not found."
        if src.medicine_name != dst.medicine_name:
            return False, "Cannot transfer between different medicine types."
        if src.current_stock < quantity:
            return False, f"Insufficient stock at {src.clinic_name}."

        new_src_stock = src.current_stock - quantity
        new_dst_stock = dst.current_stock + quantity
        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "action": "TRANSFER",
            "actor": actor,
            "medicine": src.medicine_name,
            "quantity": quantity,
            "from_clinic": src.clinic_name,
            "to_clinic": dst.clinic_name,
        }

        if self.db:
            col = self.db.collection("medicines")
            batch = self.db.batch()
            batch.update(col.document(from_id), {"current_stock": new_src_stock})
            batch.update(col.document(to_id), {"current_stock": new_dst_stock})
            batch.set(self.db.collection("audit_logs").document(), log_entry)
            batch.commit()
        else:
            self._memory_items[from_id].current_stock = new_src_stock
            self._memory_items[to_id].current_stock = new_dst_stock
            self._memory_logs.append(log_entry)

        return True, f"Dispatched {quantity} {src.unit} of {src.medicine_name} from {src.clinic_name} to {dst.clinic_name}."

    def restock_item(self, item_id: str, quantity: int, actor: str) -> Tuple[bool, str]:
        items = {item.id: item for item in self.list_items()}
        target = items.get(item_id)
        if not target:
            return False, "Item not found."

        new_stock = target.current_stock + quantity
        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "action": "RESTOCK",
            "actor": actor,
            "medicine": target.medicine_name,
            "quantity": quantity,
            "from_clinic": "Central State Depot",
            "to_clinic": target.clinic_name,
        }

        if self.db:
            batch = self.db.batch()
            batch.update(self.db.collection("medicines").document(item_id), {"current_stock": new_stock})
            batch.set(self.db.collection("audit_logs").document(), log_entry)
            batch.commit()
        else:
            self._memory_items[item_id].current_stock = new_stock
            self._memory_logs.append(log_entry)

        return True, f"Added {quantity} {target.unit} of {target.medicine_name} to {target.clinic_name}."