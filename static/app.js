const SEED_ITEMS = [
  { id: "phc-rampur-insulin", clinic_name: "Rampur Rural PHC", district: "Barabanki", distance_km_from_hub: 68, medicine_name: "Insulin Glargine", category: "Chronic Care", cold_chain_required: true, current_stock: 22, daily_consumption: 11, lead_time_days: 4, safety_stock: 20, unit: "vials" },
  { id: "chc-sitapur-insulin", clinic_name: "Sitapur District Hub", district: "Sitapur", distance_km_from_hub: 12, medicine_name: "Insulin Glargine", category: "Chronic Care", cold_chain_required: true, current_stock: 240, daily_consumption: 12, lead_time_days: 2, safety_stock: 30, unit: "vials" },
  { id: "phc-kheri-oxytocin", clinic_name: "Lakhimpur Subcenter", district: "Kheri", distance_km_from_hub: 94, medicine_name: "Oxytocin Injection", category: "Maternal Health", cold_chain_required: true, current_stock: 18, daily_consumption: 7.5, lead_time_days: 5, safety_stock: 18, unit: "ampoules" },
  { id: "chc-lucknow-oxytocin", clinic_name: "Bakshi Ka Talab CHC", district: "Lucknow", distance_km_from_hub: 18, medicine_name: "Oxytocin Injection", category: "Maternal Health", cold_chain_required: true, current_stock: 190, daily_consumption: 8, lead_time_days: 2, safety_stock: 24, unit: "ampoules" },
  { id: "phc-bahraich-ors", clinic_name: "Nanpara Flood PHC", district: "Bahraich", distance_km_from_hub: 85, medicine_name: "ORS Sachets (WHO)", category: "Waterborne", cold_chain_required: false, current_stock: 95, daily_consumption: 32, lead_time_days: 4.5, safety_stock: 80, unit: "sachets" },
  { id: "hub-gonda-ors", clinic_name: "Gonda Regional Hub", district: "Gonda", distance_km_from_hub: 15, medicine_name: "ORS Sachets (WHO)", category: "Waterborne", cold_chain_required: false, current_stock: 920, daily_consumption: 40, lead_time_days: 2, safety_stock: 100, unit: "sachets" },
  { id: "phc-unnao-amox", clinic_name: "Safipur Village Clinic", district: "Unnao", distance_km_from_hub: 52, medicine_name: "Amoxicillin 500mg", category: "Antibiotic", cold_chain_required: false, current_stock: 160, daily_consumption: 25, lead_time_days: 3, safety_stock: 60, unit: "strips" },
  { id: "phc-shravasti-antivenom", clinic_name: "Bhinga Forest PHC", district: "Shravasti", distance_km_from_hub: 110, medicine_name: "Anti-Snake Venom", category: "Emergency", cold_chain_required: true, current_stock: 6, daily_consumption: 2.2, lead_time_days: 5, safety_stock: 8, unit: "vials" },
  { id: "hub-ayodhya-antivenom", clinic_name: "Ayodhya Medical Depot", district: "Ayodhya", distance_km_from_hub: 10, medicine_name: "Anti-Snake Venom", category: "Emergency", cold_chain_required: true, current_stock: 75, daily_consumption: 2, lead_time_days: 1.5, safety_stock: 12, unit: "vials" }
];

const PERSONA_PROMPTS = {
  state_coordinator: [
    { label: "72h Critical Triage", prompt: "Which clinics face critical stockouts in the next 72 hours?" },
    { label: "Peer Rebalance Plan", prompt: "Recommend peer-to-peer stock transfers from surplus hubs." },
    { label: "Surge Readiness", prompt: "Give me an executive network readiness briefing." },
  ],
  cold_chain_officer: [
    { label: "2-8C Risk Audit", prompt: "Check cold-chain insulin, oxytocin and anti-venom risk status." },
    { label: "Carrier Dispatch", prompt: "Which cold-chain clinics need urgent ice-lined transfers?" },
    { label: "Power Outage Impact", prompt: "What happens if cold-chain disruption hits today?" },
  ],
  phc_pharmacist: [
    { label: "Immediate Rationing", prompt: "Which medicines at rural PHCs are critical right now?" },
    { label: "Request Emergency Stock", prompt: "Which surplus hub can send emergency stock fastest?" },
    { label: "Daily Dispensing Plan", prompt: "Give me a pharmacist priority checklist for today." },
  ],
};

