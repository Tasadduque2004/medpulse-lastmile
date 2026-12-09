const SEED_ITEMS = [
  { id: "phc-rampur-insulin", clinic_name: "Rampur Rural PHC", district: "Barabanki", distance_km_from_hub: 68, medicine_name: "Insulin Glargine", category: "Chronic Care", cold_chain_required: true, current_stock: 22, daily_consumption: 11, lead_time_days: 4, safety_stock: 20, unit: "vials" },
  { id: "chc-sitapur-insulin", clinic_name: "Sitapur District Hub", district: "Sitapur", distance_km_from_hub: 12, medicine_name: "Insulin Glargine", category: "Chronic Care", cold_chain_required: true, current_stock: 240, daily_consumption: 12, lead_time_days: 2, safety_stock: 30, unit: "vials" },
  { id: "phc-kheri-oxytocin", clinic_name: "Lakhimpur Last-Mile Subcenter", district: "Kheri", distance_km_from_hub: 94, medicine_name: "Oxytocin Injection", category: "Maternal Health", cold_chain_required: true, current_stock: 18, daily_consumption: 7.5, lead_time_days: 5, safety_stock: 18, unit: "ampoules" },
  { id: "chc-lucknow-oxytocin", clinic_name: "Bakshi Ka Talab CHC", district: "Lucknow", distance_km_from_hub: 18, medicine_name: "Oxytocin Injection", category: "Maternal Health", cold_chain_required: true, current_stock: 190, daily_consumption: 8, lead_time_days: 2, safety_stock: 24, unit: "ampoules" },
  { id: "phc-bahraich-ors", clinic_name: "Nanpara Flood-Belt PHC", district: "Bahraich", distance_km_from_hub: 85, medicine_name: "ORS Sachets (WHO Formula)", category: "Pediatric / Waterborne", cold_chain_required: false, current_stock: 95, daily_consumption: 32, lead_time_days: 4.5, safety_stock: 80, unit: "sachets" },
  { id: "hub-gonda-ors", clinic_name: "Gonda Regional Warehouse", district: "Gonda", distance_km_from_hub: 15, medicine_name: "ORS Sachets (WHO Formula)", category: "Pediatric / Waterborne", cold_chain_required: false, current_stock: 920, daily_consumption: 40, lead_time_days: 2, safety_stock: 100, unit: "sachets" },
  { id: "phc-unnao-amox", clinic_name: "Safipur Village Clinic", district: "Unnao", distance_km_from_hub: 52, medicine_name: "Amoxicillin 500mg", category: "Essential Antibiotic", cold_chain_required: false, current_stock: 160, daily_consumption: 25, lead_time_days: 3, safety_stock: 60, unit: "strips" },
  { id: "phc-shravasti-antivenom", clinic_name: "Bhinga Forest Edge PHC", district: "Shravasti", distance_km_from_hub: 110, medicine_name: "Polyvalent Anti-Snake Venom", category: "Emergency Trauma", cold_chain_required: true, current_stock: 6, daily_consumption: 2.2, lead_time_days: 5, safety_stock: 8, unit: "vials" },
  { id: "hub-ayodhya-antivenom", clinic_name: "Ayodhya Medical Depot", district: "Ayodhya", distance_km_from_hub: 10, medicine_name: "Polyvalent Anti-Snake Venom", category: "Emergency Trauma", cold_chain_required: true, current_stock: 75, daily_consumption: 2, lead_time_days: 1.5, safety_stock: 12, unit: "vials" }
];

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
  uid: localStorage.getItem("medpulse_uid") || null,
  lastBackup: localStorage.getItem("medpulse_backup") || null,
  authMode: "login",
  items: JSON.parse(localStorage.getItem("medpulse_items") || "null") || structuredClone(SEED_ITEMS),
  logs: JSON.parse(localStorage.getItem("medpulse_logs") || "[]"),
  simulation: { demand_multiplier: 1.0, lead_time_delay_days: 0, cold_chain_disruption: false },
};

