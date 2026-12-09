const SEED_ITEMS = [
  { id: "phc-rampur-insulin", clinic_name: "Rampur Rural PHC", district: "Barabanki", distance_km_from_hub: 68, medicine_name: "Insulin Glargine", category: "Chronic Care", cold_chain_required: true, current_stock: 22, daily_consumption: 11, lead_time_days: 4, safety_stock: 20, unit: "vials", x: 74, y: 52 },
  { id: "chc-sitapur-insulin", clinic_name: "Sitapur District Hub", district: "Sitapur", distance_km_from_hub: 12, medicine_name: "Insulin Glargine", category: "Chronic Care", cold_chain_required: true, current_stock: 240, daily_consumption: 12, lead_time_days: 2, safety_stock: 30, unit: "vials", x: 24, y: 42 },
  { id: "phc-kheri-oxytocin", clinic_name: "Lakhimpur Subcenter", district: "Kheri", distance_km_from_hub: 94, medicine_name: "Oxytocin Injection", category: "Maternal Health", cold_chain_required: true, current_stock: 18, daily_consumption: 7.5, lead_time_days: 5, safety_stock: 18, unit: "ampoules", x: 78, y: 24 },
  { id: "chc-lucknow-oxytocin", clinic_name: "Bakshi Ka Talab CHC", district: "Lucknow", distance_km_from_hub: 18, medicine_name: "Oxytocin Injection", category: "Maternal Health", cold_chain_required: true, current_stock: 190, daily_consumption: 8, lead_time_days: 2, safety_stock: 24, unit: "ampoules", x: 26, y: 74 },
  { id: "phc-bahraich-ors", clinic_name: "Nanpara Flood PHC", district: "Bahraich", distance_km_from_hub: 85, medicine_name: "ORS Sachets (WHO)", category: "Waterborne", cold_chain_required: false, current_stock: 95, daily_consumption: 32, lead_time_days: 4.5, safety_stock: 80, unit: "sachets", x: 84, y: 78 },
  { id: "hub-gonda-ors", clinic_name: "Gonda Regional Hub", district: "Gonda", distance_km_from_hub: 15, medicine_name: "ORS Sachets (WHO)", category: "Waterborne", cold_chain_required: false, current_stock: 920, daily_consumption: 40, lead_time_days: 2, safety_stock: 100, unit: "sachets", x: 46, y: 84 },
  { id: "phc-unnao-amox", clinic_name: "Safipur Village PHC", district: "Unnao", distance_km_from_hub: 52, medicine_name: "Amoxicillin 500mg", category: "Antibiotic", cold_chain_required: false, current_stock: 160, daily_consumption: 25, lead_time_days: 3, safety_stock: 60, unit: "strips", x: 52, y: 22 },
  { id: "phc-shravasti-antivenom", clinic_name: "Bhinga Forest PHC", district: "Shravasti", distance_km_from_hub: 110, medicine_name: "Anti-Snake Venom", category: "Emergency", cold_chain_required: true, current_stock: 6, daily_consumption: 2.2, lead_time_days: 5, safety_stock: 8, unit: "vials", x: 64, y: 88 },
  { id: "hub-ayodhya-antivenom", clinic_name: "Ayodhya Medical Depot", district: "Ayodhya", distance_km_from_hub: 10, medicine_name: "Anti-Snake Venom", category: "Emergency", cold_chain_required: true, current_stock: 75, daily_consumption: 2, lead_time_days: 1.5, safety_stock: 12, unit: "vials", x: 20, y: 18 }
];

const PERSONA_PROMPTS = {
  state_coordinator: [
    { label: "72h Critical Triage", prompt: "Which clinics face critical stockouts in 72 hours?" },
    { label: "Plan Smart Transfers", prompt: "Recommend peer-to-peer stock transfers from surplus hubs." },
    { label: "Simulate 2x Surge", prompt: "What happens if demand doubles during an outbreak?" },
  ],
  cold_chain_officer: [
    { label: "2-8C Risk Audit", prompt: "Audit cold-chain insulin, oxytocin and anti-venom risk." },
    { label: "Ice-Lined Dispatch", prompt: "Which cold-chain facilities need urgent transfers?" },
    { label: "Outage Impact", prompt: "What happens if cold-chain disruption hits today?" },
  ],
  phc_pharmacist: [
    { label: "Clinic Triage", prompt: "Which rural PHC medicines are running out fastest?" },
    { label: "Nearest Surplus Hub", prompt: "Where can Rampur Rural PHC pull emergency stock from?" },
    { label: "Shift Checklist", prompt: "Give me a pharmacist action checklist for today." },
  ],
};