const PRESETS = {
  normal: { demand: 1.0, delay: 0, cold: false },
  monsoon: { demand: 1.4, delay: 4, cold: false },
  outbreak: { demand: 2.0, delay: 2, cold: false },
  blackout: { demand: 1.2, delay: 2, cold: true },
};

const IS_STATIC_HOST = window.location.hostname.endsWith("github.io") || window.location.protocol === "file:";

let fbAuth = null;
let fbDb = null;
if (window.firebase && window.MEDPULSE_FIREBASE_CONFIG && window.MEDPULSE_FIREBASE_CONFIG.apiKey) {
  try {
    if (!firebase.apps.length) firebase.initializeApp(window.MEDPULSE_FIREBASE_CONFIG);
    fbAuth = firebase.auth();
    fbDb = firebase.firestore();
  } catch (err) {
    console.warn("Firebase Web init skipped:", err);
  }
}

const state = {
  persona: "state_coordinator",
  token: localStorage.getItem("medpulse_token") || null,
  email: localStorage.getItem("medpulse_email") || null,
  lastBackup: localStorage.getItem("medpulse_backup") || null,
  authMode: "login",
  search: "",
  riskFilter: "ALL",
  items: JSON.parse(localStorage.getItem("medpulse_items") || "null") || structuredClone(SEED_ITEMS),
  logs: JSON.parse(localStorage.getItem("medpulse_logs") || "[]"),
  simulation: { demand_multiplier: 1.0, lead_time_delay_days: 0, cold_chain_disruption: false },
};

const els = {
  persona: document.getElementById("persona-select"),
  personaPill: document.getElementById("persona-pill"),
  badge: document.getElementById("storage-badge"),
  demandSlider: document.getElementById("demand-slider"),
  demandVal: document.getElementById("demand-val"),
  delaySlider: document.getElementById("delay-slider"),
  delayVal: document.getElementById("delay-val"),
  coldCheck: document.getElementById("cold-disruption"),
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
  backupMiniStatus: document.getElementById("backup-mini-status"),
  openAuthBtn: document.getElementById("open-auth-btn"),
  closeAuthBtn: document.getElementById("close-auth-btn"),
  authModal: document.getElementById("auth-modal"),
  tabLogin: document.getElementById("tab-login"),
  tabRegister: document.getElementById("tab-register"),
  authForm: document.getElementById("auth-form"),
  authEmail: document.getElementById("auth-email"),
  authPassword: document.getElementById("auth-password"),
  authClinic: document.getElementById("auth-clinic"),
  clinicField: document.getElementById("clinic-field"),
  authError: document.getElementById("auth-error"),
  authSubmitBtn: document.getElementById("auth-submit-btn"),
  googleLoginBtn: document.getElementById("google-login-btn"),
  demoLoginBtn: document.getElementById("demo-login-btn"),
  userPill: document.getElementById("user-pill"),
  userAvatar: document.getElementById("user-avatar"),
  userEmailLabel: document.getElementById("user-email-label"),
  backupNowBtn: document.getElementById("backup-now-btn"),
  restoreBtn: document.getElementById("restore-btn"),
  logoutBtn: document.getElementById("logout-btn"),
  openAddBtn: document.getElementById("open-add-btn"),
  closeAddBtn: document.getElementById("close-add-btn"),
  addModal: document.getElementById("add-modal"),
  addForm: document.getElementById("add-form"),
  exportCsvBtn: document.getElementById("export-csv-btn"),
};

