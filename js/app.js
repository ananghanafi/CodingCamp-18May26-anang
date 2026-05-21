'use strict';

const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
};

const greetingEl = document.getElementById('greeting');
const datetimeEl = document.getElementById('datetime');

function getGreetingWord() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function updateClock() {
  const now = new Date();
  const name = store.get('userName', '');
  const nameStr = name ? `, ${name}` : '';
  greetingEl.textContent = `${getGreetingWord()}${nameStr}! 👋`;

  const dateStr = now.toLocaleDateString(undefined, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
  const timeStr = now.toLocaleTimeString(undefined, {
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  datetimeEl.textContent = `${dateStr} · ${timeStr}`;
}

updateClock();
setInterval(updateClock, 1000);

const nameModal   = document.getElementById('name-modal');
const nameInput   = document.getElementById('name-input');
const nameSaveBtn = document.getElementById('name-save');
const nameSkipBtn = document.getElementById('name-skip');

function closeNameModal() {
  nameModal.classList.add('hidden');
}

function saveName() {
  const val = nameInput.value.trim();
  store.set('userName', val);
  closeNameModal();
  updateClock();
}

nameSaveBtn.addEventListener('click', saveName);
nameSkipBtn.addEventListener('click', () => {
  store.set('userName', '');
  closeNameModal();
});
nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') saveName(); });

if (localStorage.getItem('userName') === null) {
  nameModal.classList.remove('hidden');
} else {
  nameModal.classList.add('hidden');
}

const themeToggle = document.getElementById('theme-toggle');
const themeIcon   = document.getElementById('theme-icon');

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
  themeToggle.setAttribute('title', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
}

const savedTheme = store.get('theme', 'light');
applyTheme(savedTheme);

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  store.set('theme', next);
  applyTheme(next);
});

const timerDisplay  = document.getElementById('timer-display');
const timerStart    = document.getElementById('timer-start');
const timerStop     = document.getElementById('timer-stop');
const timerReset    = document.getElementById('timer-reset');
const timerStatus   = document.getElementById('timer-status');
const timerMinInput = document.getElementById('timer-minutes');
const timerSetBtn   = document.getElementById('timer-set');
const timerCard     = document.querySelector('.timer-card');

let timerDuration  = store.get('timerDuration', 25);
let timerRemaining = timerDuration * 60;
let timerInterval  = null;
let timerRunning   = false;

function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function renderTimer() {
  timerDisplay.textContent = formatTime(timerRemaining);
  timerMinInput.value = timerDuration;
}

function setTimerState(state) {
  timerCard.classList.remove('running', 'finished');
  if (state === 'running') timerCard.classList.add('running');
  if (state === 'finished') timerCard.classList.add('finished');
}

function startTimer() {
  if (timerRunning) return;
  if (timerRemaining <= 0) timerRemaining = timerDuration * 60;
  timerRunning = true;
  setTimerState('running');
  timerStatus.textContent = 'Focus session in progress…';

  timerInterval = setInterval(() => {
    timerRemaining--;
    renderTimer();
    if (timerRemaining <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;
      setTimerState('finished');
      timerStatus.textContent = '✅ Session complete! Take a break.';
    }
  }, 1000);
}

function stopTimer() {
  if (!timerRunning) return;
  clearInterval(timerInterval);
  timerRunning = false;
  setTimerState('');
  timerStatus.textContent = 'Paused.';
}

function resetTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  timerRemaining = timerDuration * 60;
  setTimerState('');
  timerStatus.textContent = '';
  renderTimer();
}

function setCustomDuration() {
  const val = parseInt(timerMinInput.value, 10);
  if (isNaN(val) || val < 1 || val > 99) {
    timerStatus.textContent = 'Enter a value between 1 and 99.';
    return;
  }
  stopTimer();
  timerDuration = val;
  timerRemaining = timerDuration * 60;
  store.set('timerDuration', timerDuration);
  timerStatus.textContent = `Timer set to ${timerDuration} min.`;
  renderTimer();
}

timerStart.addEventListener('click', startTimer);
timerStop.addEventListener('click', stopTimer);
timerReset.addEventListener('click', resetTimer);
timerSetBtn.addEventListener('click', setCustomDuration);
timerMinInput.addEventListener('keydown', e => { if (e.key === 'Enter') setCustomDuration(); });

renderTimer();

const todoInput  = document.getElementById('todo-input');
const todoAddBtn = document.getElementById('todo-add');
const todoError  = document.getElementById('todo-error');
const todoList   = document.getElementById('todo-list');
const todoEmpty  = document.getElementById('todo-empty');
const todoSort   = document.getElementById('todo-sort');

const editModal     = document.getElementById('edit-modal');
const editInput     = document.getElementById('edit-input');
const editSaveBtn   = document.getElementById('edit-save');
const editCancelBtn = document.getElementById('edit-cancel');
const editError     = document.getElementById('edit-error');
let editingId       = null;

let tasks = store.get('tasks', []);

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function saveTasks() {
  store.set('tasks', tasks);
}

function getSortedTasks() {
  const sort = todoSort.value;
  const copy = [...tasks];
  if (sort === 'az') copy.sort((a, b) => a.text.localeCompare(b.text));
  else if (sort === 'za') copy.sort((a, b) => b.text.localeCompare(a.text));
  else if (sort === 'done') copy.sort((a, b) => Number(a.done) - Number(b.done));
  return copy;
}