const PRESETS = {
  normal: { demand: 1.0, delay: 0, cold: false },
  monsoon: { demand: 1.4, delay: 4, cold: false },
  outbreak: { demand: 2.0, delay: 2, cold: false },
  blackout: { demand: 1.2, delay: 2, cold: true },
};

const state = {
  persona: "state_coordinator",
  search: "",
  riskFilter: "ALL",
  weather: { temp: null, rain: 0, summary: "Nominal" },
  items: JSON.parse(localStorage.getItem("medpulse_items_v2") || "null") || structuredClone(SEED_ITEMS),
  logs: JSON.parse(localStorage.getItem("medpulse_logs_v2") || "[]"),
  simulation: { demand_multiplier: 1.0, lead_time_delay_days: 0, cold_chain_disruption: false },
};

const els = {
  persona: document.getElementById("persona-select"),
  personaPill: document.getElementById("persona-pill"),
  weatherPill: document.getElementById("weather-pill"),
  demandSlider: document.getElementById("demand-slider"),
  demandVal: document.getElementById("demand-val"),
  delaySlider: document.getElementById("delay-slider"),
  delayVal: document.getElementById("delay-val"),
  coldCheck: document.getElementById("cold-disruption"),
  svgWrap: document.getElementById("network-svg-wrap"),
  horizonChart: document.getElementById("horizon-chart"),
  tbody: document.getElementById("inventory-body"),
  toast: document.getElementById("toast-region"),
  searchInput: document.getElementById("search-input"),
  riskFilter: document.getElementById("risk-filter"),
  quickPrompts: document.getElementById("quick-prompts"),
  chatLog: document.getElementById("chat-log"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  assistantEngine: document.getElementById("assistant-engine"),
  auditList: document.getElementById("audit-list"),
  openAddBtn: document.getElementById("open-add-btn"),
  closeAddBtn: document.getElementById("close-add-btn"),
  addModal: document.getElementById("add-modal"),
  addForm: document.getElementById("add-form"),
  autoRebalanceBtn: document.getElementById("auto-rebalance-btn"),
  resetDemoBtn: document.getElementById("reset-demo-btn"),
  exportCsvBtn: document.getElementById("export-csv-btn"),
};

function esc(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

async function fetchLiveWeather() {
  try {
    const res = await fetch("https://api.open-meteo.com/v1/forecast?latitude=27.13&longitude=81.20&current=temperature_2m,precipitation");
    const data = await res.json();
    const temp = data.current?.temperature_2m ?? 26;
    const rain = data.current?.precipitation ?? 0;
    const riskNote = rain > 1.5 ? "Monsoon Delay Risk" : temp > 32 ? "Heat Cold-Chain Alert" : "Clear Corridor";
    state.weather = { temp, rain, summary: riskNote };
    els.weatherPill.textContent = `UP Belt: ${temp}°C • ${rain}mm rain (${riskNote})`;
  } catch (_) {
    els.weatherPill.textContent = "UP Belt: Telemetry Nominal";
  }
}

function evaluateNetwork(items, sim) {
  const assessments = items.map((item) => {
    const ccPenalty = sim.cold_chain_disruption && item.cold_chain_required ? 1.25 : 1.0;
    const burn = Number((item.daily_consumption * sim.demand_multiplier * ccPenalty).toFixed(2));
    const lead = Number((item.lead_time_days + sim.lead_time_delay_days + (sim.cold_chain_disruption && item.cold_chain_required ? 1.5 : 0)).toFixed(1));
    const days = burn > 0 ? Number((item.current_stock / burn).toFixed(1)) : 999;
    const rop = Math.round(burn * lead + item.safety_stock);
    let risk = "HEALTHY";
    if (days <= 3.0 || item.current_stock <= item.safety_stock) risk = "CRITICAL";
    else if (item.current_stock <= rop || days <= lead + 3.0) risk = "WARNING";
    const urgency = item.cold_chain_required ? 1.35 : 1.0;
    const dist = 1.0 + Math.min(item.distance_km_from_hub / 200.0, 0.5);
    const priority = Number((Math.max(0, 15 - days) * 10 * urgency * dist).toFixed(2));
    const recOrder = Math.max(0, Math.round(burn * (lead + 7)) + item.safety_stock - item.current_stock);
    return {
      item, adjusted_daily_burn: burn, effective_lead_time_days: lead,
      days_of_stock_remaining: days, dynamic_reorder_point: rop, recommended_order_qty: recOrder,
      risk_level: risk, priority_score: priority,
      suggested_donor_id: null, suggested_donor_clinic: null, suggested_transfer_qty: 0,
    };
  });

  const surplusByMed = {};
  assessments.forEach((a) => {
    if (a.risk_level === "HEALTHY" && a.item.current_stock - a.dynamic_reorder_point > 15) {
      (surplusByMed[a.item.medicine_name] ||= []).push(a);
    }
  });
  assessments.forEach((a) => {
    if (a.risk_level !== "HEALTHY") {
      const donors = surplusByMed[a.item.medicine_name] || [];
      let best = null; let bestQty = 0;
      donors.forEach((d) => {
        const avail = d.item.current_stock - d.dynamic_reorder_point;
        const needed = Math.max(10, Math.round(a.adjusted_daily_burn * 5));
        const qty = Math.min(avail, needed);
        if (qty > bestQty) { bestQty = qty; best = d; }
      });
      if (best && bestQty >= 5) {
        a.suggested_donor_id = best.item.id;
        a.suggested_donor_clinic = best.item.clinic_name;
        a.suggested_transfer_qty = bestQty;
      }
    }
  });

  const order = { CRITICAL: 0, WARNING: 1, HEALTHY: 2 };
  assessments.sort((a, b) => order[a.risk_level] - order[b.risk_level] || b.priority_score - a.priority_score);
  return assessments;
}

function saveState() {
  localStorage.setItem("medpulse_items_v2", JSON.stringify(state.items));
  localStorage.setItem("medpulse_logs_v2", JSON.stringify(state.logs));
}

function showToast(msg) {
  els.toast.textContent = msg;
  setTimeout(() => { if (els.toast.textContent === msg) els.toast.textContent = ""; }, 4500);
}

function executeTransfer(fromId, toId, qty, silent = false) {
  const src = state.items.find((i) => i.id === fromId);
  const dst = state.items.find((i) => i.id === toId);
  if (!src || !dst || src.current_stock < qty) return false;
  src.current_stock -= qty;
  dst.current_stock += qty;
  state.logs.push({
    action: "TRANSFER", quantity: qty, medicine: src.medicine_name,
    from_clinic: src.clinic_name, to_clinic: dst.clinic_name, actor: state.persona,
  });
  saveState();
  if (!silent) {
    showToast(`Rebalanced ${qty} ${src.unit} of ${src.medicine_name} to ${dst.clinic_name}.`);
    refreshDashboard();
  }
  return true;
}

function renderNetworkSVG(assessments) {
  const colors = { CRITICAL: "#f43f5e", WARNING: "#f59e0b", HEALTHY: "#10b981" };
  const byId = Object.fromEntries(assessments.map((a) => [a.item.id, a]));
  let grid = "";
  for (let x = 36; x < 360; x += 36) grid += `<line x1="${x}" y1="0" x2="${x}" y2="205" stroke="rgba(148,163,184,0.06)" />`;
  for (let y = 34; y < 205; y += 34) grid += `<line x1="0" y1="${y}" x2="360" y2="${y}" stroke="rgba(148,163,184,0.06)" />`;

  let lines = "";
  assessments.forEach((a) => {
    if (a.suggested_donor_id && byId[a.suggested_donor_id]) {
      const d = byId[a.suggested_donor_id];
      const x1 = (d.item.x || 25) * 3.4; const y1 = (d.item.y || 50) * 1.9;
      const x2 = (a.item.x || 75) * 3.4; const y2 = (a.item.y || 50) * 1.9;
      lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2dd4bf" stroke-width="1.6" stroke-dasharray="4 4" opacity="0.8" />`;
    }
  });
  const nodes = assessments.map((a, idx) => {
    const cx = (a.item.x || (20 + (idx * 17) % 70)) * 3.4;
    const cy = (a.item.y || (20 + (idx * 29) % 70)) * 1.9;
    const c = colors[a.risk_level];
    const pulse = a.risk_level === "CRITICAL" ? `<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="${c}" stroke-width="1.4" class="pulse-ring" />` : "";
    const shortName = esc(a.item.clinic_name.split(" ")[0]);
    return `
      <g class="svg-node" data-clinic-id="${esc(a.item.id)}" tabindex="0" role="button" aria-label="Diagnose ${esc(a.item.clinic_name)}">
        ${pulse}
        <circle cx="${cx}" cy="${cy}" r="10" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="1.8" />
        <circle cx="${cx}" cy="${cy}" r="3.8" fill="${c}" />
        <text x="${cx}" y="${cy + 20}" text-anchor="middle" fill="#cbd5e1" font-size="9" font-family="Inter, sans-serif" font-weight="600">${shortName}</text>
      </g>`;
  }).join("");
  els.svgWrap.innerHTML = `<svg viewBox="0 0 360 205" role="img" aria-label="Interactive supply network topology">${grid}${lines}${nodes}</svg>`;
}

function renderHorizonChart(assessments) {
  els.horizonChart.innerHTML = assessments.slice(0, 6).map((a) => {
    const pct = Math.min(100, Math.max(8, Math.round((a.days_of_stock_remaining / 15) * 100)));
    return `
      <div class="h-row">
        <span class="h-name" title="${esc(a.item.clinic_name)}">${esc(a.item.clinic_name)}</span>
        <div class="h-track"><div class="h-fill ${a.risk_level}" style="width:${pct}%"></div></div>
        <span class="h-val">${a.days_of_stock_remaining}d / ${a.effective_lead_time_days}d</span>
      </div>`;
  }).join("");
}

function renderTable(assessments) {
  const q = state.search.toLowerCase();
  const filtered = assessments.filter((a) => {
    const matchText = !q || a.item.clinic_name.toLowerCase().includes(q) || a.item.medicine_name.toLowerCase().includes(q) || a.item.district.toLowerCase().includes(q);
    const matchRisk = state.riskFilter === "ALL" || (state.riskFilter === "COLD" ? a.item.cold_chain_required : a.risk_level === state.riskFilter);
    return matchText && matchRisk;
  });
  if (!filtered.length) {
    els.tbody.innerHTML = `<tr><td colspan="6" class="sub-meta">No facilities match your filter.</td></tr>`;
    return;
  }
  els.tbody.innerHTML = filtered.map((a) => {
    const item = a.item;
    const cold = item.cold_chain_required ? `<span class="cold-badge">2&ndash;8&deg;C</span>` : "";
    let acts = "";
    if (a.suggested_donor_id && a.suggested_transfer_qty > 0) {
      acts += `<button type="button" class="btn-rebalance" data-transfer-from="${esc(a.suggested_donor_id)}" data-transfer-to="${esc(item.id)}" data-qty="${a.suggested_transfer_qty}">Rebalance +${a.suggested_transfer_qty} from ${esc(a.suggested_donor_clinic.split(" ")[0])}</button>`;
    }
    if (a.risk_level !== "HEALTHY" && a.recommended_order_qty > 0) {
      acts += `<button type="button" class="btn-restock" data-restock-id="${esc(item.id)}" data-qty="${a.recommended_order_qty}">Depot +${a.recommended_order_qty}</button>`;
    }
    if (!acts) acts = `<span class="sub-meta">Healthy buffer</span>`;

    return `
      <tr>
        <td><span class="pill pill-${a.risk_level}">${a.risk_level}</span></td>
        <td><strong>${esc(item.clinic_name)}</strong><span class="sub-meta">${esc(item.district)} &bull; ${item.distance_km_from_hub} km</span></td>
        <td><strong>${esc(item.medicine_name)}</strong><br/>${cold}</td>
        <td>
          <div class="stock-edit">
            <button type="button" class="btn-tiny" data-adj-id="${esc(item.id)}" data-delta="-5" aria-label="Decrease stock by 5">-</button>
            <span class="mono"><strong>${item.current_stock}</strong> ${esc(item.unit)}</span>
            <button type="button" class="btn-tiny" data-adj-id="${esc(item.id)}" data-delta="5" aria-label="Increase stock by 5">+</button>
          </div>
          <span class="sub-meta">ROP ${a.dynamic_reorder_point} &bull; ${a.adjusted_daily_burn}/d</span>
        </td>
        <td><span class="mono"><strong>${a.days_of_stock_remaining}d</strong></span></td>
        <td><div class="act-group">${acts}</div></td>
      </tr>`;
  }).join("");
}

function renderAuditLogs() {
  const recent = state.logs.slice(-10).reverse();
  els.auditList.innerHTML = recent.length
    ? recent.map((l) => `<li><b>${esc(l.action)}</b> ${l.quantity} ${esc(l.medicine)}: ${esc(l.from_clinic)} &rarr; ${esc(l.to_clinic)}</li>`).join("")
    : `<li>No dispatches executed yet.</li>`;
}

function refreshDashboard() {
  const assessments = evaluateNetwork(state.items, state.simulation);
  document.getElementById("kpi-critical").textContent = assessments.filter((a) => a.risk_level === "CRITICAL").length;
  document.getElementById("kpi-warning").textContent = assessments.filter((a) => a.risk_level === "WARNING").length;
  document.getElementById("kpi-cold").textContent = assessments.filter((a) => a.item.cold_chain_required && a.risk_level !== "HEALTHY").length;
  document.getElementById("kpi-healthy").textContent = assessments.filter((a) => a.risk_level === "HEALTHY").length;
  renderNetworkSVG(assessments);
  renderHorizonChart(assessments);
  renderTable(assessments);
  renderAuditLogs();
}

function buildAIResponse(query, persona, assessments, focusId = null) {
  const q = query.toLowerCase();
  const matchedEntity = focusId
    ? assessments.find((x) => x.item.id === focusId)
    : assessments.find((a) =>
        q.includes(a.item.clinic_name.toLowerCase().split(" ")[0]) ||
        q.includes(a.item.district.toLowerCase()) ||
        q.includes(a.item.medicine_name.toLowerCase().split(" ")[0])
      );

  if (matchedEntity && !q.includes("double") && !q.includes("surge") && !q.includes("all")) {
    const a = matchedEntity;
    const btn = a.suggested_donor_id
      ? `<br/><button type="button" class="ai-apply-btn" data-ai-from="${esc(a.suggested_donor_id)}" data-ai-to="${esc(a.item.id)}" data-ai-qty="${a.suggested_transfer_qty}">Execute Transfer (+${a.suggested_transfer_qty} ${esc(a.item.unit)})</button>`
      : "";
    return `<strong>Facility Diagnosis: ${esc(a.item.clinic_name)}</strong><ul>` +
      `<li>Medicine: <b>${esc(a.item.medicine_name)}</b> (${a.item.cold_chain_required ? "2&ndash;8&deg;C Cold-Chain" : "Ambient"})</li>` +
      `<li>Status: <b>${a.risk_level}</b> &mdash; <b>${a.days_of_stock_remaining}d</b> stock vs <b>${a.effective_lead_time_days}d</b> lead</li>` +
      `<li>Stock: ${a.item.current_stock} ${esc(a.item.unit)} | ROP: ${a.dynamic_reorder_point} | Burn: ${a.adjusted_daily_burn}/d</li>` +
      (a.suggested_donor_clinic ? `<li>Best Match: Pull <b>${a.suggested_transfer_qty}</b> from <b>${esc(a.suggested_donor_clinic)}</b></li>` : `<li>Depot Reorder: <b>+${a.recommended_order_qty} ${esc(a.item.unit)}</b></li>`) +
      `</ul>${btn}`;
  }

  if (q.includes("double") || q.includes("surge") || q.includes("2x") || q.includes("delay") || q.includes("monsoon") || q.includes("what if")) {
    const sim2x = { demand_multiplier: 2.0, lead_time_delay_days: 3, cold_chain_disruption: state.simulation.cold_chain_disruption };
    const projected = evaluateNetwork(state.items, sim2x);
    const crit2x = projected.filter((a) => a.risk_level === "CRITICAL");
    return `<strong>Predictive Surge Simulation (2.0x Demand + 3d Delay):</strong><ul>` +
      `<li>Critical facilities rise to <b>${crit2x.length}</b> (highest risk: <b>${esc(crit2x[0]?.item.clinic_name || "None")}</b>).</li>` +
      `<li>Weather Telemetry: <b>${esc(state.weather.summary)}</b>.</li></ul>` +
      `<button type="button" class="ai-apply-btn" data-ai-sim="outbreak">Apply Outbreak Surge to Dashboard</button>`;
  }

  if (q.includes("logic") || q.includes("formula") || q.includes("how") || q.includes("rop")) {
    return `<strong>Decision Engine Logic:</strong><ul>` +
      `<li><b>Adjusted Burn:</b> Daily Usage &times; Surge (${state.simulation.demand_multiplier}x) &times; Cold-Chain Penalty</li>` +
      `<li><b>Dynamic ROP:</b> (Adjusted Burn &times; Effective Lead) + Safety Stock</li>` +
      `<li><b>Redistribution:</b> Matches critical PHCs with hubs holding surplus above ROP.</li></ul>`;
  }

  const critical = assessments.filter((a) => a.risk_level === "CRITICAL");
  const cold = assessments.filter((a) => a.item.cold_chain_required && a.risk_level !== "HEALTHY");
  const matches = assessments.filter((a) => a.suggested_donor_id);

  if (q.includes("cold") || q.includes("2-8") || q.includes("outage")) {
    if (!cold.length) return `<strong>Cold-Chain Status:</strong> All 2&ndash;8&deg;C biologics are safely buffered.`;
    const topMatch = cold.find((c) => c.suggested_donor_id);
    const btn = topMatch
      ? `<button type="button" class="ai-apply-btn" data-ai-from="${esc(topMatch.suggested_donor_id)}" data-ai-to="${esc(topMatch.item.id)}" data-ai-qty="${topMatch.suggested_transfer_qty}">Dispatch ${topMatch.suggested_transfer_qty} to ${esc(topMatch.item.clinic_name.split(" ")[0])}</button>`
      : "";
    return `<strong>Cold-Chain Exposure (${cold.length} facilities):</strong><ul>` +
      cold.slice(0, 3).map((a) => `<li><b>${esc(a.item.clinic_name)}</b>: ${esc(a.item.medicine_name)} (<b>${a.days_of_stock_remaining}d</b> left)</li>`).join("") + `</ul>${btn}`;
  }

  if (q.includes("transfer") || q.includes("hub") || q.includes("pull") || q.includes("rebalance")) {
    if (!matches.length) return `<strong>Redistribution:</strong> No urgent peer transfers required right now.`;
    const first = matches[0];
    return `<strong>Optimal Peer Transfers (${matches.length} ready):</strong><ul>` +
      matches.map((a) => `<li><b>${a.suggested_transfer_qty} ${esc(a.item.unit)}</b> ${esc(a.item.medicine_name)}: ${esc(a.suggested_donor_clinic)} &rarr; <b>${esc(a.item.clinic_name)}</b></li>`).join("") +
      `</ul><button type="button" class="ai-apply-btn" data-ai-from="${esc(first.suggested_donor_id)}" data-ai-to="${esc(first.item.id)}" data-ai-qty="${first.suggested_transfer_qty}">Execute Top Priority Transfer</button>`;
  }

  if (!critical.length) return `<strong>Network Healthy:</strong> Zero clinics in critical stockout danger.`;
  const top = critical[0];
  const btn = top.suggested_donor_id
    ? `<button type="button" class="ai-apply-btn" data-ai-from="${esc(top.suggested_donor_id)}" data-ai-to="${esc(top.item.id)}" data-ai-qty="${top.suggested_transfer_qty}">Fix ${esc(top.item.clinic_name.split(" ")[0])} Now (+${top.suggested_transfer_qty})</button>`
    : "";
  return `<strong>${esc(persona.replace(/_/g, " ").toUpperCase())} Briefing:</strong><ul>` +
    critical.slice(0, 3).map((a) => `<li><b>${esc(a.item.clinic_name)}</b> &mdash; ${esc(a.item.medicine_name)} (<b>${a.days_of_stock_remaining}d</b> left)</li>`).join("") + `</ul>${btn}`;
}

function sendAIMessage(text, focusId = null) {
  const u = document.createElement("div");
  u.className = "msg user";
  u.textContent = text;
  els.chatLog.appendChild(u);

  const assessments = evaluateNetwork(state.items, state.simulation);
  els.assistantEngine.textContent = `Context: ${els.persona.options[els.persona.selectedIndex].text}`;
  const b = document.createElement("div");
  b.className = "msg bot";
  b.innerHTML = buildAIResponse(text, state.persona, assessments, focusId);
  els.chatLog.appendChild(b);
  els.chatLog.scrollTop = els.chatLog.scrollHeight;
}

function renderPrompts() {
  const list = PERSONA_PROMPTS[state.persona] || PERSONA_PROMPTS.state_coordinator;
  els.personaPill.textContent = els.persona.options[els.persona.selectedIndex].text.split(" ")[0] + " Mode";
  els.quickPrompts.innerHTML = list.map((p) => `<button type="button" class="chip" data-prompt="${esc(p.prompt)}">${esc(p.label)}</button>`).join("");
}

function applyPreset(name) {
  document.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("active", b.dataset.preset === name));
  const p = PRESETS[name];
  if (!p) return;
  state.simulation = { demand_multiplier: p.demand, lead_time_delay_days: p.delay, cold_chain_disruption: p.cold };
  els.demandSlider.value = p.demand; els.demandVal.textContent = `${p.demand.toFixed(1)}x`;
  els.delaySlider.value = p.delay; els.delayVal.textContent = `${p.delay} days`;
  els.coldCheck.checked = p.cold;
  refreshDashboard();
}

els.autoRebalanceBtn.addEventListener("click", () => {
  const assessments = evaluateNetwork(state.items, state.simulation);
  let count = 0;
  assessments.forEach((a) => {
    if (a.suggested_donor_id && a.suggested_transfer_qty > 0) {
      if (executeTransfer(a.suggested_donor_id, a.item.id, a.suggested_transfer_qty, true)) count++;
    }
  });
  refreshDashboard();
  showToast(count ? `Auto-rebalanced ${count} critical supply routes!` : "All eligible peer routes are already balanced.");
});

els.resetDemoBtn.addEventListener("click", () => {
  state.items = structuredClone(SEED_ITEMS);
  state.logs = [];
  saveState();
  applyPreset("normal");
  showToast("Reset to baseline clinical telemetry.");
});

els.svgWrap.addEventListener("click", (e) => {
  const node = e.target.closest(".svg-node");
  if (!node) return;
  const item = state.items.find((i) => i.id === node.dataset.clinicId);
  if (item) sendAIMessage(`Diagnose ${item.clinic_name}`, item.id);
});
els.svgWrap.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const node = e.target.closest(".svg-node");
  if (!node) return;
  e.preventDefault();
  const item = state.items.find((i) => i.id === node.dataset.clinicId);
  if (item) sendAIMessage(`Diagnose ${item.clinic_name}`, item.id);
});

