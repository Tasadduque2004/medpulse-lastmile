import os
from typing import List
import httpx
from app.models import PersonaType, RiskAssessment, RiskLevel

PERSONA_GUIDANCE = {
    PersonaType.PHC_PHARMACIST: "Focus on immediate clinic-level dispensing triage, buffer preservation, and emergency restock requests.",
    PersonaType.COLD_CHAIN_OFFICER: "Focus on refrigerated biologics (Insulin, Oxytocin, Anti-Venom), ice-lined carrier dispatch, and temperature-sensitive routes.",
    PersonaType.STATE_COORDINATOR: "Focus on district-wide stockout prevention, inter-clinic redistribution from surplus warehouses, and surge planning.",
}


def build_deterministic_reply(
    query: str, persona: PersonaType, assessments: List[RiskAssessment]
) -> str:
    q = query.lower()
    critical = [a for a in assessments if a.risk_level == RiskLevel.CRITICAL]
    warnings = [a for a in assessments if a.risk_level == RiskLevel.WARNING]
    cold_risks = [a for a in critical + warnings if a.item.cold_chain_required]

    if "cold" in q or "insulin" in q or "oxytocin" in q or "venom" in q or (persona == PersonaType.COLD_CHAIN_OFFICER and ("priority" in q or "risk" in q)):
        if not cold_risks:
            return "Cold-Chain Status: All temperature-sensitive medicines currently maintain safe buffer levels."
        lines = [
            f"- {a.item.clinic_name}: {a.item.medicine_name} ({a.days_of_stock_remaining}d left). {a.action_summary}"
            for a in cold_risks[:4]
        ]
        return f"Cold-Chain Priority Triage ({persona.value}):\n" + "\n".join(lines)

    if "transfer" in q or "rebalance" in q or "surplus" in q or "donor" in q:
        matches = [a for a in assessments if a.suggested_donor_clinic]
        if not matches:
            return "No inter-clinic transfers needed right now, or surplus hubs are currently at baseline."
        lines = [
            f"- Send {a.suggested_transfer_qty} {a.item.unit} of {a.item.medicine_name} from {a.suggested_donor_clinic} -> {a.item.clinic_name} (saves {a.days_of_stock_remaining}d critical stock)."
            for a in matches
        ]
        return "Recommended Peer-to-Peer Redistributions:\n" + "\n".join(lines)

    if "critical" in q or "stockout" in q or "urgent" in q or "today" in q or "72" in q:
        if not critical:
            return "Good news: Zero clinics are in CRITICAL stockout danger under current demand parameters."
        lines = [
            f"- {a.item.clinic_name} ({a.item.district}): {a.item.medicine_name} has {a.item.current_stock} {a.item.unit} (~{a.days_of_stock_remaining}d). {a.action_summary}"
            for a in critical
        ]
        return f"Critical Stockout Alert ({len(critical)} facilities):\n" + "\n".join(lines)

    top_risk = assessments[0] if assessments else None
    summary = (
        f"Context [{persona.value.replace('_', ' ').title()}]: {PERSONA_GUIDANCE[persona]}\n"
        f"Network Snapshot: {len(critical)} CRITICAL, {len(warnings)} WARNING facilities.\n"
    )
    if top_risk:
        summary += f"Top Priority: {top_risk.item.clinic_name} needs {top_risk.item.medicine_name} ({top_risk.days_of_stock_remaining} days left). {top_risk.action_summary}"
    return summary


async def ask_prevention_assistant(
    query: str, persona: PersonaType, assessments: List[RiskAssessment]
) -> dict:
    """Uses Gemini API if GEMINI_API_KEY is configured, with seamless deterministic fallback."""
    fallback_text = build_deterministic_reply(query, persona, assessments)
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return {"reply": fallback_text, "engine": "Contextual Prevention Engine (Local)"}

    context_lines = [
        f"{a.item.clinic_name} | {a.item.medicine_name} | Risk={a.risk_level.value} | DaysLeft={a.days_of_stock_remaining} | ColdChain={a.item.cold_chain_required} | Donor={a.suggested_donor_clinic or 'None'} ({a.suggested_transfer_qty})"
        for a in assessments[:8]
    ]
    prompt = (
        f"You are MedPulse AI, an assistant preventing last-mile medicine stockouts.\n"
        f"Active User Persona: {persona.value} ({PERSONA_GUIDANCE[persona]})\n"
        f"Live Clinic Telemetry:\n" + "\n".join(context_lines) + "\n\n"
        f"User Question: {query}\n"
        f"Give a concise, actionable, bulleted response grounded strictly in the telemetry above."
    )

    try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(url, json={"contents": [{"parts": [{"text": prompt}]}]})
            resp.raise_for_status()
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            return {"reply": text, "engine": "Gemini AI + Live Telemetry"}
    except Exception:
        return {"reply": fallback_text, "engine": "Contextual Prevention Engine (Resilient Fallback)"}