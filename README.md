# MedPulse AI — Preventing Last-Mile Essential Medicine Stockouts

**Live Web App:** https://tasadduque2004.github.io/medpulse-lastmile/  
**Public Repository:** https://github.com/Tasadduque2004/medpulse-lastmile

---

## 1. Chosen Vertical
**The Last-Mile Healthcare Crisis: Preventing Essential Medicine Stockouts Before They Happen**

Rural Primary Health Centres (PHCs) and remote sub-centers frequently suffer silent stockouts of life-saving medicines (Insulin Glargine, Oxytocin, WHO ORS, Polyvalent Anti-Snake Venom) due to monsoon road blockades, seasonal outbreak surges, and cold-chain outages—even while district depots hold surplus inventory.

---

## 2. Approach and Logic
MedPulse AI shifts last-mile healthcare from reactive emergency procurement to **predictive prevention & context-aware redistribution**:

1. **Dynamic Burn-Rate & Lead-Time Modeling:**
   - `Adjusted Burn Rate = Daily Usage x Demand Multiplier x Cold-Chain Spoilage Penalty`
   - `Days of Stock Remaining (DOS) = Current Stock / Adjusted Burn Rate`
   - `Dynamic Reorder Point (ROP) = (Adjusted Burn Rate x Effective Lead Time) + Safety Stock`
2. **Three-Tier Predictive Triage:**
   - **CRITICAL:** `DOS <= 3.0 days` or stock below safety reserve.
   - **WARNING:** Stock below dynamic ROP or approaching delivery lead-time boundary.
   - **HEALTHY:** Safe buffer available (eligible to act as a surplus donor hub).
3. **Smart Hub-to-PHC Redistribution Optimizer:**
   - Automatically matches critical PHCs with healthy hubs carrying the same medicine while ensuring donor hubs never drop below their own dynamic ROP.
4. **Persona-Aware AI Co-Pilot:**
   - Dynamically adapts prompts, triage reasoning, and 1-click actions based on user context (**State Emergency Coordinator**, **Cold-Chain Logistics Officer**, **Rural PHC Pharmacist**) and recognizes clinic, district, medicine, and what-if surge queries.

---

## 3. How the Solution Works
- **Frontend Command Center (`static/`):** Accessible Obsidian Clinical UI featuring an interactive SVG Hub-to-PHC network topology map, Stockout Horizon vs. Lead Time analytics, Crisis Simulator presets, XSS-safe facility logging, CSV dispatch export, and an actionable AI Co-Pilot.
- **Backend API & Cloud Persistence (`app/`):** Modular Python `FastAPI` REST service with Pydantic validation, security headers, Firebase Cloud Firestore integration (`app/storage.py`), and optional Gemini LLM enhancement (`app/assistant.py`).
- **Automated Testing & CI/CD:** Full `pytest` unit/API validation (`tests/test_app.py`) executed automatically via GitHub Actions on every push to `main`.

---

## 4. Assumptions Made
- Daily consumption rates represent rolling 14-day clinic baselines prior to monsoon/outbreak surges.
- Cold-chain disruption introduces +1.5 days effective transit delay and +25% spoilage/burn pressure on 2–8°C biologics.
- Peer-to-peer transfers are capped so donor hubs always preserve their full dynamic ROP + safety buffer.

---

## 5. Verification & Deployment

    python -m venv .venv
    pip install -r requirements.txt
    python -m pytest -v
    uvicorn app.main:app --reload --port 8080