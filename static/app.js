const state = {
  persona: "state_coordinator",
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
};

function showToast(msg) {
  els.toast.textContent = msg;
  setTimeout(() => {
    if (els.toast.textContent === msg) els.toast.textContent = "";
  }, 5000);
}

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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        from_id: btn.dataset.transferFrom,
        to_id: btn.dataset.transferTo,
        quantity: Number(btn.dataset.qty),
        requested_by_persona: state.persona,
      }),
    });
    const out = await res.json();
    showToast(out.message || out.detail);
    await refreshDashboard();
  } else if (btn.dataset.restockId) {
    const res = await fetch("/api/restock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        item_id: btn.dataset.restockId,
        quantity: Number(btn.dataset.qty),
        requested_by_persona: state.persona,
      }),
    });
    const out = await res.json();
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

refreshDashboard();
sendAssistantMessage("Give me a quick network stockout briefing.");