function evaluateLocalNetwork(items, sim) {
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
    let action = risk === "CRITICAL"
      ? `Stockout in ${days}d (< ${lead}d lead time). Dispatch ${recOrder} ${item.unit}.`
      : risk === "WARNING"
      ? `Below ROP (${rop}). Reorder ${recOrder} ${item.unit}.`
      : `Healthy buffer (${days}d).`;
    return {
      item, adjusted_daily_burn: burn, effective_lead_time_days: lead,
      days_of_stock_remaining: days, dynamic_reorder_point: rop, recommended_order_qty: recOrder,
      risk_level: risk, priority_score: priority, suggested_donor_id: null,
      suggested_donor_clinic: null, suggested_transfer_qty: 0, action_summary: action,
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

function buildFormattedReply(query, persona, assessments) {
  const q = query.toLowerCase();
  const critical = assessments.filter((a) => a.risk_level === "CRITICAL");
  const warnings = assessments.filter((a) => a.risk_level === "WARNING");
  const coldRisks = critical.concat(warnings).filter((a) => a.item.cold_chain_required);

  if (q.includes("cold") || q.includes("insulin") || q.includes("oxytocin") || q.includes("venom") || q.includes("power") || q.includes("2-8")) {
    if (!coldRisks.length) return `<strong>Cold-Chain Status:</strong> All 2-8&deg;C biologics maintain safe buffer levels.`;
    return `<strong>Cold-Chain Triage (${coldRisks.length} at-risk):</strong><ul>` +
      coldRisks.slice(0, 4).map((a) => `<li><b>${a.item.clinic_name}</b> &mdash; ${a.item.medicine_name} (<b>${a.days_of_stock_remaining}d</b> left). ${a.suggested_donor_clinic ? `Transfer <b>${a.suggested_transfer_qty}</b> from ${a.suggested_donor_clinic}.` : a.action_summary}</li>`).join("") + `</ul>`;
  }
  if (q.includes("transfer") || q.includes("rebalance") || q.includes("surplus") || q.includes("hub")) {
    const m = assessments.filter((a) => a.suggested_donor_clinic);
    if (!m.length) return `<strong>Redistribution:</strong> No inter-clinic transfers needed right now.`;
    return `<strong>Smart Peer-to-Peer Matches (${m.length}):</strong><ul>` +
      m.map((a) => `<li>Move <b>${a.suggested_transfer_qty} ${a.item.unit}</b> of ${a.item.medicine_name}: <b>${a.suggested_donor_clinic}</b> &rarr; <b>${a.item.clinic_name}</b>.</li>`).join("") + `</ul>`;
  }
  if (q.includes("critical") || q.includes("stockout") || q.includes("72") || q.includes("48") || q.includes("checklist") || q.includes("today")) {
    if (!critical.length) return `<strong>All Clear:</strong> Zero clinics are in critical danger under current settings.`;
    return `<strong>Critical Triage (${persona.replace(/_/g, " ")}):</strong><ul>` +
      critical.map((a) => `<li><b>${a.item.clinic_name}</b>: ${a.item.medicine_name} (${a.item.current_stock} ${a.item.unit}, <b>${a.days_of_stock_remaining}d</b> left).</li>`).join("") + `</ul>`;
  }
  const top = assessments[0];
  return `<strong>Network Briefing [${persona.replace(/_/g, " ").toUpperCase()}]:</strong>` +
    `<ul><li><b>${critical.length} Critical</b> &amp; <b>${warnings.length} Warning</b> facilities detected.</li>` +
    (top ? `<li>Top priority: <b>${top.item.clinic_name}</b> (${top.item.medicine_name} &mdash; <b>${top.days_of_stock_remaining}d</b> left).</li>` : "") + `</ul>`;
}

function showToast(msg) {
  els.toast.textContent = msg;
  setTimeout(() => { if (els.toast.textContent === msg) els.toast.textContent = ""; }, 5000);
}

function renderQuickPrompts() {
  const list = PERSONA_PROMPTS[state.persona] || PERSONA_PROMPTS.state_coordinator;
  els.personaPill.textContent = els.persona.options[els.persona.selectedIndex].text;
  els.quickPrompts.innerHTML = list.map((p) => `<button type="button" class="chip" data-prompt="${p.prompt}">${p.label}</button>`).join("");
}

function updateAuthUI() {
  if (state.email) {
    els.openAuthBtn.classList.add("hidden");
    els.userPill.classList.remove("hidden");
    els.userEmailLabel.textContent = state.email;
    els.userAvatar.textContent = state.email.charAt(0).toUpperCase();
    els.backupMiniStatus.textContent = state.lastBackup
      ? `Synced: ${new Date(state.lastBackup).toLocaleTimeString()}`
      : `Signed in: ${state.email}`;
  } else {
    els.openAuthBtn.classList.remove("hidden");
    els.userPill.classList.add("hidden");
    els.backupMiniStatus.textContent = "Sign in to sync Firebase Backup";
  }
}

function saveLocalState() {
  localStorage.setItem("medpulse_items", JSON.stringify(state.items));
  localStorage.setItem("medpulse_logs", JSON.stringify(state.logs));
}

async function saveCloudBackup() {
  const ts = new Date().toISOString();
  if (fbDb && fbAuth && fbAuth.currentUser) {
    await fbDb.collection("user_backups").doc(fbAuth.currentUser.uid).set({
      email: fbAuth.currentUser.email, updated_at: ts, items: state.items, logs: state.logs.slice(-20),
    });
    state.lastBackup = ts;
    localStorage.setItem("medpulse_backup", ts);
    updateAuthUI();
    return { message: `Firebase Cloud Backup synced for ${fbAuth.currentUser.email}.` };
  }
  if (state.email) {
    localStorage.setItem(`medpulse_backup_${state.email}`, JSON.stringify({ updated_at: ts, items: state.items, logs: state.logs }));
    state.lastBackup = ts;
    localStorage.setItem("medpulse_backup", ts);
    updateAuthUI();
    return { message: `Cloud profile snapshot saved for ${state.email}.` };
  }
  return { message: "Sign in to save backup." };
}

async function restoreCloudBackup() {
  if (fbDb && fbAuth && fbAuth.currentUser) {
    const snap = await fbDb.collection("user_backups").doc(fbAuth.currentUser.uid).get();
    if (!snap.exists) return showToast("No Firebase backup saved yet for this Gmail.");
    const data = snap.data();
    state.items = data.items; state.logs = data.logs || []; state.lastBackup = data.updated_at;
    saveLocalState(); localStorage.setItem("medpulse_backup", data.updated_at);
    updateAuthUI(); showToast(`Restored ${state.items.length} records from Firebase Cloud!`);
    return refreshDashboard();
  }
  const saved = JSON.parse(localStorage.getItem(`medpulse_backup_${state.email}`) || "null");
  if (!saved) return showToast("No backup found yet.");
  state.items = saved.items; state.logs = saved.logs || []; saveLocalState();
  showToast("Restored backup!");
  return refreshDashboard();
}

function renderHorizonChart(assessments) {
  els.horizonChart.innerHTML = assessments.slice(0, 6).map((a) => {
    const pct = Math.min(100, Math.max(6, Math.round((a.days_of_stock_remaining / 16) * 100)));
    return `
      <div class="bar-row">
        <span class="bar-label" title="${a.item.clinic_name}">${a.item.clinic_name}</span>
        <div class="bar-track" role="img" aria-label="${a.item.clinic_name}: ${a.days_of_stock_remaining} days left">
          <div class="bar-fill ${a.risk_level}" style="width:${pct}%"></div>
        </div>
        <span class="bar-metric">${a.days_of_stock_remaining}d / ${a.effective_lead_time_days}d</span>
      </div>`;
  }).join("");
}

function renderTable(assessments) {
  const filtered = assessments.filter((a) => {
    const q = state.search.toLowerCase();
    const matchText = !q || a.item.clinic_name.toLowerCase().includes(q) || a.item.medicine_name.toLowerCase().includes(q) || a.item.district.toLowerCase().includes(q);
    const matchRisk = state.riskFilter === "ALL" || (state.riskFilter === "COLD" ? a.item.cold_chain_required : a.risk_level === state.riskFilter);
    return matchText && matchRisk;
  });

  if (!filtered.length) {
    els.tbody.innerHTML = `<tr><td colspan="6" class="muted">No matching facilities found.</td></tr>`;
    return;
  }

  els.tbody.innerHTML = filtered.map((a) => {
    const item = a.item;
    const coldTag = item.cold_chain_required ? `<br/><span class="cold-tag">2-8&deg;C Cold-Chain</span>` : "";
    let buttons = "";
    if (a.suggested_donor_id && a.suggested_transfer_qty > 0) {
      buttons += `<button type="button" class="btn-action" data-transfer-from="${a.suggested_donor_id}" data-transfer-to="${item.id}" data-qty="${a.suggested_transfer_qty}">Transfer ${a.suggested_transfer_qty} from ${a.suggested_donor_clinic}</button>`;
    }
    if (a.risk_level !== "HEALTHY" && a.recommended_order_qty > 0) {
      buttons += `<button type="button" class="btn-secondary" data-restock-id="${item.id}" data-qty="${a.recommended_order_qty}">Dispatch +${a.recommended_order_qty} from Depot</button>`;
    }
    if (!buttons) buttons = `<span class="muted">Buffer healthy</span>`;

    return `
      <tr>
        <td><span class="pill pill-${a.risk_level}">${a.risk_level}</span></td>
        <td><strong>${item.clinic_name}</strong><br/><span class="muted">${item.district} &bull; ${item.distance_km_from_hub} km</span></td>
        <td><strong>${item.medicine_name}</strong>${coldTag}</td>
        <td><strong>${item.current_stock}</strong> ${item.unit}<br/><span class="muted">ROP: ${a.dynamic_reorder_point} &bull; ${a.adjusted_daily_burn}/d</span></td>
        <td><strong>${a.days_of_stock_remaining}d</strong></td>
        <td><div class="action-stack">${buttons}</div></td>
      </tr>`;
  }).join("");
}

function renderAuditLogs(logs) {
  els.auditList.innerHTML = logs.length
    ? logs.map((l) => `<li><b>[${l.action}]</b> ${l.quantity} ${l.medicine}: ${l.from_clinic} &rarr; ${l.to_clinic} <span class="muted">(${l.actor})</span></li>`).join("")
    : `<li class="muted">No dispatches logged yet. Click Transfer or Dispatch to log.</li>`;
}

async function refreshDashboard() {
  const assessments = evaluateLocalNetwork(state.items, state.simulation);
  els.badge.textContent = fbDb ? "Firebase Auth + Cloud (Live)" : "MedPulse Cloud Ready";
  document.getElementById("kpi-critical").textContent = assessments.filter((a) => a.risk_level === "CRITICAL").length;
  document.getElementById("kpi-warning").textContent = assessments.filter((a) => a.risk_level === "WARNING").length;
  document.getElementById("kpi-cold").textContent = assessments.filter((a) => a.item.cold_chain_required && a.risk_level !== "HEALTHY").length;
  document.getElementById("kpi-healthy").textContent = assessments.filter((a) => a.risk_level === "HEALTHY").length;
  renderHorizonChart(assessments);
  renderTable(assessments);
  renderAuditLogs(state.logs.slice(-12).reverse());
}

els.tbody.addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.transferFrom) {
    const qty = Number(btn.dataset.qty);
    const src = state.items.find((i) => i.id === btn.dataset.transferFrom);
    const dst = state.items.find((i) => i.id === btn.dataset.transferTo);
    src.current_stock -= qty; dst.current_stock += qty;
    state.logs.push({ action: "TRANSFER", quantity: qty, medicine: src.medicine_name, from_clinic: src.clinic_name, to_clinic: dst.clinic_name, actor: state.email || state.persona });
    saveLocalState();
    showToast(`Transferred ${qty} ${src.unit} from ${src.clinic_name} to ${dst.clinic_name}.`);
  } else if (btn.dataset.restockId) {
    const qty = Number(btn.dataset.qty);
    const dst = state.items.find((i) => i.id === btn.dataset.restockId);
    dst.current_stock += qty;
    state.logs.push({ action: "RESTOCK", quantity: qty, medicine: dst.medicine_name, from_clinic: "Central Depot", to_clinic: dst.clinic_name, actor: state.email || state.persona });
    saveLocalState();
    showToast(`Dispatched +${qty} ${dst.unit} to ${dst.clinic_name}.`);
  }
  if (state.email) await saveCloudBackup();
  refreshDashboard();
});

