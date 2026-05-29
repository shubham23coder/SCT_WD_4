// ── STATE ──────────────────────────────────────────────────────
let tasks  = JSON.parse(localStorage.getItem('taskflow_tasks') || '[]');
let filter = 'all';
let editId = null;

// ── HELPERS ────────────────────────────────────────────────────
function save() {
  localStorage.setItem('taskflow_tasks', JSON.stringify(tasks));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function escHtml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleString(undefined, {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function isOverdue(task) {
  if (!task.date || task.done) return false;
  return new Date(task.date) < new Date();
}

// ── ADD TASK ───────────────────────────────────────────────────
function addTask() {
  const titleEl    = document.getElementById('taskInput');
  const dateEl     = document.getElementById('taskDate');
  const priorityEl = document.getElementById('taskPriority');
  const listEl     = document.getElementById('taskList');
  const title      = titleEl.value.trim();

  if (!title) { titleEl.focus(); return; }

  tasks.unshift({
    id:       uid(),
    title,
    done:     false,
    priority: priorityEl.value,
    list:     listEl.value,
    date:     dateEl.value,
    created:  Date.now()
  });

  titleEl.value = '';
  dateEl.value  = '';
  save();
  render();
}

// ── TOGGLE DONE ────────────────────────────────────────────────
function toggleDone(id) {
  const task = tasks.find(t => t.id === id);
  if (task) { task.done = !task.done; save(); render(); }
}

// ── DELETE ─────────────────────────────────────────────────────
function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  save();
  render();
}

// ── CLEAR ALL COMPLETED ────────────────────────────────────────
function clearDone() {
  tasks = tasks.filter(t => !t.done);
  save();
  render();
}

// ── EDIT MODAL ─────────────────────────────────────────────────
function openEdit(id) {
  editId = id;
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  document.getElementById('editTitle').value    = task.title;
  document.getElementById('editDate').value     = task.date || '';
  document.getElementById('editPriority').value = task.priority;
  document.getElementById('editList').value     = task.list;
  document.getElementById('modalOverlay').classList.add('open');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  editId = null;
}

function saveEdit() {
  const task     = tasks.find(t => t.id === editId);
  const newTitle = document.getElementById('editTitle').value.trim();
  if (!task || !newTitle) return;
  task.title    = newTitle;
  task.date     = document.getElementById('editDate').value;
  task.priority = document.getElementById('editPriority').value;
  task.list     = document.getElementById('editList').value;
  save();
  render();
  closeModal();
}

// ── FILTER ─────────────────────────────────────────────────────
function setFilter(btn, f) {
  filter = f;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  render();
}

// ── RENDER ─────────────────────────────────────────────────────
function render() {
  const search  = document.getElementById('searchInput').value.toLowerCase();
  const LABELS  = { high: '🔴 High', medium: '⚡ Medium', low: '🔵 Low' };

  const visible = tasks.filter(t => {
    if (search && !t.title.toLowerCase().includes(search)) return false;
    switch (filter) {
      case 'active':  return !t.done;
      case 'done':    return t.done;
      case 'high':    return t.priority === 'high' && !t.done;
      case 'overdue': return isOverdue(t);
      default:        return true;
    }
  });

  // Group by list
  const groups = {};
  visible.forEach(t => {
    if (!groups[t.list]) groups[t.list] = [];
    groups[t.list].push(t);
  });

  const container = document.getElementById('taskContainer');

  // Empty state
  if (visible.length === 0) {
    container.innerHTML = `
      <div class="empty">
        <div class="emoji">✅</div>
        <p>No tasks here — you're all clear!</p>
      </div>`;
    updateStats();
    return;
  }

  let html = '';

  // Clear completed button
  if (filter === 'done') {
    html += `
      <div style="display:flex;justify-content:flex-end;margin-bottom:10px">
        <button class="clear-done-btn" onclick="clearDone()">🗑 Clear completed</button>
      </div>`;
  }

  // Render each group
  for (const list in groups) {
    html += `
      <div class="list-section">
        <div class="list-header">
          <span class="list-name">${escHtml(list)}</span>
          <span class="list-count">${groups[list].length}</span>
        </div>`;

    groups[list].forEach(t => {
      const over = isOverdue(t);
      html += `
        <div class="task-card ${t.done ? 'done' : ''}" data-priority="${t.priority}">
          <button class="check-btn ${t.done ? 'checked' : ''}" onclick="toggleDone('${t.id}')"></button>
          <div class="task-body">
            <div class="task-title">${escHtml(t.title)}</div>
            <div class="task-meta">
              <span class="tag priority-${t.priority}">${LABELS[t.priority]}</span>
              <span class="tag list-tag">${escHtml(t.list)}</span>
              ${t.date
                ? `<span class="task-date ${over ? 'overdue' : ''}">
                     ⏰ ${formatDate(t.date)}${over ? ' · Overdue' : ''}
                   </span>`
                : ''}
            </div>
          </div>
          <div class="task-actions">
            <button class="icon-btn" onclick="openEdit('${t.id}')">✏️</button>
            <button class="icon-btn del" onclick="deleteTask('${t.id}')">🗑</button>
          </div>
        </div>`;
    });

    html += `</div>`;
  }

  container.innerHTML = html;
  updateStats();
}

// ── STATS + PROGRESS BAR ───────────────────────────────────────
function updateStats() {
  const total = tasks.length;
  const done  = tasks.filter(t => t.done).length;
  const pct   = total ? Math.round((done / total) * 100) : 0;
  document.getElementById('statTotal').textContent    = total;
  document.getElementById('statDone').textContent     = done;
  document.getElementById('statPending').textContent  = total - done;
  document.getElementById('progressPct').textContent  = pct + '%';
  document.getElementById('progressFill').style.width = pct + '%';
}

// ── EVENTS ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Enter key to add
  document.getElementById('taskInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') addTask();
  });
  // Click outside modal to close
  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === document.getElementById('modalOverlay')) closeModal();
  });
  // Escape to close modal
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
  });
  // Live search
  document.getElementById('searchInput').addEventListener('input', render);

  render();
});