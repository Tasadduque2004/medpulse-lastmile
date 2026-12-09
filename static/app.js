const state = {
  persona: "state_coordinator",
  token: localStorage.getItem("medpulse_token") || null,
  email: localStorage.getItem("medpulse_email") || null,
  lastBackup: localStorage.getItem("medpulse_backup") || null,
  authMode: "login",
  simulation: {
    demand_multiplier: 1.0,
    lead_time_delay_days: 0,
    cold_chain_disruption: false,
  },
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

function authHeaders() {
  const headers = { "Content-Type": "application/json" };
  if (state.token) headers["Authorization"] = `Bearer ${state.token}`;
  return headers;
}

function showToast(msg) {
  els.toast.textContent = msg;
  setTimeout(() => {
    if (els.toast.textContent === msg) els.toast.textContent = "";
  }, 5000);
}

function updateAuthUI() {
  if (state.token && state.email) {
    els.openAuthBtn.classList.add("hidden");
    els.userPill.classList.remove("hidden");
    els.userEmailLabel.textContent = state.email;
    els.userAvatar.textContent = state.email.charAt(0).toUpperCase();
    els.syncDot.classList.add("online");
    els.backupTitle.textContent = `Cloud Backup Active (${state.email})`;
    els.backupSub.textContent = state.lastBackup
      ? `Last synced to Firebase Cloud: ${new Date(state.lastBackup).toLocaleString()}`
      : "Connected! Click 'Backup Now' or execute any stock transfer to auto-backup.";
    els.backupNowBtn.disabled = false;
    els.restoreBtn.disabled = false;
  } else {
    els.openAuthBtn.classList.remove("hidden");
    els.userPill.classList.add("hidden");
    els.syncDot.classList.remove("online");
    els.backupTitle.textContent = "Cloud Backup Locked (Guest Mode)";
    els.backupSub.textContent = "Sign in with your email to enable Firebase Cloud Backup & Restore.";
    els.backupNowBtn.disabled = true;
    els.restoreBtn.disabled = true;
  }
}

function setAuthMode(mode) {
  state.authMode = mode;
  els.authError.textContent = "";
  if (mode === "register") {
    els.tabRegister.classList.add("active");
    els.tabLogin.classList.remove("active");
    els.clinicField.classList.remove("hidden");
    els.authSubmitBtn.textContent = "Create Account & Enable Cloud Backup";
  } else {
    els.tabLogin.classList.add("active");
    els.tabRegister.classList.remove("active");
    els.clinicField.classList.add("hidden");
    els.authSubmitBtn.textContent = "Sign In & Sync Cloud";
  }
}

els.openAuthBtn.addEventListener("click", () => els.authModal.classList.remove("hidden"));
els.closeAuthBtn.addEventListener("click", () => els.authModal.classList.add("hidden"));
els.tabLogin.addEventListener("click", () => setAuthMode("login"));
els.tabRegister.addEventListener("click", () => setAuthMode("register"));

async function performAuth(endpoint, payload) {
  els.authError.textContent = "";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    els.authError.textContent = data.detail || "Authentication failed.";
    return;
  }
  state.token = data.token;
  state.email = data.email;
  state.lastBackup = data.last_backup || null;
  localStorage.setItem("medpulse_token", state.token);
  localStorage.setItem("medpulse_email", state.email);
  if (state.lastBackup) localStorage.setItem("medpulse_backup", state.lastBackup);
  els.authModal.classList.add("hidden");
  updateAuthUI();
  showToast(`Signed in as ${state.email}. Cloud Backup enabled.`);
}

els.authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const endpoint = state.authMode === "register" ? "/api/auth/register" : "/api/auth/login";
  await performAuth(endpoint, {
    email: els.authEmail.value.trim(),
    password: els.authPassword.value,
    clinic_label: els.authClinic.value.trim() || "Last-Mile Health Node",
  });
});

els.demoLoginBtn.addEventListener("click", async () => {
  await performAuth("/api/auth/login", {
    email: "demo.phc@medpulse.health",
    password: "MedPulse@2026",
  });
});

els.logoutBtn.addEventListener("click", () => {
  state.token = null;
  state.email = null;
  state.lastBackup = null;
  localStorage.removeItem("medpulse_token");
  localStorage.removeItem("medpulse_email");
  localStorage.removeItem("medpulse_backup");
  updateAuthUI();
  showToast("Signed out.");
});

els.backupNowBtn.addEventListener("click", async () => {
  const res = await fetch("/api/backup/save", { method: "POST", headers: authHeaders() });
  const data = await res.json();
  if (res.ok) {
    state.lastBackup = data.updated_at;
    localStorage.setItem("medpulse_backup", state.lastBackup);
    updateAuthUI();
    showToast(data.message);
  } else {
    showToast(data.detail || "Backup failed.");
  }
});

els.restoreBtn.addEventListener("click", async () => {
  const res = await fetch("/api/backup/restore", { method: "POST", headers: authHeaders() });
  const data = await res.json();
  if (res.ok) {
    showToast(data.message);
    await refreshDashboard();
  } else {
    showToast(data.detail || "No backup found yet.");
  }
});