function sendAssistantMessage(text) {
  const userDiv = document.createElement("div");
  userDiv.className = "msg user";
  userDiv.textContent = text;
  els.chatLog.appendChild(userDiv);

  const assessments = evaluateLocalNetwork(state.items, state.simulation);
  els.assistantEngine.textContent = `Active Context: ${els.persona.options[els.persona.selectedIndex].text}`;
  const botDiv = document.createElement("div");
  botDiv.className = "msg bot";
  botDiv.innerHTML = buildFormattedReply(text, state.persona, assessments);
  els.chatLog.appendChild(botDiv);
  els.chatLog.scrollTop = els.chatLog.scrollHeight;
}

els.quickPrompts.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (chip) sendAssistantMessage(chip.dataset.prompt);
});
els.chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = els.chatInput.value.trim();
  if (!q) return;
  els.chatInput.value = "";
  sendAssistantMessage(q);
});
els.persona.addEventListener("change", () => {
  state.persona = els.persona.value;
  renderQuickPrompts();
  sendAssistantMessage("Give me my top priority briefing for this role.");
});

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const p = PRESETS[btn.dataset.preset];
    state.simulation = { demand_multiplier: p.demand, lead_time_delay_days: p.delay, cold_chain_disruption: p.cold };
    els.demandSlider.value = p.demand; els.demandVal.textContent = `${p.demand.toFixed(1)}x`;
    els.delaySlider.value = p.delay; els.delayVal.textContent = `${p.delay} days`;
    els.coldCheck.checked = p.cold;
    refreshDashboard();
  });
});