const els = {
  persona: document.getElementById("persona-select"),
  badge: document.getElementById("storage-badge"),
  demandSlider: document.getElementById("demand-slider"),
  demandVal: document.getElementById("demand-val"),
  delaySlider: document.getElementById("delay-slider"),
  delayVal: document.getElementById("delay-val"),
  coldCheck: document.getElementById("cold-disruption"),
  tbody: document.getElementById("inventory-body"),
  toast: document.getElementById("toast-region"),
  chatLog: document.getElementById("chat-log"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  assistantEngine: document.getElementById("assistant-engine"),
  auditList: document.getElementById("audit-list"),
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
  logoutBtn: document.getElementById("logout-btn"),
  syncDot: document.getElementById("sync-dot"),
  backupTitle: document.getElementById("backup-status-title"),
  backupSub: document.getElementById("backup-status-sub"),
  backupNowBtn: document.getElementById("backup-now-btn"),
  restoreBtn: document.getElementById("restore-btn"),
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
      ? `URGENT: Stockout in ${days}d. Dispatch ${recOrder} ${item.unit} or trigger peer transfer.`
      : risk === "WARNING"
      ? `REORDER SOON: Below dynamic ROP (${rop}). Order ${recOrder} ${item.unit}.`
      : `STABLE: ${days}d supply available.`;
    return {
      item,
      adjusted_daily_burn: burn,
      effective_lead_time_days: lead,
      days_of_stock_remaining: days,
      dynamic_reorder_point: rop,
      recommended_order_qty: recOrder,
      risk_level: risk,
      priority_score: priority,
      suggested_donor_id: null,
      suggested_donor_clinic: null,
      suggested_transfer_qty: 0,
      action_summary: action,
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
      let best = null;
      let bestQty = 0;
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
        a.action_summary += ` Smart match: Transfer ${bestQty} ${a.item.unit} from ${best.item.clinic_name}.`;
      }
    }
  });
  const order = { CRITICAL: 0, WARNING: 1, HEALTHY: 2 };
  assessments.sort((a, b) => order[a.risk_level] - order[b.risk_level] || b.priority_score - a.priority_score);
  return assessments;
}

function buildLocalAssistantReply(query, persona, assessments) {
  const q = query.toLowerCase();
  const critical = assessments.filter((a) => a.risk_level === "CRITICAL");
  const warnings = assessments.filter((a) => a.risk_level === "WARNING");
  const coldRisks = critical.concat(warnings).filter((a) => a.item.cold_chain_required);

  if (q.includes("cold") || q.includes("insulin") || q.includes("oxytocin") || q.includes("venom")) {
    return coldRisks.length
      ? `Cold-Chain Priority Triage (${persona}):\n` + coldRisks.slice(0, 4).map((a) => `- ${a.item.clinic_name}: ${a.item.medicine_name} (${a.days_of_stock_remaining}d left). ${a.action_summary}`).join("\n")
      : "Cold-Chain Status: All temperature-sensitive medicines currently maintain safe buffer levels.";
  }
  if (q.includes("transfer") || q.includes("rebalance") || q.includes("surplus")) {
    const m = assessments.filter((a) => a.suggested_donor_clinic);
    return m.length
      ? "Recommended Peer-to-Peer Redistributions:\n" + m.map((a) => `- Send ${a.suggested_transfer_qty} ${a.item.unit} of ${a.item.medicine_name} from ${a.suggested_donor_clinic} -> ${a.item.clinic_name} (saves ${a.days_of_stock_remaining}d critical stock).`).join("\n")
      : "No inter-clinic transfers needed right now.";
  }
  if (q.includes("critical") || q.includes("stockout") || q.includes("72")) {
    return critical.length
      ? `Critical Stockout Alert (${critical.length} facilities):\n` + critical.map((a) => `- ${a.item.clinic_name}: ${a.item.medicine_name} (${a.item.current_stock} ${a.item.unit}, ~${a.days_of_stock_remaining}d).`).join("\n")
      : "Good news: Zero clinics are in CRITICAL stockout danger.";
  }
  const top = assessments[0];
  return `Context [${persona.replace(/_/g, " ").toUpperCase()}]: Network has ${critical.length} CRITICAL and ${warnings.length} WARNING facilities.` +
    (top ? `\nTop Priority: ${top.item.clinic_name} needs ${top.item.medicine_name} (${top.days_of_stock_remaining}d left). ${top.action_summary}` : "");
}

