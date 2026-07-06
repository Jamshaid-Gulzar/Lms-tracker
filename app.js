const STORAGE_KEY = 'lmsQaTrackerData';

const defaultTasks = {
    weekly: [
        { id: 'w1', name: "Staging Environment Setup", procedure: "Create a fresh staging site clone from the live production environment before applying any changes.", completed: false, executionTime: "", isCustom: false },
        { id: 'w2', name: "Core Plugin Updates", procedure: "Update all outdated core plugins on the staging site. Verify there are no critical plugin errors or fatal crashes.", completed: false, executionTime: "", isCustom: false },
        { id: 'w3', name: "Theme Core Updates", procedure: "Update the active theme/child theme on the staging site. Ensure layout customizer settings remain intact.", completed: false, executionTime: "", isCustom: false },
        { id: 'w4', name: "User Authentication Flow Test", procedure: "Log in as a standard student/user test account. Verify the frontend login redirect flows smoothly to the user dashboard.", completed: false, executionTime: "", isCustom: false },
        { id: 'w5', name: "Password Reset Mechanism", procedure: "Test the 'Forgot Password' / Password Reset workflow. Ensure the system triggers the recovery email correctly.", completed: false, executionTime: "", isCustom: false },
        { id: 'w6', name: "Course Interface Visual Review", procedure: "Enroll in courses randomly and review 3 to 4 different course structures. Ensure the interface layout, sidebar navigation, and video/text content blocks load cleanly.", completed: false, executionTime: "", isCustom: false },
        { id: 'w7', name: "Quiz & Progress Logic Audit", procedure: "Complete 3 to 4 random quizzes within the courses. Verify that course progression updates correctly and hits 100% completion upon finishing all elements.", completed: false, executionTime: "", isCustom: false },
        { id: 'w8', name: "Navigation Controls Validation", procedure: "Test core navigational buttons on multiple lessons: 'Mark Complete' functionality, 'Next Course/Lesson', and 'Previous Course/Lesson' transitions.", completed: false, executionTime: "", isCustom: false },
        { id: 'w9', name: "Live Production Synchronization", procedure: "Once everything passes on staging with 100% accuracy, replicate all updates on the live production site and repeat the entire checklist on live to ensure stability.", completed: false, executionTime: "", isCustom: false }
    ],
    daily: [
        { id: 'd1', name: "English Version Visual Audit", procedure: "Open and visually audit all main pages in English. Check overall page structure, typography, broken media/images, and verify zero 404 navigation errors.", completed: false, executionTime: "", isCustom: false },
        { id: 'd2', name: "Arabic Version Layout Audit (RTL)", procedure: "Open and visually audit all pages translated into Arabic. Verify Right-to-Left (RTL) layout renders perfectly with proper alignment, no overlapping texts, and flawless URL routing.", completed: false, executionTime: "", isCustom: false }
    ],
    client: []
};

const defaultData = {
    hourlyRate: 300,
    current: {
        weekly: { tasks: JSON.parse(JSON.stringify(defaultTasks.weekly)), totalTime: { hours: '', mins: '' } },
        daily:  { tasks: JSON.parse(JSON.stringify(defaultTasks.daily)),  totalTime: { hours: '', mins: '' } },
        client: { tasks: [],                                               totalTime: { hours: '', mins: '' } }
    },
    archives: [],
    paymentHistory: []
};

let appData = null;
let currentTab = 'weekly';
let currentHistoryTab = 'weekly';

// DOM Elements
const tabs          = document.querySelectorAll('.tabs-container > .tab-btn');
const tabContents   = document.querySelectorAll('.content-area > .tab-content');
const tbodyWeekly   = document.getElementById('tbody-weekly');
const tbodyDaily    = document.getElementById('tbody-daily');
const tbodyClient   = document.getElementById('tbody-client');

const historyListWeekly = document.getElementById('history-list-weekly');
const historyListDaily  = document.getElementById('history-list-daily');
const historyListClient = document.getElementById('history-list-client');

// Modal Elements
const modal               = document.getElementById('taskModal');
const modalTitle          = document.getElementById('modalTitle');
const taskForm            = document.getElementById('taskForm');
const taskIdInput         = document.getElementById('taskId');
const taskPipelineInput   = document.getElementById('taskPipeline');
const taskNameInput       = document.getElementById('taskName');
const taskProcedureInput  = document.getElementById('taskProcedure');
const clientTimeInputs    = document.getElementById('clientTimeInputs');
const modalTimeHours      = document.getElementById('modal-time-hours');
const modalTimeMins       = document.getElementById('modal-time-mins');
const cancelModalBtn      = document.getElementById('cancelModalBtn');

