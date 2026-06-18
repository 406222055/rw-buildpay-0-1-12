const state = {
  data: null,
  selectedProjectId: "",
  selectedUserId: "u-contractor",
  currentPage: "projects",
  fundData: null,
  fundFilters: {
    projectId: "all",
    startDate: "",
    endDate: ""
  }
};

const els = {
  stats: document.querySelector("#stats"),
  roleSelect: document.querySelector("#roleSelect"),
  projectList: document.querySelector("#projectList"),
  projectSummary: document.querySelector("#projectSummary"),
  flow: document.querySelector("#flow"),
  updatedAt: document.querySelector("#updatedAt"),
  timeline: document.querySelector("#timeline"),
  toast: document.querySelector("#toast"),
  reloadBtn: document.querySelector("#reloadBtn"),
  progressForm: document.querySelector("#progressForm"),
  acceptanceForm: document.querySelector("#acceptanceForm"),
  reviewForm: document.querySelector("#reviewForm"),
  settlementForm: document.querySelector("#settlementForm"),
  settlementReviewForm: document.querySelector("#settlementReviewForm"),
  payForm: document.querySelector("#payForm"),
  navButtons: document.querySelectorAll(".nav button"),
  pages: document.querySelectorAll(".page"),
  fundProjectFilter: document.querySelector("#fundProjectFilter"),
  fundStartDate: document.querySelector("#fundStartDate"),
  fundEndDate: document.querySelector("#fundEndDate"),
  fundQueryBtn: document.querySelector("#fundQueryBtn"),
  fundResetBtn: document.querySelector("#fundResetBtn"),
  fundTotalCount: document.querySelector("#fundTotalCount"),
  fundTotalReceivable: document.querySelector("#fundTotalReceivable"),
  fundTotalPaid: document.querySelector("#fundTotalPaid"),
  fundBalance: document.querySelector("#fundBalance"),
  fundAlert: document.querySelector("#fundAlert"),
  fundTableBody: document.querySelector("#fundTableBody"),
  fundRecordCount: document.querySelector("#fundRecordCount")
};

function money(value) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    maximumFractionDigits: 0
  }).format(value);
}

function dateTime(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function showToast(message, type = "info") {
  els.toast.textContent = message;
  els.toast.style.background = type === "error" ? "#9a3412" : "#111827";
  els.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => els.toast.classList.remove("show"), 2800);
}

function currentProject() {
  return state.data?.projects.find(project => project.id === state.selectedProjectId) || state.data?.projects[0];
}

function currentUser() {
  return state.data?.users.find(user => user.id === state.selectedUserId) || state.data?.users[0];
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || "请求失败");
  }
  return payload;
}

async function loadData(keepSelection = true) {
  state.data = await request("/api/overview");
  if (!keepSelection || !state.data.projects.some(project => project.id === state.selectedProjectId)) {
    state.selectedProjectId = state.data.projects[0]?.id || "";
  }
  render();
}

function badgeClass(status) {
  if (["accepted", "settled"].includes(status)) return "green";
  if (["acceptance_requested", "settlement_requested", "ready_acceptance"].includes(status)) return "amber";
  if (["rectifying"].includes(status)) return "red";
  return "";
}

function renderStats() {
  const { stats } = state.data;
  els.stats.innerHTML = [
    ["项目数", stats.projectCount],
    ["合同总额", money(stats.totalContract)],
    ["已付金额", money(stats.totalPaid)],
    ["待验收", stats.pendingAcceptance],
    ["待结算", stats.pendingSettlement]
  ]
    .map(([label, value]) => `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`)
    .join("");
}

function renderUsers() {
  els.roleSelect.innerHTML = state.data.users
    .map(user => `<option value="${user.id}">${user.name}｜${user.title}</option>`)
    .join("");
  els.roleSelect.value = state.selectedUserId;
}

function renderProjectList() {
  els.projectList.innerHTML = state.data.projects
    .map(project => {
      const active = project.id === state.selectedProjectId ? " active" : "";
      return `
        <button class="project-card${active}" type="button" data-project-id="${project.id}">
          <strong>${project.name}</strong>
          <div class="project-meta">
            <span>${project.code} · ${project.owner}</span>
            <span class="badge ${badgeClass(project.status)}">${project.statusText}</span>
            <span>${project.stage} · ${project.progress}%</span>
          </div>
        </button>
      `;
    })
    .join("");
}

function renderSummary(project) {
  els.projectSummary.innerHTML = `
    <div class="summary-grid">
      <div class="summary-main">
        <h2>${project.name}</h2>
        <p>${project.code} · ${project.contractor} · ${project.supervisor}</p>
        <div class="progress-bar"><div class="progress-fill" style="width:${project.progress}%"></div></div>
      </div>
      <div class="mini"><span>合同金额</span><strong>${money(project.contractAmount)}</strong></div>
      <div class="mini"><span>已支付</span><strong>${money(project.paidAmount)}</strong></div>
      <div class="mini"><span>截止日期</span><strong>${project.deadline}</strong></div>
    </div>
  `;
  els.updatedAt.textContent = `更新于 ${dateTime(project.updatedAt)}`;
}