function showToast(msg) {
  els.toast.textContent = msg;
  setTimeout(() => { if (els.toast.textContent === msg) els.toast.textContent = ""; }, 5000);
}

function updateAuthUI() {
  if (state.email) {
    els.openAuthBtn.classList.add("hidden");
    els.userPill.classList.remove("hidden");
    els.userEmailLabel.textContent = state.email;
    els.userAvatar.textContent = state.email.charAt(0).toUpperCase();
    els.syncDot.classList.add("online");
    els.backupTitle.textContent = `Cloud Backup Active (${state.email})`;
    els.backupSub.textContent = state.lastBackup
      ? `Last synced to Firebase Cloud: ${new Date(state.lastBackup).toLocaleString()}`
      : "Connected! Click 'Backup Now' or execute any transfer to auto-sync.";
    els.backupNowBtn.disabled = false;
    els.restoreBtn.disabled = false;
  } else {
    els.openAuthBtn.classList.remove("hidden");
    els.userPill.classList.add("hidden");
    els.syncDot.classList.remove("online");
    els.backupTitle.textContent = "Cloud Backup Ready (Sign in to Sync)";
    els.backupSub.textContent = "Sign in with Gmail or Email to enable Firebase Cloud Backup & Restore.";
    els.backupNowBtn.disabled = true;
    els.restoreBtn.disabled = true;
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
      email: fbAuth.currentUser.email,
      updated_at: ts,
      items: state.items,
      logs: state.logs.slice(-20),
    });
    state.lastBackup = ts;
    localStorage.setItem("medpulse_backup", ts);
    updateAuthUI();
    return { message: `Firebase Cloud Backup synced for ${fbAuth.currentUser.email}.`, updated_at: ts };
  }
  if (!IS_STATIC_HOST && state.token) {
    const res = await fetch("/api/backup/save", { method: "POST", headers: { Authorization: `Bearer ${state.token}` } });
    const data = await res.json();
    if (res.ok) {
      state.lastBackup = data.updated_at;
      localStorage.setItem("medpulse_backup", data.updated_at);
      updateAuthUI();
    }
    return data;
  }
  if (state.email) {
    localStorage.setItem(`medpulse_backup_${state.email}`, JSON.stringify({ updated_at: ts, items: state.items, logs: state.logs }));
    state.lastBackup = ts;
    localStorage.setItem("medpulse_backup", ts);
    updateAuthUI();
    return { message: `Cloud profile snapshot saved for ${state.email}.`, updated_at: ts };
  }
  return { message: "Sign in to save backup." };
}

async function restoreCloudBackup() {
  if (fbDb && fbAuth && fbAuth.currentUser) {
    const snap = await fbDb.collection("user_backups").doc(fbAuth.currentUser.uid).get();
    if (!snap.exists) return showToast("No Firebase Cloud Backup found yet for this Gmail.");
    const data = snap.data();
    state.items = data.items;
    state.logs = data.logs || [];
    state.lastBackup = data.updated_at;
    saveLocalState();
    localStorage.setItem("medpulse_backup", data.updated_at);
    updateAuthUI();
    showToast(`Restored ${state.items.length} clinic records from Firebase Firestore!`);
    return refreshDashboard();
  }
  if (!IS_STATIC_HOST && state.token) {
    const res = await fetch("/api/backup/restore", { method: "POST", headers: { Authorization: `Bearer ${state.token}` } });
    const data = await res.json();
    showToast(data.message || data.detail);
    return refreshDashboard();
  }
  const saved = JSON.parse(localStorage.getItem(`medpulse_backup_${state.email}`) || "null");
  if (!saved) return showToast("No backup found yet for this account.");
  state.items = saved.items;
  state.logs = saved.logs || [];
  saveLocalState();
  showToast(`Restored backup from ${new Date(saved.updated_at).toLocaleString()}`);
  return refreshDashboard();
}

