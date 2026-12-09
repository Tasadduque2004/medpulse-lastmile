import base64
import hashlib
import hmac
import json
import os
import re
import secrets
from datetime import datetime, timezone
from typing import Dict, Optional, Tuple
from app.storage import InventoryRepository

EMAIL_RE = re.compile(r"^[^@\s/]+@[^@\s/]+\.[^@\s/]+$")


class AuthAndBackupService:
    """Secure PBKDF2 email authentication + per-user Firestore Cloud Backup."""

    def __init__(self, repo: InventoryRepository) -> None:
        self.repo = repo
        self._secret = os.getenv("APP_SECRET", secrets.token_hex(32)).encode("utf-8")
        self._memory_users: Dict[str, dict] = {}
        self._memory_backups: Dict[str, dict] = {}
        self._seed_demo_user()

    def _seed_demo_user(self) -> None:
        demo_email = "demo.phc@medpulse.health"
        if not self._get_user(demo_email):
            self.register(demo_email, "MedPulse@2026", "Barabanki District Command")

    @staticmethod
    def _hash_password(password: str, salt_hex: Optional[str] = None) -> Tuple[str, str]:
        salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
        return salt.hex(), dk.hex()

    def _sign_token(self, email: str, clinic_label: str) -> str:
        payload = json.dumps(
            {"email": email, "clinic_label": clinic_label}, separators=(",", ":")
        ).encode("utf-8")
        b64_payload = base64.urlsafe_b64encode(payload).decode("utf-8")
        sig = hmac.new(self._secret, b64_payload.encode("utf-8"), hashlib.sha256).hexdigest()
        return f"{b64_payload}.{sig}"

    def verify_token(self, token: str) -> Optional[dict]:
        if not token or "." not in token:
            return None
        try:
            b64_payload, sig = token.split(".", 1)
            expected = hmac.new(self._secret, b64_payload.encode("utf-8"), hashlib.sha256).hexdigest()
            if not hmac.compare_digest(sig, expected):
                return None
            return json.loads(base64.urlsafe_b64decode(b64_payload).decode("utf-8"))
        except Exception:
            return None

    def _get_user(self, email: str) -> Optional[dict]:
        if self.repo.db:
            doc = self.repo.db.collection("users").document(email).get()
            return doc.to_dict() if doc.exists else None
        return self._memory_users.get(email)

    def _save_user(self, email: str, record: dict) -> None:
        if self.repo.db:
            self.repo.db.collection("users").document(email).set(record)
        else:
            self._memory_users[email] = record

    def register(self, email: str, password: str, clinic_label: str) -> Tuple[bool, dict]:
        clean_email = email.strip().lower()
        if not EMAIL_RE.match(clean_email):
            return False, {"detail": "Please enter a valid email address."}
        if self._get_user(clean_email):
            return False, {"detail": "Account already exists. Please Sign In."}

        salt_hex, pw_hash = self._hash_password(password)
        record = {
            "email": clean_email,
            "clinic_label": clinic_label or "Last-Mile Health Node",
            "salt": salt_hex,
            "password_hash": pw_hash,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        self._save_user(clean_email, record)
        token = self._sign_token(clean_email, record["clinic_label"])
        return True, {
            "token": token,
            "email": clean_email,
            "clinic_label": record["clinic_label"],
            "last_backup": None,
        }

    def login(self, email: str, password: str) -> Tuple[bool, dict]:
        clean_email = email.strip().lower()
        user = self._get_user(clean_email)
        if not user:
            return False, {"detail": "No account found for this email. Please Sign Up."}
        _, check_hash = self._hash_password(password, user["salt"])
        if not hmac.compare_digest(check_hash, user["password_hash"]):
            return False, {"detail": "Invalid password."}

        token = self._sign_token(clean_email, user.get("clinic_label", "Health Node"))
        backup = self.get_backup_meta(clean_email)
        return True, {
            "token": token,
            "email": clean_email,
            "clinic_label": user.get("clinic_label", "Health Node"),
            "last_backup": backup.get("updated_at") if backup else None,
        }

    def get_backup_meta(self, email: str) -> Optional[dict]:
        if self.repo.db:
            doc = self.repo.db.collection("cloud_backups").document(email).get()
            return doc.to_dict() if doc.exists else None
        return self._memory_backups.get(email)

    def save_backup(self, email: str) -> dict:
        snapshot = {
            "email": email,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "storage_mode": self.repo.backend_mode,
            "items": [item.model_dump() for item in self.repo.list_items()],
            "logs": self.repo.list_logs(limit=20),
        }
        if self.repo.db:
            self.repo.db.collection("cloud_backups").document(email).set(snapshot)
        else:
            self._memory_backups[email] = snapshot
        return {
            "message": f"Cloud backup synced for {email}.",
            "updated_at": snapshot["updated_at"],
            "item_count": len(snapshot["items"]),
        }

    def restore_backup(self, email: str) -> Tuple[bool, dict]:
        snap = self.get_backup_meta(email)
        if not snap:
            return False, {"detail": "No cloud backup found yet for this email."}

        if self.repo.db:
            batch = self.repo.db.batch()
            col = self.repo.db.collection("medicines")
            for row in snap["items"]:
                batch.set(col.document(row["id"]), row)
            batch.commit()
        else:
            from app.models import ClinicMedicine
            self.repo._memory_items = {
                row["id"]: ClinicMedicine(**row) for row in snap["items"]
            }

        return True, {
            "message": f"Restored {len(snap['items'])} clinic records from cloud backup ({snap['updated_at']}).",
            "updated_at": snap["updated_at"],
        }