const viewArchiveModal  = document.getElementById('viewArchiveModal');
const archiveTitle      = document.getElementById('archiveTitle');
const archiveTime       = document.getElementById('archiveTime');
const archiveTbody      = document.getElementById('archiveTbody');
const archiveStatusBadge= document.getElementById('archiveStatusBadge');

const customConfirmModal = document.getElementById('customConfirmModal');
const customPromptModal  = document.getElementById('customPromptModal');
const customAlertModal   = document.getElementById('customAlertModal');

// ─── Init ────────────────────────────────────────────────────────────────────
function init() {
    loadData();
    // Repopulate weekly/daily defaults if accidentally cleared
    ['weekly', 'daily'].forEach(p => {
        if (!appData.current[p].tasks.length) {
            appData.current[p].tasks = JSON.parse(JSON.stringify(defaultTasks[p]));
        }
    });
    recalculatePipelineTime('client');
    renderTasks('weekly');
    renderTasks('daily');
    renderTasks('client');
    renderHistory();
    renderBilling();
    renderClearedPayments();
    setupEventListeners();
}

// ─── Data ────────────────────────────────────────────────────────────────────
function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        try {
            const parsed = JSON.parse(stored);
            // Legacy migration
            if (parsed.weekly && !parsed.current) {
                appData = JSON.parse(JSON.stringify(defaultData));
                appData.current.weekly.tasks = parsed.weekly;
                appData.current.daily.tasks  = parsed.daily || [];
            } else {
                appData = parsed;
                if (!appData.hourlyRate) appData.hourlyRate = 300;
                if (!appData.paymentHistory) appData.paymentHistory = [];
                if (!appData.current.client) appData.current.client = { tasks: [], totalTime: { hours: '', mins: '' } };

                ['weekly', 'daily', 'client'].forEach(p => {
                    if (typeof appData.current[p].totalTime === 'string')
                        appData.current[p].totalTime = { hours: '', mins: '' };

                    // Migrate timeSpent / clientTime → timeSpent for client tasks
                    appData.current[p].tasks.forEach(t => {
                        if (!t.timeSpent) {
                            t.timeSpent = t.clientTime || { hours: '', mins: '' };
                            delete t.clientTime;
                        }
                    });
                });

                // Ensure archives have paymentStatus
                appData.archives.forEach(a => {
                    if (!a.paymentStatus) a.paymentStatus = 'unpaid';
                    a.tasks.forEach(t => {
                        if (!t.timeSpent) { t.timeSpent = t.clientTime || { hours:'', mins:'' }; delete t.clientTime; }
                    });
                });
            }
        } catch (e) {
            console.error("Storage parse error", e);
            appData = JSON.parse(JSON.stringify(defaultData));
        }
    } else {
        appData = JSON.parse(JSON.stringify(defaultData));
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

function getCurrentDate() { return new Date().toLocaleString(); }

function formatTime(t) {
    if (!t) return '—';
    const h = parseInt(t.hours) || 0, m = parseInt(t.mins) || 0;
    if (!h && !m) return '—';
    const parts = [];
    if (h) parts.push(`${h} hr${h > 1 ? 's' : ''}`);
    if (m) parts.push(`${m} min${m > 1 ? 's' : ''}`);
    return parts.join(' ');
}

function getPipelineName(p) {
    return p === 'weekly' ? 'Weekly Pipeline' : p === 'daily' ? 'Daily Audit' : 'Client Task';
}

function recalculatePipelineTime(pipeline) {
    let total = 0;
    appData.current[pipeline].tasks.forEach(t => {
        total += (parseInt(t.timeSpent?.hours) || 0) * 60 + (parseInt(t.timeSpent?.mins) || 0);
    });
    const h = Math.floor(total / 60), m = total % 60;
    appData.current[pipeline].totalTime = { hours: h || '', mins: m || '' };
    saveData();
    const hEl = document.getElementById(`time-hours-${pipeline}`);
    const mEl = document.getElementById(`time-mins-${pipeline}`);
    if (hEl) hEl.value = h || '';
    if (mEl) mEl.value = m || '';
}

// ─── Custom Modals ───────────────────────────────────────────────────────────
window.showConfirm = function(title, msg, onOk) {
    document.getElementById('confirmTitle').textContent   = title;
    document.getElementById('confirmMessage').textContent = msg;
    customConfirmModal.classList.add('active');
    const ok  = document.getElementById('confirmOkBtn');
    const can = document.getElementById('confirmCancelBtn');
    const cleanup = () => { ok.replaceWith(ok.cloneNode(true)); can.replaceWith(can.cloneNode(true)); };
    document.getElementById('confirmOkBtn').addEventListener('click', () => { cleanup(); customConfirmModal.classList.remove('active'); onOk && onOk(); });
    document.getElementById('confirmCancelBtn').addEventListener('click', () => { cleanup(); customConfirmModal.classList.remove('active'); });
};

window.showPrompt = function(title, msg, onOk) {
    document.getElementById('promptTitle').textContent   = title;
    document.getElementById('promptMessage').textContent = msg;
    const inp = document.getElementById('promptInput');
    inp.value = '';
    customPromptModal.classList.add('active');
    inp.focus();
    const ok  = document.getElementById('promptOkBtn');
    const can = document.getElementById('promptCancelBtn');
    const cleanup = () => { ok.replaceWith(ok.cloneNode(true)); can.replaceWith(can.cloneNode(true)); };
    document.getElementById('promptOkBtn').addEventListener('click', () => {
        const v = inp.value.trim();
        if (v) { cleanup(); customPromptModal.classList.remove('active'); onOk && onOk(v); }
    });
    document.getElementById('promptCancelBtn').addEventListener('click', () => { cleanup(); customPromptModal.classList.remove('active'); });
};

window.showAlert = function(title, msg) {
    document.getElementById('alertTitle').textContent   = title;
    document.getElementById('alertMessage').textContent = msg;
    customAlertModal.classList.add('active');
    const ok = document.getElementById('alertOkBtn');
    const cleanup = () => ok.replaceWith(ok.cloneNode(true));
    document.getElementById('alertOkBtn').addEventListener('click', () => { cleanup(); customAlertModal.classList.remove('active'); });
};

// ─── Render Tasks ────────────────────────────────────────────────────────────
function renderTasks(pipeline) {
    const tbody = pipeline === 'weekly' ? tbodyWeekly : pipeline === 'daily' ? tbodyDaily : tbodyClient;
    if (!tbody) return;
    tbody.innerHTML = '';

    const hEl = document.getElementById(`time-hours-${pipeline}`);
    const mEl = document.getElementById(`time-mins-${pipeline}`);
    if (hEl) hEl.value = appData.current[pipeline].totalTime.hours || '';
    if (mEl) mEl.value = appData.current[pipeline].totalTime.mins  || '';

    if (!appData.current[pipeline].tasks.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="empty-state" style="border:none;">No tasks available. Click 'Add Task' to begin.</td></tr>`;
        return;
    }

    appData.current[pipeline].tasks.forEach(task => {
        const tr = document.createElement('tr');
        if (task.completed) tr.classList.add('completed');

        let statusHtml, timeHtml;

        if (pipeline === 'client') {
            statusHtml = `<div style="color:var(--accent-emerald);display:flex;align-items:center;justify-content:center;background:rgba(16,185,129,0.1);width:24px;height:24px;border-radius:6px;border:1px solid var(--accent-emerald);">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>`;
            timeHtml = `<div style="font-weight:500;">${formatTime(task.timeSpent)}</div>
                        <div style="font-size:0.78rem;color:var(--text-muted);">${task.executionTime || ''}</div>`;
        } else {
            statusHtml = `<label class="checkbox-wrapper"><input type="checkbox" ${task.completed ? 'checked' : ''} onchange="toggleTask('${pipeline}','${task.id}')"><span class="checkmark"></span></label>`;
            timeHtml   = `<input type="text" class="table-input" value="${task.executionTime || ''}" placeholder="Date & Time" onblur="updateField('${pipeline}','${task.id}','executionTime',this.value)">`;
        }

        const canDelete = task.isCustom || pipeline === 'client';

        tr.innerHTML = `
            <td>${statusHtml}</td>
            <td class="task-name">${task.name}</td>
            <td class="task-procedure">${task.procedure}</td>
            <td>${timeHtml}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-icon" onclick="openEditModal('${pipeline}','${task.id}')" title="Edit">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    ${canDelete ? `<button class="btn btn-icon btn-danger" onclick="deleteTask('${pipeline}','${task.id}')" title="Delete">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                    </button>` : ''}
                </div>
            </td>`;
        tbody.appendChild(tr);
    });
}

// ─── Render History (tabbed: weekly / daily / client) ────────────────────────
function renderHistory() {
    historyListWeekly.innerHTML = '';
    historyListDaily.innerHTML  = '';
    historyListClient.innerHTML = '';

    const byPipeline = { weekly: [], daily: [], client: [] };

    // Collect archives in reverse so newest first
    [...appData.archives].reverse().forEach((archive) => {
        const realIdx = appData.archives.indexOf(archive);
        if (byPipeline[archive.pipeline] !== undefined) {
            byPipeline[archive.pipeline].push({ archive, realIdx });
        }
    });

    ['weekly', 'daily', 'client'].forEach(p => {
        const listEl = p === 'weekly' ? historyListWeekly : p === 'daily' ? historyListDaily : historyListClient;
        const bulkEl = document.getElementById(`bulk-actions-${p}`);

        if (!byPipeline[p].length) {
            listEl.innerHTML = `<div class="empty-state">No ${getPipelineName(p)} archives yet.</div>`;
            if (bulkEl) bulkEl.style.display = 'none';
            return;
        }

        if (bulkEl) bulkEl.style.display = 'flex';
        const selectAllCb = bulkEl?.querySelector('.select-all-cb');
        if (selectAllCb) selectAllCb.checked = false;

        byPipeline[p].forEach(({ archive, realIdx }) => {
            const badgeClass = archive.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid';
            const badgeText  = archive.paymentStatus === 'paid' ? 'Paid' : 'Unpaid';
            const completed  = archive.tasks.filter(t => t.completed).length;

            const div = document.createElement('div');
            div.className = `history-item ${archive.paymentStatus === 'paid' ? 'paid' : ''}`;
            div.innerHTML = `
                <div style="display:flex;align-items:center;gap:1rem;flex:1;">
                    <input type="checkbox" class="history-checkbox" data-index="${realIdx}" onchange="updateSelectAllStatus('${p}')">
                    <div class="history-info">
                        <h3>
                            ${getPipelineName(archive.pipeline)}
                            <span style="font-size:0.9rem;font-weight:normal;margin-left:0.5rem;color:var(--text-secondary);">${archive.date}</span>
                            <span class="status-badge ${badgeClass}" style="margin-left:0.5rem;">${badgeText}</span>
                        </h3>
                        <p>Total Time Logged: <strong>${formatTime(archive.totalTime)}</strong></p>
                        <p class="stats">${completed} / ${archive.tasks.length} tasks completed</p>
                    </div>
                </div>
                <div class="history-actions" style="display:flex;gap:0.5rem;">
                    <button class="btn btn-secondary" onclick="viewArchive(${realIdx})">View Record</button>
                    <button class="btn btn-icon btn-danger" onclick="deleteArchive(${realIdx})" title="Delete Archive">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                    </button>
                </div>`;
            listEl.appendChild(div);
        });
    });
}

// ─── Bulk Archive Actions ────────────────────────────────────────────────────
window.toggleSelectAllInList = function(pipeline, checked) {
    document.querySelectorAll(`#history-list-${pipeline} .history-checkbox`).forEach(cb => cb.checked = checked);
};

window.updateSelectAllStatus = function(pipeline) {
    const cbs = document.querySelectorAll(`#history-list-${pipeline} .history-checkbox`);
    const selAll = document.querySelector(`#bulk-actions-${pipeline} .select-all-cb`);
    if (selAll) selAll.checked = cbs.length > 0 && [...cbs].every(cb => cb.checked);
};

window.deleteSelectedArchives = function(pipeline) {
    const checked = [...document.querySelectorAll(`#history-list-${pipeline} .history-checkbox:checked`)];
    if (!checked.length) { showAlert("No Selection", "Please select archives to delete."); return; }

    const indices = checked.map(cb => parseInt(cb.dataset.index)).filter(i => !isNaN(i));

    showConfirm("Delete Selected", `Delete ${indices.length} selected archive${indices.length > 1 ? 's' : ''}?`, () => {
        indices.sort((a, b) => b - a).forEach(idx => {
            const archive = appData.archives[idx];
            if (archive) {
                if (archive.pipeline === 'client') {
                    const taskIds = archive.tasks.map(t => t.id);
                    appData.current.client.tasks = appData.current.client.tasks.filter(t => !taskIds.includes(t.id));
                    recalculatePipelineTime('client');
                }
            }
            appData.archives.splice(idx, 1);
        });
        saveData();
        renderTasks('weekly');
        renderTasks('daily');
        renderTasks('client');
        renderHistory();
        renderBilling();
        showAlert("Deleted", `${indices.length} archive${indices.length > 1 ? 's' : ''} deleted successfully.`);
    });
};

// ─── Render Billing ──────────────────────────────────────────────────────────
function renderBilling() {
    document.getElementById('hourlyRateInput').value = appData.hourlyRate;
    const unpaidList = document.getElementById('unpaid-archives-list');
    unpaidList.innerHTML = '';

    let totalMins = 0, count = 0;

    [...appData.archives].reverse().forEach(archive => {
        if (archive.paymentStatus !== 'unpaid') return;
        count++;
        totalMins += (parseInt(archive.totalTime.hours) || 0) * 60 + (parseInt(archive.totalTime.mins) || 0);

        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `
            <div class="history-info">
                <h3>${getPipelineName(archive.pipeline)} <span style="font-size:0.85rem;color:var(--text-secondary);">(${archive.date})</span></h3>
                <p>Time Logged: <strong>${formatTime(archive.totalTime)}</strong></p>
            </div>`;
        unpaidList.appendChild(div);
    });

    if (!count) unpaidList.innerHTML = '<div class="empty-state" style="padding:1.5rem;">All caught up! No unpaid tasks.</div>';

    const h = Math.floor(totalMins / 60), m = totalMins % 60;
    document.getElementById('billingUnpaidTime').textContent = `${h} hrs ${m} mins`;
    document.getElementById('billingEarnings').textContent   = `Rs. ${((totalMins / 60) * appData.hourlyRate).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
    document.getElementById('billingRateDisplay').textContent = appData.hourlyRate;
}

// ─── Window Actions ──────────────────────────────────────────────────────────
window.switchHistoryTab = function(target) {
    currentHistoryTab = target;
    document.querySelectorAll('.history-controls .tab-btn, #history .tabs-container .tab-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.historyTarget === target);
    });
    document.querySelectorAll('.history-content').forEach(c => c.style.display = 'none');
    document.getElementById(`history-content-${target}`).style.display = 'block';
};

window.toggleTask = function(pipeline, id) {
    const task = appData.current[pipeline].tasks.find(t => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    if (task.completed && !task.executionTime) task.executionTime = getCurrentDate();
    saveData();
    renderTasks(pipeline);
};

window.updateField = function(pipeline, id, field, value) {
    const task = appData.current[pipeline].tasks.find(t => t.id === id);
    if (task) { task[field] = value; saveData(); }
};

window.updateTotalTime = function(pipeline) {
    const h = document.getElementById(`time-hours-${pipeline}`).value;
    const m = document.getElementById(`time-mins-${pipeline}`).value;
    appData.current[pipeline].totalTime = { hours: h, mins: m };
    saveData();
};

window.updateHourlyRate = function(value) {
    const rate = parseFloat(value);
    if (!isNaN(rate) && rate > 0) {
        appData.hourlyRate = rate;
        saveData();
        renderBilling();
        showAlert("Rate Updated", `Hourly rate set to Rs. ${rate}.`);
    }
};

window.openEditModal = function(pipeline, id) {
    const task = appData.current[pipeline].tasks.find(t => t.id === id);
    if (!task) return;
    modalTitle.textContent       = "Edit Task";
    taskIdInput.value            = task.id;
    taskPipelineInput.value      = pipeline;
    taskNameInput.value          = task.name;
    taskProcedureInput.value     = task.procedure;
    clientTimeInputs.style.display = pipeline === 'client' ? 'block' : 'none';
    if (pipeline === 'client') {
        modalTimeHours.value = task.timeSpent?.hours || '';
        modalTimeMins.value  = task.timeSpent?.mins  || '';
    }
    modal.classList.add('active');
};

window.deleteTask = function(pipeline, id) {
    showConfirm("Delete Task", "Permanently delete this task?", () => {
        appData.current[pipeline].tasks = appData.current[pipeline].tasks.filter(t => t.id !== id);
        // For client tasks: also remove the linked archive entry
        if (pipeline === 'client') {
            appData.archives = appData.archives.filter(a => a.clientTaskId !== id);
            recalculatePipelineTime(pipeline);
        }
        saveData();
        renderTasks(pipeline);
        renderHistory();
        renderBilling();
        showAlert("Task Deleted", "Task and its billing record removed.");
    });
};

window.archivePipeline = function(pipeline) {
    const name = getPipelineName(pipeline);
    // Client tasks are auto-archived per task — no manual submit needed
    if (pipeline === 'client') {
        showAlert("Not Needed", "Client tasks are automatically recorded in billing when added. No manual submit required!");
        return;
    }
    if (!appData.current[pipeline].tasks.length) {
        showAlert("Cannot Archive", `No tasks in ${name}.`); return;
    }
    const t = appData.current[pipeline].totalTime;
    if (!t.hours && !t.mins) {
        showAlert("No Time Logged", "Please enter total time before archiving."); return;
    }
    showConfirm("Submit & Archive", `Archive ${name}? Time: ${formatTime(t)} will be sent to billing.`, () => {
        appData.archives.push({
            pipeline,
            date: getCurrentDate(),
            totalTime: JSON.parse(JSON.stringify(t)),
            tasks: JSON.parse(JSON.stringify(appData.current[pipeline].tasks)),
            paymentStatus: 'unpaid'
        });
        appData.current[pipeline] = {
            tasks: JSON.parse(JSON.stringify(defaultTasks[pipeline] || [])),
            totalTime: { hours: '', mins: '' }
        };
        saveData();
        renderTasks(pipeline);
        renderHistory();
        renderBilling();
        showAlert("Archived!", `${name} safely archived.`);
    });
};

window.deleteArchive = function(index) {
    showConfirm("Delete Archive", "Permanently delete this record? It will also be removed from billing calculations.", () => {
        const archive = appData.archives[index];
        if (archive) {
            if (archive.pipeline === 'client') {
                const taskIds = archive.tasks.map(t => t.id);
                appData.current.client.tasks = appData.current.client.tasks.filter(t => !taskIds.includes(t.id));
                recalculatePipelineTime('client');
            }
            renderTasks(archive.pipeline);
        }
        appData.archives.splice(index, 1);
        saveData();
        renderHistory();
        renderBilling();
        showAlert("Record Deleted", "Removed from history and billing.");
    });
};

window.viewArchive = function(index) {
    const archive = appData.archives[index];
    if (!archive) return;
    
    archiveTitle.textContent = `${getPipelineName(archive.pipeline)} - ${archive.date}`;
    archiveTime.textContent = `Total Time Taken: ${formatTime(archive.totalTime)}`;
    
    archiveStatusBadge.className = `status-badge ${archive.paymentStatus === 'paid' ? 'status-paid' : 'status-unpaid'}`;
    archiveStatusBadge.textContent = archive.paymentStatus === 'paid' ? 'Paid' : 'Unpaid';

    archiveTbody.innerHTML = '';
    archive.tasks.forEach(task => {
        const tr = document.createElement('tr');
        if (task.completed) tr.classList.add('completed');
        
        let statusHtml = `
            <label class="checkbox-wrapper disabled-checkbox">
                <input type="checkbox" ${task.completed ? 'checked' : ''} disabled>
                <span class="checkmark"></span>
            </label>
        `;

        if (archive.pipeline === 'client') {
            statusHtml = `
                <div style="color: var(--accent-emerald); display: flex; align-items: center; justify-content: center; background: rgba(16,185,129,0.1); width: 24px; height: 24px; border-radius: 6px; border: 1px solid var(--accent-emerald);">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
            `;
        }

        let execHtml = archive.pipeline === 'client' ? `
            <div style="font-weight: 500;">${formatTime(task.timeSpent)}</div>
            <div style="font-size: 0.8rem; opacity: 0.8;">${task.executionTime || '-'}</div>
        ` : (task.executionTime || '-');

        tr.innerHTML = `
            <td>${statusHtml}</td>
            <td class="task-name">${task.name}</td>
            <td class="task-procedure">${task.procedure}</td>
            <td>${execHtml}</td>
        `;
        archiveTbody.appendChild(tr);
    });
    
    viewArchiveModal.classList.add('active');
};

window.closeArchiveModal = function() { viewArchiveModal.classList.remove('active'); };

window.openPaymentSummary = function() {
    const unpaidArchives = appData.archives.filter(a => a.paymentStatus === 'unpaid');
    if (!unpaidArchives.length) {
        showAlert("No Unpaid Tasks", "All archived tasks are already marked as paid!"); return;
    }

    const paymentSummaryModal = document.getElementById('paymentSummaryModal');

    // --- Compute date range ---
    const dates = unpaidArchives.map(a => new Date(a.date)).filter(d => !isNaN(d));
    const earliest = dates.length ? new Date(Math.min(...dates)) : null;
    const latest   = dates.length ? new Date(Math.max(...dates)) : null;
    const dateRangeStr = earliest && latest
        ? (earliest.toDateString() === latest.toDateString()
            ? earliest.toLocaleDateString('en-PK', { day:'numeric', month:'long', year:'numeric' })
            : `${earliest.toLocaleDateString('en-PK', { day:'numeric', month:'short', year:'numeric' })} → ${latest.toLocaleDateString('en-PK', { day:'numeric', month:'short', year:'numeric' })}`)
        : '—';

    // --- Compute totals ---
    let totalMins = 0;
    unpaidArchives.forEach(a => {
        totalMins += (parseInt(a.totalTime.hours) || 0) * 60 + (parseInt(a.totalTime.mins) || 0);
    });
    const totalHrs = Math.floor(totalMins / 60), totalRemMins = totalMins % 60;
    const totalEarnings = (totalMins / 60) * appData.hourlyRate;

    // --- Populate header ---
    document.getElementById('psSummaryDateRange').textContent = `Period: ${dateRangeStr}`;
    document.getElementById('psSummaryTotal').textContent     = `Rs. ${totalEarnings.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
    document.getElementById('psTotalTime').textContent        = `${totalHrs} hrs ${totalRemMins} mins`;
    document.getElementById('psRate').textContent             = `Rs. ${appData.hourlyRate}/hr`;
    document.getElementById('psCount').textContent            = `${unpaidArchives.length} record${unpaidArchives.length !== 1 ? 's' : ''}`;



    // Reset Title and action buttons if previously viewed in read-only
    const modalContent = paymentSummaryModal.querySelector('.modal-content');
    modalContent.querySelector('h3').innerHTML = '💳 Payment Summary';
    modalContent.querySelector('p').textContent = 'Review all unpaid tasks before confirming payment clearance';
    
    const actions = modalContent.querySelector('.modal-actions');
    actions.innerHTML = `
        <button type="button" class="btn btn-secondary" onclick="closePaymentSummary()">Cancel — Go Back</button>
        <button type="button" class="btn btn-primary" style="background-color: var(--accent-emerald);" onclick="confirmMarkAllAsPaid()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            Confirm — Mark All as Paid
        </button>
    `;

    paymentSummaryModal.classList.add('active');
};

window.closePaymentSummary = function() {
    document.getElementById('paymentSummaryModal').classList.remove('active');
};

window.confirmMarkAllAsPaid = function() {
    const unpaidArchives = appData.archives.filter(a => a.paymentStatus === 'unpaid');

    // --- Build a payment history record ---
    const dates = unpaidArchives.map(a => new Date(a.date)).filter(d => !isNaN(d));
    const earliest = dates.length ? new Date(Math.min(...dates)) : null;
    const latest   = dates.length ? new Date(Math.max(...dates)) : null;
    let totalMins = 0;
    unpaidArchives.forEach(a => {
        totalMins += (parseInt(a.totalTime.hours) || 0) * 60 + (parseInt(a.totalTime.mins) || 0);
    });
    const totalEarnings = (totalMins / 60) * appData.hourlyRate;
    const totalH = Math.floor(totalMins / 60), totalM = totalMins % 60;

    const payRecord = {
        clearedOn: getCurrentDate(),
        periodFrom: earliest ? earliest.toLocaleString() : '—',
        periodTo:   latest   ? latest.toLocaleString()   : '—',
        totalTime:  { hours: totalH, mins: totalM },
        totalEarnings: totalEarnings,
        hourlyRate: appData.hourlyRate,
        archives: JSON.parse(JSON.stringify(unpaidArchives))
    };

    if (!appData.paymentHistory) appData.paymentHistory = [];
    appData.paymentHistory.push(payRecord);

    // Mark all unpaid as paid
    appData.archives.forEach(a => { if (a.paymentStatus === 'unpaid') a.paymentStatus = 'paid'; });

    // Also remove these client tasks from the current active list since they are paid
    const clientTaskIdsToClear = [];
    unpaidArchives.forEach(a => {
        if (a.pipeline === 'client') {
            a.tasks.forEach(t => { if (t.id) clientTaskIdsToClear.push(t.id); });
        }
    });
    appData.current.client.tasks = appData.current.client.tasks.filter(t => !clientTaskIdsToClear.includes(t.id));
    recalculatePipelineTime('client');
    renderTasks('client');

    saveData();
    renderHistory();
    renderBilling();
    renderClearedPayments();
    document.getElementById('paymentSummaryModal').classList.remove('active');
    showAlert("Payment Cleared! ✓", "All pending records have been successfully marked as paid and cleared from active lists.");
};

function renderClearedPayments() {
    const listEl = document.getElementById('cleared-payment-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const history = (appData.paymentHistory || []).slice().reverse();

    if (!history.length) {
        listEl.innerHTML = '<div class="empty-state" style="padding: 1.5rem;">No payments cleared yet.</div>';
        return;
    }

    history.forEach((record, idx) => {
        const realIdx = (appData.paymentHistory.length - 1) - idx;
        const div = document.createElement('div');
        div.className = 'history-item paid';
        div.style.cssText = 'border-left: 3px solid var(--accent-emerald); cursor: pointer;';

        const periodStr = record.periodFrom === record.periodTo
            ? record.periodFrom
            : `${record.periodFrom} → ${record.periodTo}`;

        div.innerHTML = `
            <div class="history-info">
                <h3 style="display:flex;align-items:center;gap:0.75rem;">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent-emerald)" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                    Payment Cleared
                    <span style="font-size:0.85rem;font-weight:normal;color:var(--text-secondary);">on ${record.clearedOn}</span>
                </h3>
                <p>Period: <strong>${periodStr}</strong></p>
                <p>Total Time: <strong>${formatTime(record.totalTime)}</strong> &nbsp;|&nbsp; Rate: <strong>Rs. ${record.hourlyRate}/hr</strong> &nbsp;|&nbsp; Amount Paid: <strong style="color:var(--accent-emerald);">Rs. ${record.totalEarnings.toLocaleString(undefined,{maximumFractionDigits:0})}</strong></p>
                <p class="stats">${record.archives.length} archive record${record.archives.length !== 1 ? 's' : ''} included</p>
            </div>
            <div class="history-actions">
                <button class="btn btn-secondary" onclick="viewPaymentRecord(${realIdx})">View Details</button>
            </div>`;
        listEl.appendChild(div);
    });
}

window.viewPaymentRecord = function(index) {
    const record = appData.paymentHistory[index];
    if (!record) return;

    const periodStr = record.periodFrom === record.periodTo
        ? record.periodFrom
        : `${record.periodFrom} → ${record.periodTo}`;

    // Reuse payment summary modal in read-only mode
    document.getElementById('psSummaryDateRange').textContent = `Period: ${periodStr}`;
    document.getElementById('psSummaryTotal').textContent     = `Rs. ${record.totalEarnings.toLocaleString(undefined,{maximumFractionDigits:0})}`;
    document.getElementById('psTotalTime').textContent        = formatTime(record.totalTime);
    document.getElementById('psRate').textContent             = `Rs. ${record.hourlyRate}/hr`;
    document.getElementById('psCount').textContent            = `${record.archives.length} record${record.archives.length !== 1 ? 's' : ''}`;

    // Switch confirm button to just a close button
    const modal = document.getElementById('paymentSummaryModal');
    const modalContent = modal.querySelector('.modal-content');
    const actions = modalContent.querySelector('.modal-actions');
    actions.innerHTML = `<button type="button" class="btn btn-secondary" onclick="closePaymentSummary()">Close</button>`;

    // Update header title
    modalContent.querySelector('h3').innerHTML = '✅ Payment Record — Cleared';
    modalContent.querySelector('p').textContent = `Payment cleared on: ${record.clearedOn}`;

    modal.classList.add('active');
};

// ─── Event Listeners ─────────────────────────────────────────────────────────
function setupEventListeners() {
    tabs.forEach(tab => {
        if (!tab.dataset.target) return;
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            tab.classList.add('active');
            currentTab = tab.dataset.target;
            document.getElementById(currentTab).classList.add('active');
            const show = !['history', 'billing'].includes(currentTab);
        });
    });

    document.querySelectorAll('.add-task-btn').forEach(btn => {
        btn.addEventListener('click', e => {
            const pipeline = e.currentTarget.dataset.pipeline;
            modalTitle.textContent = "Add Custom Task";
            taskForm.reset();
            taskIdInput.value       = '';
            taskPipelineInput.value = pipeline;
            clientTimeInputs.style.display = pipeline === 'client' ? 'block' : 'none';
            modal.classList.add('active');
        });
    });

    cancelModalBtn.addEventListener('click', () => modal.classList.remove('active'));

    taskForm.addEventListener('submit', e => {
        e.preventDefault();
        const id       = taskIdInput.value;
        const pipeline = taskPipelineInput.value;
        const name     = taskNameInput.value;
        const procedure= taskProcedureInput.value;
        const hours    = modalTimeHours.value;
        const mins     = modalTimeMins.value;

        if (id) {
            // --- EDIT existing task ---
            const task = appData.current[pipeline].tasks.find(t => t.id === id);
            if (task) {
                task.name = name;
                task.procedure = procedure;
                if (pipeline === 'client') {
                    task.timeSpent = { hours, mins };
                    // Also update its corresponding archive entry
                    const archIdx = appData.archives.findIndex(a => a.clientTaskId === id);
                    if (archIdx !== -1) {
                        appData.archives[archIdx].tasks[0].name      = name;
                        appData.archives[archIdx].tasks[0].procedure = procedure;
                        appData.archives[archIdx].tasks[0].timeSpent = { hours, mins };
                        appData.archives[archIdx].totalTime          = { hours, mins };
                    }
                }
            }
        } else {
            // --- ADD new task ---
            const newId = 'custom_' + Date.now();
            const newTask = {
                id: newId,
                name, procedure,
                completed: pipeline === 'client',
                executionTime: pipeline === 'client' ? getCurrentDate() : '',
                isCustom: true,
                timeSpent: pipeline === 'client' ? { hours, mins } : { hours: '', mins: '' }
            };
            appData.current[pipeline].tasks.push(newTask);

            // For client tasks: immediately create an individual archive entry
            if (pipeline === 'client') {
                appData.archives.push({
                    pipeline: 'client',
                    clientTaskId: newId,   // link to current task
                    date: getCurrentDate(),
                    totalTime: { hours, mins },
                    tasks: [JSON.parse(JSON.stringify(newTask))],
                    paymentStatus: 'unpaid'
                });
            }
        }

        if (pipeline === 'client') recalculatePipelineTime(pipeline);
        saveData();
        renderTasks(pipeline);
        renderHistory();
        renderBilling();
        modal.classList.remove('active');
        showAlert(id ? "Task Updated" : "Task Added", pipeline === 'client' && !id ? "Task saved and added to your billing!" : "Saved successfully.");
    });

}

// Start
init();