function setAuthMode(mode) {
  state.authMode = mode;
  els.authError.textContent = "";
  els.tabRegister.classList.toggle("active", mode === "register");
  els.tabLogin.classList.toggle("active", mode !== "register");
  els.clinicField.classList.toggle("hidden", mode !== "register");
  els.authSubmitBtn.textContent = mode === "register" ? "Create Account & Enable Cloud Backup" : "Sign In & Sync Cloud";
}

els.openAuthBtn.addEventListener("click", () => els.authModal.classList.remove("hidden"));
els.closeAuthBtn.addEventListener("click", () => els.authModal.classList.add("hidden"));
els.tabLogin.addEventListener("click", () => setAuthMode("login"));
els.tabRegister.addEventListener("click", () => setAuthMode("register"));

els.googleLoginBtn.addEventListener("click", async () => {
  els.authError.textContent = "";
  if (!fbAuth) {
    els.authError.textContent = "Enable Google Sign-In & add apiKey/appId in firebase-config.js (Step 12).";
    return;
  }
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    const result = await fbAuth.signInWithPopup(provider);
    state.email = result.user.email;
    state.uid = result.user.uid;
    localStorage.setItem("medpulse_email", state.email);
    localStorage.setItem("medpulse_uid", state.uid);
    els.authModal.classList.add("hidden");
    updateAuthUI();
    showToast(`Signed in with Gmail: ${state.email}`);
    await refreshDashboard();
  } catch (err) {
    els.authError.textContent = err.message;
  }
});

els.authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  els.authError.textContent = "";
  const email = els.authEmail.value.trim();
  const password = els.authPassword.value;
  if (fbAuth) {
    try {
      const cred = state.authMode === "register"
        ? await fbAuth.createUserWithEmailAndPassword(email, password)
        : await fbAuth.signInWithEmailAndPassword(email, password);
      state.email = cred.user.email;
      state.uid = cred.user.uid;
      localStorage.setItem("medpulse_email", state.email);
      localStorage.setItem("medpulse_uid", state.uid);
      els.authModal.classList.add("hidden");
      updateAuthUI();
      showToast(`Signed in via Firebase Auth: ${state.email}`);
      return refreshDashboard();
    } catch (err) {
      els.authError.textContent = err.message;
      return;
    }
  }
  if (!IS_STATIC_HOST) {
    const ep = state.authMode === "register" ? "/api/auth/register" : "/api/auth/login";
    const res = await fetch(ep, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, clinic_label: els.authClinic.value.trim() || "PHC Node" }) });
    const data = await res.json();
    if (!res.ok) { els.authError.textContent = data.detail || "Auth failed"; return; }
    state.token = data.token;
    state.email = data.email;
    localStorage.setItem("medpulse_token", state.token);
    localStorage.setItem("medpulse_email", state.email);
    els.authModal.classList.add("hidden");
    updateAuthUI();
    showToast(`Signed in as ${state.email}`);
    return;
  }
  state.email = email;
  localStorage.setItem("medpulse_email", email);
  els.authModal.classList.add("hidden");
  updateAuthUI();
  showToast(`Signed in as ${email}`);
});

els.demoLoginBtn.addEventListener("click", async () => {
  state.email = "demo.phc@medpulse.health";
  localStorage.setItem("medpulse_email", state.email);
  if (!IS_STATIC_HOST) {
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: state.email, password: "MedPulse@2026" }) });
    if (res.ok) {
      const data = await res.json();
      state.token = data.token;
      localStorage.setItem("medpulse_token", state.token);
    }
  }
  els.authModal.classList.add("hidden");
  updateAuthUI();
  showToast("Demo Clinic signed in. Cloud Backup enabled.");
});

els.logoutBtn.addEventListener("click", async () => {
  if (fbAuth && fbAuth.currentUser) await fbAuth.signOut();
  state.token = null; state.email = null; state.uid = null; state.lastBackup = null;
  localStorage.removeItem("medpulse_token");
  localStorage.removeItem("medpulse_email");
  localStorage.removeItem("medpulse_uid");
  localStorage.removeItem("medpulse_backup");
  updateAuthUI();
  showToast("Signed out.");
});