els.chatLog.addEventListener("click", (e) => {
  const btn = e.target.closest(".ai-apply-btn");
  if (!btn) return;
  if (btn.dataset.aiSim) {
    applyPreset(btn.dataset.aiSim);
    btn.disabled = true;
    btn.textContent = "Outbreak Simulation Applied";
    return;
  }
  executeTransfer(btn.dataset.aiFrom, btn.dataset.aiTo, Number(btn.dataset.aiQty));
  btn.disabled = true;
  btn.textContent = "Transfer Executed";
});

els.tbody.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.adjId) {
    const item = state.items.find((i) => i.id === btn.dataset.adjId);
    if (!item) return;
    item.current_stock = Math.max(0, item.current_stock + Number(btn.dataset.delta));
    saveState();
    refreshDashboard();
  } else if (btn.dataset.transferFrom) {
    executeTransfer(btn.dataset.transferFrom, btn.dataset.transferTo, Number(btn.dataset.qty));
  } else if (btn.dataset.restockId) {
    const qty = Number(btn.dataset.qty);
    const dst = state.items.find((i) => i.id === btn.dataset.restockId);
    dst.current_stock += qty;
    state.logs.push({ action: "RESTOCK", quantity: qty, medicine: dst.medicine_name, from_clinic: "State Depot", to_clinic: dst.clinic_name, actor: state.persona });
    saveState();
    showToast(`Dispatched +${qty} ${dst.unit} from State Depot to ${dst.clinic_name}.`);
    refreshDashboard();
  }
});