els.demandSlider.addEventListener("input", () => { state.simulation.demand_multiplier = Number(els.demandSlider.value); els.demandVal.textContent = `${state.simulation.demand_multiplier.toFixed(1)}x`; refreshDashboard(); });
els.delaySlider.addEventListener("input", () => { state.simulation.lead_time_delay_days = Number(els.delaySlider.value); els.delayVal.textContent = `${state.simulation.lead_time_delay_days} days`; refreshDashboard(); });
els.coldCheck.addEventListener("change", () => { state.simulation.cold_chain_disruption = els.coldCheck.checked; refreshDashboard(); });
els.searchInput.addEventListener("input", () => { state.search = els.searchInput.value; refreshDashboard(); });
els.riskFilter.addEventListener("change", () => { state.riskFilter = els.riskFilter.value; refreshDashboard(); });

// Auth & Modals
els.openAuthBtn.addEventListener("click", () => els.authModal.classList.remove("hidden"));
els.closeAuthBtn.addEventListener("click", () => els.authModal.classList.add("hidden"));
els.tabLogin.addEventListener("click", () => { state.authMode = "login"; els.tabLogin.classList.add("active"); els.tabRegister.classList.remove("active"); els.clinicField.classList.add("hidden"); });
els.tabRegister.addEventListener("click", () => { state.authMode = "register"; els.tabRegister.classList.add("active"); els.tabLogin.classList.remove("active"); els.clinicField.classList.remove("hidden"); });