els.backupNowBtn.addEventListener("click", async () => {
  const out = await saveCloudBackup();
  showToast(out.message || "Backup complete.");
});
els.restoreBtn.addEventListener("click", restoreCloudBackup);

async function refreshDashboard() {
  if (!IS_STATIC_HOST) {
    try {
      const res = await fetch("/api/dashboard", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state.simulation) });
      if (res.ok) {
        const data = await res.json();
        els.badge.textContent = fbDb ? "Firebase Auth + Firestore (Live)" : data.storage_backend;
        renderSummary(data.summary);
        renderTable(data.assessments);
        renderAuditLogs(data.audit_logs);
        return;
      }
    } catch (_) {}
  }
  const assessments = evaluateLocalNetwork(state.items, state.simulation);
  els.badge.textContent = fbDb ? "GitHub App + Firebase Cloud (Live)" : "GitHub Pages App (Ready for Firebase)";
  renderSummary({
    critical: assessments.filter((a) => a.risk_level === "CRITICAL").length,
    warning: assessments.filter((a) => a.risk_level === "WARNING").length,
    healthy: assessments.filter((a) => a.risk_level === "HEALTHY").length,
    cold_chain_at_risk: assessments.filter((a) => a.item.cold_chain_required && a.risk_level !== "HEALTHY").length,
  });
  renderTable(assessments);
  renderAuditLogs(state.logs.slice(-12).reverse());
}

function renderSummary(s) {
  document.getElementById("kpi-critical").textContent = s.critical;
  document.getElementById("kpi-warning").textContent = s.warning;
  document.getElementById("kpi-cold").textContent = s.cold_chain_at_risk;
  document.getElementById("kpi-healthy").textContent = s.healthy;
}