els.quickPrompts.addEventListener("click", (e) => {
  const c = e.target.closest(".chip");
  if (c) sendAIMessage(c.dataset.prompt);
});
els.chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = els.chatInput.value.trim();
  if (!q) return;
  els.chatInput.value = "";
  sendAIMessage(q);
});
els.persona.addEventListener("change", () => {
  state.persona = els.persona.value;
  renderPrompts();
  sendAIMessage("Give me my updated role priorities.");
});

document.querySelectorAll(".preset-btn[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
});

els.demandSlider.addEventListener("input", () => { state.simulation.demand_multiplier = Number(els.demandSlider.value); els.demandVal.textContent = `${state.simulation.demand_multiplier.toFixed(1)}x`; refreshDashboard(); });
els.delaySlider.addEventListener("input", () => { state.simulation.lead_time_delay_days = Number(els.delaySlider.value); els.delayVal.textContent = `${state.simulation.lead_time_delay_days} days`; refreshDashboard(); });
els.coldCheck.addEventListener("change", () => { state.simulation.cold_chain_disruption = els.coldCheck.checked; refreshDashboard(); });
els.searchInput.addEventListener("input", () => { state.search = els.searchInput.value; refreshDashboard(); });
els.riskFilter.addEventListener("change", () => { state.riskFilter = els.riskFilter.value; refreshDashboard(); });