els.googleLoginBtn.addEventListener("click", async () => {
  els.authError.textContent = "";
  if (!fbAuth) return (els.authError.textContent = "Firebase Web Auth not configured.");
  try {
    const res = await fbAuth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    state.email = res.user.email;
    localStorage.setItem("medpulse_email", state.email);
    els.authModal.classList.add("hidden");
    updateAuthUI();
    showToast(`Signed in with Gmail: ${state.email}`);
  } catch (err) {
    els.authError.textContent = err.message;
  }
});

els.authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = els.authEmail.value.trim();
  const password = els.authPassword.value;
  if (fbAuth) {
    try {
      const cred = state.authMode === "register"
        ? await fbAuth.createUserWithEmailAndPassword(email, password)
        : await fbAuth.signInWithEmailAndPassword(email, password);
      state.email = cred.user.email;
      localStorage.setItem("medpulse_email", state.email);
      els.authModal.classList.add("hidden");
      updateAuthUI();
      showToast(`Signed in: ${state.email}`);
    } catch (err) {
      els.authError.textContent = err.message;
    }
  }
});

els.demoLoginBtn.addEventListener("click", () => {
  state.email = "demo.phc@medpulse.health";
  localStorage.setItem("medpulse_email", state.email);
  els.authModal.classList.add("hidden");
  updateAuthUI();
  showToast("Demo Clinic signed in.");
});
els.logoutBtn.addEventListener("click", async () => {
  if (fbAuth && fbAuth.currentUser) await fbAuth.signOut();
  state.email = null; state.lastBackup = null;
  localStorage.removeItem("medpulse_email"); localStorage.removeItem("medpulse_backup");
  updateAuthUI(); showToast("Signed out.");
});
els.backupNowBtn.addEventListener("click", async () => showToast((await saveCloudBackup()).message));
els.restoreBtn.addEventListener("click", restoreCloudBackup);