function renderFlow(project) {
  const indexByStatus = {
    in_progress: 0,
    ready_acceptance: 1,
    acceptance_requested: 1,
    rectifying: 0,
    accepted: 2,
    settlement_requested: 3,
    settled: 4
  };
  const activeIndex = indexByStatus[project.status] ?? 0;
  const steps = ["施工进度", "申请验收", "验收通过", "申请结算", "完成结算"];
  els.flow.innerHTML = steps
    .map((name, index) => {
      const cls = index < activeIndex ? "done" : index === activeIndex ? "current" : "";
      return `<div class="flow-step ${cls}"><span>步骤 ${index + 1}</span><strong>${name}</strong></div>`;
    })
    .join("");
}

function renderTimeline(project) {
  const events = [...project.events].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  els.timeline.innerHTML = `
    <div class="timeline">
      ${events
        .map(event => `
          <div class="event">
            <strong>${event.type}</strong>
            <p>${event.actor}：${event.message}</p>
            <time>${dateTime(event.createdAt)}</time>
          </div>
        `)
        .join("")}
    </div>
  `;
}

function setFormDisabled(form, disabled) {
  form.setAttribute("aria-disabled", disabled ? "true" : "false");
  [...form.elements].forEach(element => {
    if (element.tagName !== "BUTTON") return;
    element.disabled = disabled;
  });
}

function renderForms(project) {
  els.progressForm.progress.value = project.progress;
  els.progressForm.stage.value = project.stage;
  els.progressForm.summary.value = "";
  els.progressForm.blockers.value = "";

  els.acceptanceForm.scope.value = project.name;
  els.acceptanceForm.evidence.value = "";
  els.reviewForm.comment.value = "";
  els.settlementForm.requestedAmount.value = Math.max(project.contractAmount - project.paidAmount, 1);
  els.settlementForm.deduction.value = 0;
  els.settlementForm.reason.value = "";
  els.settlementReviewForm.reviewComment.value = "";
  els.payForm.payComment.value = "";

  const hasPendingAcceptance = project.acceptanceRequests.some(item => item.status === "pending");
  const hasApprovedAcceptance = project.acceptanceRequests.some(item => item.status === "approved");
  const hasPendingSettlement = project.settlementRequests.some(item => item.status === "pending");
  const hasReviewedSettlement = project.settlementRequests.some(item => item.status === "reviewed");
  const hasPaidSettlement = project.settlementRequests.some(item => item.status === "paid");

  setFormDisabled(els.progressForm, project.status === "settled");
  setFormDisabled(els.acceptanceForm, project.progress < 100 || hasPendingAcceptance || hasApprovedAcceptance);
  setFormDisabled(els.reviewForm, !hasPendingAcceptance);
  setFormDisabled(els.settlementForm, !hasApprovedAcceptance || hasPendingSettlement || hasReviewedSettlement || hasPaidSettlement);
  setFormDisabled(els.settlementReviewForm, !hasPendingSettlement);
  setFormDisabled(els.payForm, !hasReviewedSettlement);
}

function switchPage(pageName) {
  state.currentPage = pageName;
  els.navButtons.forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === pageName);
  });
  els.pages.forEach(page => {
    page.classList.toggle("active", page.dataset.page === pageName);
  });

  if (pageName === "fund") {
    loadFundLedger();
  }
}

async function loadFundLedger() {
  const params = new URLSearchParams();
  if (state.fundFilters.projectId) params.set("projectId", state.fundFilters.projectId);
  if (state.fundFilters.startDate) params.set("startDate", state.fundFilters.startDate);
  if (state.fundFilters.endDate) params.set("endDate", state.fundFilters.endDate);

  try {
    state.fundData = await request(`/api/fund-ledger?${params.toString()}`);
    renderFundProjectOptions();
    renderFundLedger();
  } catch (error) {
    showToast(error.message, "error");
  }
}

function renderFundProjectOptions() {
  if (!state.fundData?.projects) return;
  const currentValue = els.fundProjectFilter.value || state.fundFilters.projectId;
  els.fundProjectFilter.innerHTML = `<option value="all">全部项目</option>` +
    state.fundData.projects.map(p => `<option value="${p.id}">${p.code} · ${p.name}</option>`).join("");
  els.fundProjectFilter.value = currentValue;
}