async function refreshDashboard() {
  const res = await fetch("/api/dashboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state.simulation),
  });
  const data = await res.json();

  els.badge.textContent = data.storage_backend;
  document.getElementById("kpi-critical").textContent = data.summary.critical;
  document.getElementById("kpi-warning").textContent = data.summary.warning;
  document.getElementById("kpi-cold").textContent = data.summary.cold_chain_at_risk;
  document.getElementById("kpi-healthy").textContent = data.summary.healthy;

  renderTable(data.assessments);
  renderAuditLogs(data.audit_logs);
}

function renderTable(assessments) {
  els.tbody.innerHTML = "";
  assessments.forEach((a) => {
    const tr = document.createElement("tr");
    const item = a.item;

    const coldTag = item.cold_chain_required ? `<span class="cold-tag">Cold-Chain 2-8&deg;C</span>` : "";
    let actionHtml = "";
    if (a.suggested_donor_id && a.suggested_transfer_qty > 0) {
      actionHtml += `<button type="button" class="btn-action" data-transfer-from="${a.suggested_donor_id}" data-transfer-to="${item.id}" data-qty="${a.suggested_transfer_qty}">Transfer ${a.suggested_transfer_qty} from ${a.suggested_donor_clinic}</button><br/>`;
    }
    if (a.risk_level !== "HEALTHY" && a.recommended_order_qty > 0) {
      actionHtml += `<button type="button" class="btn-secondary" data-restock-id="${item.id}" data-qty="${a.recommended_order_qty}">Dispatch +${a.recommended_order_qty} from Depot</button>`;
    }
    if (!actionHtml) {
      actionHtml = `<span class="muted">Buffer healthy</span>`;
    }

    tr.innerHTML = `
      <td><span class="pill pill-${a.risk_level}">${a.risk_level}</span></td>
      <td><strong>${item.clinic_name}</strong><br/><span class="muted">${item.district} (${item.distance_km_from_hub} km)</span></td>
      <td><strong>${item.medicine_name}</strong><br/>${coldTag}</td>
      <td><strong>${item.current_stock}</strong> ${item.unit}<br/><span class="muted">ROP: ${a.dynamic_reorder_point} | Burn: ${a.adjusted_daily_burn}/d</span></td>
      <td><strong>${a.days_of_stock_remaining}d</strong></td>
      <td>${actionHtml}</td>
    `;
    els.tbody.appendChild(tr);
  });
}

function renderAuditLogs(logs) {
  els.auditList.innerHTML = "";
  if (!logs.length) {
    els.auditList.innerHTML = "<li>No dispatches logged yet.</li>";
    return;
  }
  logs.forEach((log) => {
    const li = document.createElement("li");
    li.textContent = `[${log.action}] ${log.quantity} ${log.medicine}: ${log.from_clinic} -> ${log.to_clinic} (${log.actor})`;
    els.auditList.appendChild(li);
  });
}

els.tbody.addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  if (btn.dataset.transferFrom) {
    const res = await fetch("/api/transfer", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        from_id: btn.dataset.transferFrom,
        to_id: btn.dataset.transferTo,
        quantity: Number(btn.dataset.qty),
        requested_by_persona: state.persona,
      }),
    });
    const out = await res.json();
    if (out.last_backup) {
      state.lastBackup = out.last_backup;
      localStorage.setItem("medpulse_backup", state.lastBackup);
      updateAuthUI();
    }
    showToast(out.message || out.detail);
    await refreshDashboard();
  } else if (btn.dataset.restockId) {
    const res = await fetch("/api/restock", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        item_id: btn.dataset.restockId,
        quantity: Number(btn.dataset.qty),
        requested_by_persona: state.persona,
      }),
    });
    const out = await res.json();
    if (out.last_backup) {
      state.lastBackup = out.last_backup;
      localStorage.setItem("medpulse_backup", state.lastBackup);
      updateAuthUI();
    }
    showToast(out.message || out.detail);
    await refreshDashboard();
  }
});

async function sendAssistantMessage(text) {
  const userDiv = document.createElement("div");
  userDiv.className = "msg user";
  userDiv.textContent = `You (${state.persona}): ${text}`;
  els.chatLog.appendChild(userDiv);

  const res = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: text,
      persona: state.persona,
      simulation: state.simulation,
    }),
  });
  const data = await res.json();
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

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => sendAssistantMessage(chip.dataset.prompt));
});

els.persona.addEventListener("change", () => {
  state.persona = els.persona.value;
  sendAssistantMessage(`Switched role to ${state.persona}. What is my top priority?`);
});

els.demandSlider.addEventListener("input", () => {
  state.simulation.demand_multiplier = Number(els.demandSlider.value);
  els.demandVal.textContent = `${state.simulation.demand_multiplier.toFixed(1)}x`;
  refreshDashboard();
});

els.delaySlider.addEventListener("input", () => {
  state.simulation.lead_time_delay_days = Number(els.delaySlider.value);
  els.delayVal.textContent = `${state.simulation.lead_time_delay_days} days`;
  refreshDashboard();
});

els.coldCheck.addEventListener("change", () => {
  state.simulation.cold_chain_disruption = els.coldCheck.checked;
  refreshDashboard();
});

updateAuthUI();
refreshDashboard();
sendAssistantMessage("Give me a quick network stockout briefing.");