// Add Clinic Modal & CSV Export
els.openAddBtn.addEventListener("click", () => els.addModal.classList.remove("hidden"));
els.closeAddBtn.addEventListener("click", () => els.addModal.classList.add("hidden"));
els.addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const newItem = {
    id: "custom-" + Date.now(),
    clinic_name: document.getElementById("new-clinic").value.trim(),
    district: document.getElementById("new-district").value.trim(),
    distance_km_from_hub: 75,
    medicine_name: document.getElementById("new-med").value.trim(),
    category: "Field Entry",
    cold_chain_required: document.getElementById("new-cold").checked,
    current_stock: Number(document.getElementById("new-stock").value),
    daily_consumption: Number(document.getElementById("new-burn").value),
    lead_time_days: Number(document.getElementById("new-lead").value),
    safety_stock: 15,
    unit: "units",
  };
  state.items.push(newItem);
  saveLocalState();
  els.addModal.classList.add("hidden");
  els.addForm.reset();
  if (state.email) await saveCloudBackup();
  refreshDashboard();
  showToast(`Added ${newItem.clinic_name} to live monitoring.`);
});

els.exportCsvBtn.addEventListener("click", () => {
  const rows = evaluateLocalNetwork(state.items, state.simulation).map((a) =>
    [a.risk_level, a.item.clinic_name, a.item.district, a.item.medicine_name, a.item.current_stock, a.days_of_stock_remaining, a.recommended_order_qty].join(",")
  );
  const csv = "Risk,Clinic,District,Medicine,Stock,DaysLeft,RecommendedOrder\n" + rows.join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "medpulse-stockout-plan.csv";
  a.click();
});

renderQuickPrompts();
updateAuthUI();
refreshDashboard();
sendAssistantMessage("Give me a quick critical briefing.");