els.openAddBtn.addEventListener("click", () => els.addModal.classList.remove("hidden"));
els.closeAddBtn.addEventListener("click", () => els.addModal.classList.add("hidden"));
els.addForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const newItem = {
    id: "custom-" + Date.now(),
    clinic_name: document.getElementById("new-clinic").value.trim(),
    district: document.getElementById("new-district").value.trim(),
    distance_km_from_hub: 72,
    medicine_name: document.getElementById("new-med").value.trim(),
    category: "Field Log",
    cold_chain_required: document.getElementById("new-cold").checked,
    current_stock: Number(document.getElementById("new-stock").value),
    daily_consumption: Number(document.getElementById("new-burn").value),
    lead_time_days: Number(document.getElementById("new-lead").value),
    safety_stock: 15,
    unit: "units",
    x: 68, y: 40,
  };
  state.items.push(newItem);
  saveState();
  els.addModal.classList.add("hidden");
  els.addForm.reset();
  refreshDashboard();
  showToast(`Added ${newItem.clinic_name} to live triage.`);
});

els.exportCsvBtn.addEventListener("click", () => {
  const rows = evaluateNetwork(state.items, state.simulation).map((a) =>
    [a.risk_level, a.item.clinic_name, a.item.district, a.item.medicine_name, a.item.current_stock, a.days_of_stock_remaining, a.recommended_order_qty].join(",")
  );
  const blob = new Blob(["Risk,Facility,District,Medicine,Stock,DaysLeft,OrderQty\n" + rows.join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "medpulse-dispatch-plan.csv";
  a.click();
});

fetchLiveWeather();
renderPrompts();
refreshDashboard();
sendAIMessage("Give me an urgent stockout briefing.");