function renderTable(assessments) {
  els.tbody.innerHTML = "";
  assessments.forEach((a) => {
    const item = a.item;
    const coldTag = item.cold_chain_required ? `<span class="cold-tag">Cold-Chain 2-8&deg;C</span>` : "";
    let actionHtml = "";
    if (a.suggested_donor_id && a.suggested_transfer_qty > 0) {
      actionHtml += `<button type="button" class="btn-action" data-transfer-from="${a.suggested_donor_id}" data-transfer-to="${item.id}" data-qty="${a.suggested_transfer_qty}">Transfer ${a.suggested_transfer_qty} from ${a.suggested_donor_clinic}</button><br/>`;
    }
    if (a.risk_level !== "HEALTHY" && a.recommended_order_qty > 0) {
      actionHtml += `<button type="button" class="btn-secondary" data-restock-id="${item.id}" data-qty="${a.recommended_order_qty}">Dispatch +${a.recommended_order_qty} from Depot</button>`;
    }
    if (!actionHtml) actionHtml = `<span class="muted">Buffer healthy</span>`;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><span class="pill pill-${a.risk_level}">${a.risk_level}</span></td>
      <td><strong>${item.clinic_name}</strong><br/><span class="muted">${item.district} (${item.distance_km_from_hub} km)</span></td>
      <td><strong>${item.medicine_name}</strong><br/>${coldTag}</td>
      <td><strong>${item.current_stock}</strong> ${item.unit}<br/><span class="muted">ROP: ${a.dynamic_reorder_point} | Burn: ${a.adjusted_daily_burn}/d</span></td>
      <td><strong>${a.days_of_stock_remaining}d</strong></td>
      <td>${actionHtml}</td>`;
    els.tbody.appendChild(tr);
  });
}

function renderAuditLogs(logs) {
  els.auditList.innerHTML = logs.length
    ? logs.map((l) => `<li>[${l.action}] ${l.quantity} ${l.medicine}: ${l.from_clinic} -> ${l.to_clinic} (${l.actor})</li>`).join("")
    : "<li>No dispatches logged yet.</li>";
}

els.tbody.addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.transferFrom) {
    const qty = Number(btn.dataset.qty);
    if (!IS_STATIC_HOST) {
      const res = await fetch("/api/transfer", { method: "POST", headers: { "Content-Type": "application/json", ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}) }, body: JSON.stringify({ from_id: btn.dataset.transferFrom, to_id: btn.dataset.transferTo, quantity: qty, requested_by_persona: state.persona }) });
      const out = await res.json();
      showToast(out.message || out.detail);
    } else {
      const src = state.items.find((i) => i.id === btn.dataset.transferFrom);
      const dst = state.items.find((i) => i.id === btn.dataset.transferTo);
      src.current_stock -= qty; dst.current_stock += qty;
      state.logs.push({ action: "TRANSFER", quantity: qty, medicine: src.medicine_name, from_clinic: src.clinic_name, to_clinic: dst.clinic_name, actor: state.email || state.persona });
      saveLocalState();
      showToast(`Transferred ${qty} ${src.unit} from ${src.clinic_name} to ${dst.clinic_name}.`);
    }
    if (state.email) await saveCloudBackup();
    await refreshDashboard();
  } else if (btn.dataset.restockId) {
    const qty = Number(btn.dataset.qty);
    if (!IS_STATIC_HOST) {
      const res = await fetch("/api/restock", { method: "POST", headers: { "Content-Type": "application/json", ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}) }, body: JSON.stringify({ item_id: btn.dataset.restockId, quantity: qty, requested_by_persona: state.persona }) });
      const out = await res.json();
      showToast(out.message || out.detail);
    } else {
      const dst = state.items.find((i) => i.id === btn.dataset.restockId);
      dst.current_stock += qty;
      state.logs.push({ action: "RESTOCK", quantity: qty, medicine: dst.medicine_name, from_clinic: "Central Depot", to_clinic: dst.clinic_name, actor: state.email || state.persona });
      saveLocalState();
      showToast(`Dispatched +${qty} ${dst.unit} to ${dst.clinic_name}.`);
    }
    if (state.email) await saveCloudBackup();
    await refreshDashboard();
  }
});

async function sendAssistantMessage(text) {
  const userDiv = document.createElement("div");
  userDiv.className = "msg user";
  userDiv.textContent = `You (${state.persona}): ${text}`;
  els.chatLog.appendChild(userDiv);

  let data;
  if (!IS_STATIC_HOST) {
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: text, persona: state.persona, simulation: state.simulation }) });
      if (res.ok) data = await res.json();
    } catch (_) {}
  }
  if (!data) {
    const assessments = evaluateLocalNetwork(state.items, state.simulation);
    data = { reply: buildLocalAssistantReply(text, state.persona, assessments), engine: "Contextual Prevention Engine (App)" };
  }

  els.assistantEngine.textContent = `Engine: ${data.engine}`;
  const botDiv = document.createElement("div");
  botDiv.className = "msg bot";
  botDiv.textContent = data.reply;
  els.chatLog.appendChild(botDiv);
  els.chatLog.scrollTop = els.chatLog.scrollHeight;
}

els.chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = els.chatInput.value.trim();
  if (!q) return;
  els.chatInput.value = "";
  await sendAssistantMessage(q);
});
document.querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => sendAssistantMessage(c.dataset.prompt)));
els.persona.addEventListener("change", () => { state.persona = els.persona.value; sendAssistantMessage(`Switched role to ${state.persona}. What is my top priority?`); });
els.demandSlider.addEventListener("input", () => { state.simulation.demand_multiplier = Number(els.demandSlider.value); els.demandVal.textContent = `${state.simulation.demand_multiplier.toFixed(1)}x`; refreshDashboard(); });
els.delaySlider.addEventListener("input", () => { state.simulation.lead_time_delay_days = Number(els.delaySlider.value); els.delayVal.textContent = `${state.simulation.lead_time_delay_days} days`; refreshDashboard(); });
els.coldCheck.addEventListener("change", () => { state.simulation.cold_chain_disruption = els.coldCheck.checked; refreshDashboard(); });

updateAuthUI();
refreshDashboard();
sendAssistantMessage("Give me a quick network stockout briefing.");