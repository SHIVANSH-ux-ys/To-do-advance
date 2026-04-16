// ─── State ────────────────────────────────────────────────────────────────────

let tasks = [
  { id: 1, text: 'Review Q4 project roadmap',     done: false, priority: 'high',   category: 'work',     due: '',                                                              pinned: true,  added: Date.now() - 50000 },
  { id: 2, text: 'Morning run — 5km',              done: true,  priority: 'medium', category: 'health',   due: '',                                                              pinned: false, added: Date.now() - 40000 },
  { id: 3, text: 'Pay electricity bill',           done: false, priority: 'low',    category: 'finance',  due: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0], pinned: false, added: Date.now() - 30000 },
  { id: 4, text: 'Call dentist for appointment',   done: false, priority: 'medium', category: 'personal', due: '',                                                              pinned: false, added: Date.now() - 20000 },
  { id: 5, text: 'Ship auth module update',        done: false, priority: 'high',   category: 'work',     due: new Date(Date.now() - 86400000).toISOString().split('T')[0],     pinned: false, added: Date.now() - 10000 },
];

let nextId          = 6;
let filter          = 'all';
let sortBy          = 'added';
let selectedPriority = 'medium';
let draggingId      = null;
let darkMode        = true;
let toastTimer;

const priorityRank  = { high: 0, medium: 1, low: 2 };
const catEmojis     = { work: '💼', personal: '🏠', health: '💪', finance: '💰', other: '📌' };

// ─── Init ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  // Date pill
  document.getElementById('date-pill').textContent =
    new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      document.getElementById('search-input').focus();
    }
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
      e.preventDefault();
      document.getElementById('task-input').focus();
    }
  });

  // Enter to add
  document.getElementById('task-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') addTask();
  });

  // Live search
  document.getElementById('search-input').addEventListener('input', render);

  // Sort select
  document.getElementById('sort-sel').addEventListener('change', function () {
    sortBy = this.value;
    render();
  });

  render();
});

// ─── Priority & Filter ────────────────────────────────────────────────────────

function setPriority(p, btn) {
  selectedPriority = p;
  document.querySelectorAll('.p-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function setFilter(f, btn) {
  filter = f;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  render();
}

// ─── CRUD ─────────────────────────────────────────────────────────────────────

function addTask() {
  const input = document.getElementById('task-input');
  const text  = input.value.trim();
  if (!text) { input.focus(); shake(input); return; }

  const cat = document.getElementById('cat-sel').value;
  const due = document.getElementById('due-input').value;

  tasks.unshift({
    id: nextId++,
    text,
    done: false,
    priority: selectedPriority,
    category: cat,
    due,
    pinned: false,
    added: Date.now(),
  });

  input.value = '';
  document.getElementById('due-input').value = '';
  render();
  toast('Task added ✓');
}

function toggle(id) {
  const t = tasks.find(t => t.id === id);
  if (!t) return;
  t.done = !t.done;
  render();
  toast(t.done ? 'Marked complete ✓' : 'Marked active');
}

function remove(id) {
  tasks = tasks.filter(t => t.id !== id);
  render();
  toast('Task deleted');
}

function togglePin(id) {
  const t = tasks.find(t => t.id === id);
  if (!t) return;
  t.pinned = !t.pinned;
  render();
  toast(t.pinned ? 'Pinned 📌' : 'Unpinned');
}

function startEdit(id) {
  const t  = tasks.find(t => t.id === id);
  if (!t)  return;
  const el = document.getElementById('txt-' + id);
  el.innerHTML = `<input class="task-edit-input" id="ei-${id}" value="${escHtml(t.text)}" maxlength="200"/>`;
  const inp = document.getElementById('ei-' + id);
  inp.focus();
  inp.select();
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter')  saveEdit(id, inp.value);
    if (e.key === 'Escape') render();
  });
  inp.addEventListener('blur', () => saveEdit(id, inp.value));
}

function saveEdit(id, val) {
  const t = tasks.find(t => t.id === id);
  if (t && val.trim()) { t.text = val.trim(); toast('Edited ✓'); }
  render();
}

function clearDone() {
  const n = tasks.filter(t => t.done).length;
  if (!n) return;
  tasks = tasks.filter(t => !t.done);
  render();
  toast(`Cleared ${n} completed`);
}

function clearAll() {
  if (!tasks.length) return;
  if (!confirm('Delete all tasks?')) return;
  tasks = [];
  render();
  toast('All cleared');
}

function exportTasks() {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' });
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(blob);
  a.download = 'taskflow-export.json';
  a.click();
  toast('Exported ✓');
}

// ─── Theme ────────────────────────────────────────────────────────────────────

function toggleTheme() {
  darkMode = !darkMode;
  document.body.classList.toggle('light', !darkMode);
  document.querySelector('.theme-toggle').textContent = darkMode ? '🌙' : '☀️';
}

// ─── Sorting & Filtering ──────────────────────────────────────────────────────

