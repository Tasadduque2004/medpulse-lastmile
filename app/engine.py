from typing import List, Dict
from app.models import (
    ClinicMedicine,
    RiskAssessment,
    RiskLevel,
    SimulationParams,
)


def calculate_item_risk(
    item: ClinicMedicine, sim: SimulationParams
) -> RiskAssessment:
    """Compute predictive stockout risk using dynamic burn-rate and lead-time delay."""
    cold_chain_penalty = 1.25 if (sim.cold_chain_disruption and item.cold_chain_required) else 1.0
    adjusted_burn = round(item.daily_consumption * sim.demand_multiplier * cold_chain_penalty, 2)
    effective_lead = round(
        item.lead_time_days + sim.lead_time_delay_days + (1.5 if (sim.cold_chain_disruption and item.cold_chain_required) else 0.0),
        1,
    )

    days_remaining = round(item.current_stock / adjusted_burn, 1) if adjusted_burn > 0 else 999.0
    dynamic_rop = int(round((adjusted_burn * effective_lead) + item.safety_stock))

    if days_remaining <= 3.0 or item.current_stock <= item.safety_stock:
        risk_level = RiskLevel.CRITICAL
    elif item.current_stock <= dynamic_rop or days_remaining <= (effective_lead + 3.0):
        risk_level = RiskLevel.WARNING
    else:
        risk_level = RiskLevel.HEALTHY

    urgency_weight = 1.35 if item.cold_chain_required else 1.0
    distance_weight = 1.0 + min(item.distance_km_from_hub / 200.0, 0.5)
    priority_score = round((max(0.0, 15.0 - days_remaining) * 10.0) * urgency_weight * distance_weight, 2)

    target_buffer = int(round(adjusted_burn * (effective_lead + 7.0))) + item.safety_stock
    recommended_order = max(0, target_buffer - item.current_stock)

    if risk_level == RiskLevel.CRITICAL:
        action = f"URGENT: Stockout in {days_remaining}d. Dispatch {recommended_order} {item.unit} or trigger peer transfer."
    elif risk_level == RiskLevel.WARNING:
        action = f"REORDER SOON: Below dynamic ROP ({dynamic_rop}). Order {recommended_order} {item.unit}."
    else:
        action = f"STABLE: {days_remaining}d supply available."

    return RiskAssessment(
        item=item,
        adjusted_daily_burn=adjusted_burn,
        effective_lead_time_days=effective_lead,
        days_of_stock_remaining=days_remaining,
        dynamic_reorder_point=dynamic_rop,
        recommended_order_qty=recommended_order,
        risk_level=risk_level,
        priority_score=priority_score,
        action_summary=action,
    )


def evaluate_network(
    items: List[ClinicMedicine], sim: SimulationParams
) -> List[RiskAssessment]:
    """Evaluate all clinics and match critical stockouts with nearby surplus donors."""
    assessments = [calculate_item_risk(item, sim) for item in items]

    surplus_by_med: Dict[str, List[RiskAssessment]] = {}
    for a in assessments:
        if a.risk_level == RiskLevel.HEALTHY:
            surplus = a.item.current_stock - a.dynamic_reorder_point
            if surplus > 15:
                surplus_by_med.setdefault(a.item.medicine_name, []).append(a)

    for a in assessments:
        if a.risk_level in (RiskLevel.CRITICAL, RiskLevel.WARNING):
            donors = surplus_by_med.get(a.item.medicine_name, [])
            best_donor = None
            best_qty = 0
            for d in donors:
                available_surplus = d.item.current_stock - d.dynamic_reorder_point
                needed = max(10, int(round(a.adjusted_daily_burn * 5)))
                transferable = min(available_surplus, needed)
                if transferable > best_qty:
                    best_qty = transferable
                    best_donor = d
            if best_donor and best_qty >= 5:
                a.suggested_donor_id = best_donor.item.id
                a.suggested_donor_clinic = best_donor.item.clinic_name
                a.suggested_transfer_qty = best_qty
                a.action_summary += f" Smart match: Transfer {best_qty} {a.item.unit} from {best_donor.item.clinic_name}."

    risk_order = {RiskLevel.CRITICAL: 0, RiskLevel.WARNING: 1, RiskLevel.HEALTHY: 2}
    assessments.sort(key=lambda x: (risk_order[x.risk_level], -x.priority_score))
    return assessments