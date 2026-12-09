# MedPulse AI — Preventing Last-Mile Essential Medicine Stockouts

## 1. Chosen Vertical
**The Last-Mile Healthcare Crisis: Preventing Essential Medicine Stockouts Before They Happen**

Rural Primary Health Centres (PHCs) and remote sub-centers frequently face silent stockouts of life-saving medicines (Insulin, Oxytocin, ORS, Polyvalent Anti-Snake Venom) due to unpredictable outbreak surges, monsoon road delays, and cold-chain failures—even while district hubs hold surplus inventory.

---

## 2. Approach and Logic
MedPulse AI shifts last-mile healthcare from **reactive emergency procurement** to **predictive prevention & peer-to-peer rebalancing**:

1. **Dynamic Burn-Rate & Lead-Time Modeling:**
   - `Adjusted Burn Rate = Daily Consumption × Outbreak Multiplier × Cold-Chain Penalty`
   - `Days of Stock Remaining (DOS) = Current Stock / Adjusted Burn Rate`
   - `Dynamic Reorder Point (ROP) = (Adjusted Burn Rate × Effective Lead Time) + Safety Stock`
2. **Three-Tier Risk Classification:**
   - **CRITICAL:** `DOS <= 3.0 days` or stock below safety threshold.
   - **WARNING:** Stock below dynamic ROP or approaching lead-time boundary.
   - **HEALTHY:** Safe buffer available (eligible to act as a surplus donor).
3. **Smart Peer-to-Peer Redistribution:**
   - Matches critical/warning PHCs with healthy regional hubs carrying the same medicine without risking donor stock levels.
4. **Persona-Aware AI Assistant:**
   - Dynamically adapts recommendations for **State Emergency Coordinators**, **District Cold-Chain Officers**, and **Rural PHC Pharmacists** (supports optional Gemini LLM with a deterministic telemetry fallback).

---

## 3. How the Solution Works
- **Backend:** Python `FastAPI` REST API (`app/main.py`) with strict `Pydantic` validation and security response headers.
- **Database:** **Firebase Cloud Firestore** (`app/storage.py`) stores live clinic medicine stocks and immutable transfer/restock audit logs (`medicines` and `audit_logs` collections), with an automatic in-memory fallback for zero-config testing.
- **Frontend:** Accessible, WCAG-conscious HTML/CSS/JS dashboard (`static/`) featuring live scenario simulation, one-click smart transfers, and an interactive prevention assistant.
- **CI/CD & Cloud Hosting:** Automated `pytest` validation and continuous deployment from GitHub `main` branch to **Google Cloud Run** (`asia-south1`).

---

## 4. Assumptions Made
- Daily consumption rates represent rolling 14-day clinic baselines prior to seasonal/monsoon surges.
- Cold-chain disruption adds both effective transit delay (+1.5 days) and spoilage/burn pressure (+25%) on refrigerated biologics.
- Peer-to-peer redistribution requires the donor facility to retain its full dynamic reorder point (`ROP`) + minimum safety margin after transfer.

---

## 5. Local Setup & Verification
```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pytest -v
uvicorn app.main:app --reload --port 8080
Write-Utf8File "README.md" @'
# MedPulse AI — Preventing Last-Mile Essential Medicine Stockouts

## 1. Chosen Vertical
**The Last-Mile Healthcare Crisis: Preventing Essential Medicine Stockouts Before They Happen**

Rural Primary Health Centres (PHCs) and remote sub-centers frequently face silent stockouts of life-saving medicines (Insulin, Oxytocin, ORS, Polyvalent Anti-Snake Venom) due to unpredictable outbreak surges, monsoon road delays, and cold-chain failures—even while district hubs hold surplus inventory.

---

## 2. Approach and Logic
MedPulse AI shifts last-mile healthcare from **reactive emergency procurement** to **predictive prevention & peer-to-peer rebalancing**:

1. **Dynamic Burn-Rate & Lead-Time Modeling:**
   - Adjusted Burn Rate = Daily Consumption x Outbreak Multiplier x Cold-Chain Penalty
   - Days of Stock Remaining (DOS) = Current Stock / Adjusted Burn Rate
   - Dynamic Reorder Point (ROP) = (Adjusted Burn Rate x Effective Lead Time) + Safety Stock
2. **Three-Tier Risk Classification:**
   - **CRITICAL:** DOS <= 3.0 days or stock below safety threshold.
   - **WARNING:** Stock below dynamic ROP or approaching lead-time boundary.
   - **HEALTHY:** Safe buffer available (eligible to act as a surplus donor).
3. **Smart Peer-to-Peer Redistribution:**
   - Matches critical/warning PHCs with healthy regional hubs carrying the same medicine without risking donor stock levels.
4. **Persona-Aware AI Assistant:**
   - Dynamically adapts recommendations for **State Emergency Coordinators**, **District Cold-Chain Officers**, and **Rural PHC Pharmacists** (supports optional Gemini LLM with a deterministic telemetry fallback).

---

## 3. How the Solution Works
- **Backend:** Python `FastAPI` REST API (`app/main.py`) with strict `Pydantic` validation and security response headers.
- **Database:** **Firebase Cloud Firestore** (`app/storage.py`) stores live clinic medicine stocks and immutable transfer/restock audit logs (`medicines` and `audit_logs` collections), with an automatic in-memory fallback for zero-config testing.
- **Frontend:** Accessible, WCAG-conscious HTML/CSS/JS dashboard (`static/`) featuring live scenario simulation, one-click smart transfers, and an interactive prevention assistant.
- **CI/CD & Cloud Hosting:** Automated `pytest` validation and continuous deployment from GitHub `main` branch to **Google Cloud Run** (`asia-south1`).

---

## 4. Assumptions Made
- Daily consumption rates represent rolling 14-day clinic baselines prior to seasonal/monsoon surges.
- Cold-chain disruption adds both effective transit delay (+1.5 days) and spoilage/burn pressure (+25%) on refrigerated biologics.
- Peer-to-peer redistribution requires the donor facility to retain its full dynamic reorder point (`ROP`) + minimum safety margin after transfer.

---

## 5. Local Setup & Verification

    python -m venv .venv
    pip install -r requirements.txt
    pytest -v
    uvicorn app.main:app --reload --port 8080