function getSortedFiltered() {
  const q    = document.getElementById('search-input').value.toLowerCase();
  let   list = tasks.filter(t => {
    if (q && !t.text.toLowerCase().includes(q)) return false;
    if (filter === 'active')  return !t.done;
    if (filter === 'done')    return  t.done;
    if (filter === 'high')    return  t.priority === 'high';
    if (filter === 'pinned')  return  t.pinned;
    return true;
  });

  list.sort((a, b) => {
    if (a.pinned !== b.pinned) return b.pinned - a.pinned;
    if (sortBy === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
    if (sortBy === 'alpha')    return a.text.localeCompare(b.text);
    if (sortBy === 'due') {
      if (!a.due && !b.due) return 0;
      if (!a.due) return 1;
      if (!b.due) return -1;
      return new Date(a.due) - new Date(b.due);
    }
    return b.added - a.added;
  });

  return list;
}

function getDueLabel(due) {
  if (!due) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const d     = new Date(due + 'T00:00:00');
  const diff  = Math.round((d - today) / 86400000);
  if (diff < 0) return { label: `Overdue ${Math.abs(diff)}d`, cls: 'overdue' };
  if (diff === 0) return { label: 'Due today',    cls: 'soon' };
  if (diff === 1) return { label: 'Due tomorrow', cls: 'soon' };
  return { label: `Due in ${diff}d`, cls: '' };
}

// ─── Render ───────────────────────────────────────────────────────────────────

function render() {
  const listEl  = document.getElementById('task-list');
  const emptyEl = document.getElementById('empty');
  const total   = tasks.length;
  const done    = tasks.filter(t => t.done).length;
  const active  = total - done;
  const pct     = total ? Math.round(done / total * 100) : 0;

  // Update stats
  document.getElementById('stat-total').textContent      = total;
  document.getElementById('stat-active').textContent     = active;
  document.getElementById('stat-done').textContent       = done;
  document.getElementById('progress-label').textContent  = `${done} of ${total} completed`;
  document.getElementById('progress-pct').textContent    = pct + '%';
  document.getElementById('progress-fill').style.width   = pct + '%';
  document.getElementById('footer-count').textContent    = `${active} remaining`;

  const visible = getSortedFiltered();

  if (!visible.length) {
    listEl.innerHTML = '';
    emptyEl.style.display = 'flex';
    return;
  }

  emptyEl.style.display = 'none';
  listEl.innerHTML = visible.map(buildTaskHTML).join('');
}

function buildTaskHTML(t) {
  const dueInfo  = getDueLabel(t.due);
  const dueBadge = dueInfo
    ? `<span class="badge badge-due ${dueInfo.cls}">🗓 ${dueInfo.label}</span>`
    : '';
  const pBadge = `<span class="badge badge-p-${t.priority}">${t.priority}</span>`;
  const cBadge = `<span class="badge badge-cat-${t.category}">${catEmojis[t.category] || '📌'} ${t.category}</span>`;

  return `
    <div class="task-item${t.done ? ' done' : ''}" id="ti-${t.id}" data-id="${t.id}" data-p="${t.priority}"
      draggable="true"
      ondragstart="dragStart(${t.id})"
      ondragover="dragOver(event, ${t.id})"
      ondrop="drop(${t.id})"
      ondragleave="dragLeave(${t.id})">

      <div class="drag-handle" title="Drag to reorder">
        <svg width="12" height="16" viewBox="0 0 12 16" fill="none">
          <circle cx="4" cy="4"  r="1.5" fill="currentColor"/>
          <circle cx="8" cy="4"  r="1.5" fill="currentColor"/>
          <circle cx="4" cy="8"  r="1.5" fill="currentColor"/>
          <circle cx="8" cy="8"  r="1.5" fill="currentColor"/>
          <circle cx="4" cy="12" r="1.5" fill="currentColor"/>
          <circle cx="8" cy="12" r="1.5" fill="currentColor"/>
        </svg>
      </div>

      <button class="check-btn${t.done ? ' checked' : ''}" onclick="toggle(${t.id})">
        <svg width="11" height="9" viewBox="0 0 11 9" fill="none">
          <path d="M1 4.5L4 7.5L10 1" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>

      <div class="task-body">
        <div class="task-text" id="txt-${t.id}" ondblclick="startEdit(${t.id})">
          ${escHtml(t.text)}${t.pinned ? ' 📌' : ''}
        </div>
        <div class="task-badges">${pBadge}${cBadge}${dueBadge}</div>
      </div>

      <div class="task-actions">
        <button class="act-btn edit" title="Edit (or double-click)" onclick="startEdit(${t.id})">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M9.5 2.5L11.5 4.5L5 11H3V9L9.5 2.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="act-btn pin${t.pinned ? ' pinned' : ''}" title="Pin task" onclick="togglePin(${t.id})">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M5 2L9 2L9 6L11 8H7.5V12L7 13L6.5 12V8H3L5 6V2Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="act-btn del" title="Delete" onclick="remove(${t.id})">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M2 2L12 12M12 2L2 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
    </div>`;
}

// ─── Drag & Drop ──────────────────────────────────────────────────────────────

function dragStart(id) {
  draggingId = id;
  document.getElementById('ti-' + id).classList.add('dragging');
}

function dragOver(e, id) {
  e.preventDefault();
  if (id === draggingId) return;
  document.getElementById('ti-' + id)?.classList.add('drag-over');
}

function dragLeave(id) {
  document.getElementById('ti-' + id)?.classList.remove('drag-over');
}

function drop(targetId) {
  if (!draggingId || draggingId === targetId) { draggingId = null; return; }
  document.getElementById('ti-' + targetId)?.classList.remove('drag-over');
  document.getElementById('ti-' + draggingId)?.classList.remove('dragging');
  const fromIdx    = tasks.findIndex(t => t.id === draggingId);
  const toIdx      = tasks.findIndex(t => t.id === targetId);
  const [moved]    = tasks.splice(fromIdx, 1);
  tasks.splice(toIdx, 0, moved);
  draggingId = null;
  render();
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function shake(el) {
  el.style.animation = 'none';
  el.offsetHeight; // reflow
  el.style.animation = 'shake 0.3s ease';
}

function escHtml(s) {
  return String(s)
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;');
}