function renderTasks() {
  todoList.innerHTML = '';
  const sorted = getSortedTasks();

  if (sorted.length === 0) {
    todoEmpty.style.display = 'block';
    return;
  }
  todoEmpty.style.display = 'none';

  sorted.forEach(task => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (task.done ? ' done' : '');
    li.dataset.id = task.id;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'todo-checkbox';
    checkbox.checked = task.done;
    checkbox.setAttribute('aria-label', `Mark "${task.text}" as done`);
    checkbox.addEventListener('change', () => toggleTask(task.id));

    const span = document.createElement('span');
    span.className = 'todo-text';
    span.textContent = task.text;

    const actions = document.createElement('div');
    actions.className = 'todo-actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn-task';
    editBtn.textContent = '✏️';
    editBtn.setAttribute('aria-label', `Edit task: ${task.text}`);
    editBtn.addEventListener('click', () => openEditModal(task.id));

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-task delete';
    delBtn.textContent = '🗑️';
    delBtn.setAttribute('aria-label', `Delete task: ${task.text}`);
    delBtn.addEventListener('click', () => deleteTask(task.id));

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    li.appendChild(checkbox);
    li.appendChild(span);
    li.appendChild(actions);
    todoList.appendChild(li);
  });
}

function isDuplicateTask(text, excludeId = null) {
  return tasks.some(t => t.text.toLowerCase() === text.toLowerCase() && t.id !== excludeId);
}

function addTask() {
  const text = todoInput.value.trim();
  todoError.textContent = '';

  if (!text) {
    todoError.textContent = 'Task cannot be empty.';
    todoInput.focus();
    return;
  }
  if (isDuplicateTask(text)) {
    todoError.textContent = 'This task already exists.';
    todoInput.focus();
    return;
  }

  tasks.push({ id: generateId(), text, done: false });
  saveTasks();
  renderTasks();
  todoInput.value = '';
  todoInput.focus();
}

function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (task) { task.done = !task.done; saveTasks(); renderTasks(); }
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  renderTasks();
}

function openEditModal(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  editingId = id;
  editInput.value = task.text;
  editError.textContent = '';
  editModal.classList.remove('hidden');
  editInput.focus();
  editInput.select();
}

function closeEditModal() {
  editModal.classList.add('hidden');
  editingId = null;
}

function saveEdit() {
  const text = editInput.value.trim();
  editError.textContent = '';

  if (!text) {
    editError.textContent = 'Task cannot be empty.';
    editInput.focus();
    return;
  }
  if (isDuplicateTask(text, editingId)) {
    editError.textContent = 'A task with this name already exists.';
    editInput.focus();
    return;
  }

  const task = tasks.find(t => t.id === editingId);
  if (task) { task.text = text; saveTasks(); renderTasks(); }
  closeEditModal();
}

todoAddBtn.addEventListener('click', addTask);
todoInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
todoSort.addEventListener('change', renderTasks);
editSaveBtn.addEventListener('click', saveEdit);
editCancelBtn.addEventListener('click', closeEditModal);
editInput.addEventListener('keydown', e => { if (e.key === 'Enter') saveEdit(); });

editModal.addEventListener('click', e => { if (e.target === editModal) closeEditModal(); });

renderTasks();

const linkNameInput = document.getElementById('link-name');
const linkUrlInput  = document.getElementById('link-url');
const linkAddBtn    = document.getElementById('link-add');
const linkError     = document.getElementById('link-error');
const linksGrid     = document.getElementById('links-grid');
const linksEmpty    = document.getElementById('links-empty');

let links = store.get('quickLinks', []);

function saveLinks() {
  store.set('quickLinks', links);
}

function renderLinks() {
  linksGrid.innerHTML = '';

  if (links.length === 0) {
    linksEmpty.style.display = 'block';
    return;
  }
  linksEmpty.style.display = 'none';

  links.forEach(link => {
    const wrapper = document.createElement('div');
    wrapper.className = 'link-item';

    const a = document.createElement('a');
    a.href = link.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.className = 'link-chip';
    a.textContent = link.name || link.url;
    a.title = link.url;

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-link-delete';
    delBtn.textContent = '✕';
    delBtn.setAttribute('aria-label', `Remove link: ${link.name}`);
    delBtn.addEventListener('click', () => deleteLink(link.id));

    wrapper.appendChild(a);
    wrapper.appendChild(delBtn);
    linksGrid.appendChild(wrapper);
  });
}

function isValidUrl(str) {
  try { new URL(str); return true; } catch { return false; }
}

function addLink() {
  const name = linkNameInput.value.trim();
  let url    = linkUrlInput.value.trim();
  linkError.textContent = '';

  if (!url) {
    linkError.textContent = 'URL is required.';
    linkUrlInput.focus();
    return;
  }

  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  if (!isValidUrl(url)) {
    linkError.textContent = 'Please enter a valid URL.';
    linkUrlInput.focus();
    return;
  }

  links.push({ id: generateId(), name: name || url, url });
  saveLinks();
  renderLinks();
  linkNameInput.value = '';
  linkUrlInput.value  = '';
  linkNameInput.focus();
}

function deleteLink(id) {
  links = links.filter(l => l.id !== id);
  saveLinks();
  renderLinks();
}

linkAddBtn.addEventListener('click', addLink);
linkUrlInput.addEventListener('keydown', e => { if (e.key === 'Enter') addLink(); });

renderLinks();