function renderFundLedger() {
  if (!state.fundData) return;
  const { records, summary } = state.fundData;

  els.fundTotalCount.textContent = summary.totalCount;
  els.fundTotalReceivable.textContent = money(summary.totalReceivable);
  els.fundTotalPaid.textContent = money(summary.totalPaid);
  els.fundBalance.textContent = money(summary.balance);
  els.fundRecordCount.textContent = `共 ${records.length} 条记录`;

  const listReceivable = records.filter(r => r.direction === "receivable").reduce((sum, r) => sum + r.amount, 0);
  const listPaid = records.filter(r => r.direction === "paid").reduce((sum, r) => sum + r.amount, 0);
  const isDataConsistent = Math.abs(listReceivable - summary.totalReceivable) < 0.01 &&
    Math.abs(listPaid - summary.totalPaid) < 0.01;

  els.fundAlert.style.display = isDataConsistent ? "none" : "flex";

  if (records.length === 0) {
    els.fundTableBody.innerHTML = `<tr><td colspan="6" class="empty-state">暂无数据</td></tr>`;
    return;
  }

  els.fundTableBody.innerHTML = records.map(record => {
    let amountClass = "amount-none";
    let amountDisplay = money(record.amount);
    if (record.direction === "receivable") {
      amountClass = "amount-receivable";
      amountDisplay = `+${money(record.amount)}`;
    } else if (record.direction === "paid") {
      amountClass = "amount-paid";
      amountDisplay = `-${money(record.amount)}`;
    }

    let typeClass = "type-submit";
    if (record.type === "settlement_submit") typeClass = "type-submit";
    else if (record.type === "settlement_review") typeClass = "type-review";
    else if (record.type === "settlement_pay") typeClass = "type-pay";

    return `
      <tr>
        <td class="time-col">${dateTimeFull(record.createdAt)}</td>
        <td class="project-col">
          <div class="project-name">${record.projectName}</div>
          <div class="project-code">${record.projectCode}</div>
        </td>
        <td><span class="fund-type ${typeClass}">${record.typeText}</span></td>
        <td>${record.actor}</td>
        <td class="amount-col ${amountClass}">${amountDisplay}</td>
        <td class="remark-col">${record.remark || "-"}</td>
      </tr>
    `;
  }).join("");
}

function dateTimeFull(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function render() {
  if (!state.data) return;
  const project = currentProject();
  renderStats();
  renderUsers();
  renderProjectList();
  renderSummary(project);
  renderFlow(project);
  renderTimeline(project);
  renderForms(project);
}

async function postAction(path, body) {
  const payload = await request(path, {
    method: "POST",
    body: JSON.stringify(body)
  });
  state.data.projects = state.data.projects.map(project => (project.id === payload.project.id ? payload.project : project));
  render();
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function bindEvents() {
  els.navButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      switchPage(btn.dataset.page);
    });
  });

  els.fundQueryBtn.addEventListener("click", () => {
    state.fundFilters.projectId = els.fundProjectFilter.value;
    state.fundFilters.startDate = els.fundStartDate.value;
    state.fundFilters.endDate = els.fundEndDate.value;
    loadFundLedger();
  });

  els.fundResetBtn.addEventListener("click", () => {
    state.fundFilters = { projectId: "all", startDate: "", endDate: "" };
    els.fundProjectFilter.value = "all";
    els.fundStartDate.value = "";
    els.fundEndDate.value = "";
    loadFundLedger();
  });

  els.roleSelect.addEventListener("change", event => {
    state.selectedUserId = event.target.value;
    render();
  });

  els.reloadBtn.addEventListener("click", () => {
    loadData(true).then(() => showToast("已刷新")).catch(error => showToast(error.message, "error"));
  });

  els.projectList.addEventListener("click", event => {
    const card = event.target.closest("[data-project-id]");
    if (!card) return;
    state.selectedProjectId = card.dataset.projectId;
    render();
  });

  els.progressForm.addEventListener("submit", async event => {
    event.preventDefault();
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.progressForm);
    body.progress = Number(body.progress);
    body.reporter = user.name;
    try {
      await postAction(`/api/projects/${project.id}/progress`, body);
      showToast("进度已提交");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.acceptanceForm.addEventListener("submit", async event => {
    event.preventDefault();
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.acceptanceForm);
    body.requestedBy = user.name;
    try {
      await postAction(`/api/projects/${project.id}/acceptance`, body);
      showToast("验收申请已提交");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.reviewForm.addEventListener("submit", async event => {
    event.preventDefault();
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.reviewForm);
    body.reviewedBy = user.name;
    try {
      await postAction(`/api/projects/${project.id}/acceptance-review`, body);
      showToast("验收结论已提交");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.settlementForm.addEventListener("submit", async event => {
    event.preventDefault();
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.settlementForm);
    body.requestedAmount = Number(body.requestedAmount);
    body.deduction = Number(body.deduction || 0);
    body.requestedBy = user.name;
    try {
      await postAction(`/api/projects/${project.id}/settlement`, body);
      showToast("结算申请已提交");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.settlementReviewForm.addEventListener("submit", async event => {
    event.preventDefault();
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.settlementReviewForm);
    body.reviewedBy = user.name;
    try {
      await postAction(`/api/projects/${project.id}/settlement-review`, body);
      showToast("结算审批已提交");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.payForm.addEventListener("submit", async event => {
    event.preventDefault();
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.payForm);
    body.paidBy = user.name;
    try {
      await postAction(`/api/projects/${project.id}/settlement-pay`, body);
      showToast("结算已确认");
    } catch (error) {
      showToast(error.message, "error");
    }
  });
}

bindEvents();
loadData(false).catch(error => showToast(error.message, "error"));
