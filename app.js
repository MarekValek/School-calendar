const STORAGE_KEY = 'skolni_planovac_data_v3';
const THEME_KEY = 'skolni_planovac_theme';

const MONTHS_CS = [
  'Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen',
  'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'
];

const FALLBACK_DATA = {
  predmety: [
    { id: 'mat', nazev: 'Matematika', zkratka: 'M', barva: '#4f46e5' },
    { id: 'cj', nazev: 'Český jazyk', zkratka: 'ČJ', barva: '#0ea5e9' },
    { id: 'aj', nazev: 'Angličtina', zkratka: 'AJ', barva: '#10b981' },
    { id: 'dej', nazev: 'Dějepis', zkratka: 'D', barva: '#f59e0b' },
    { id: 'fyz', nazev: 'Fyzika', zkratka: 'FY', barva: '#8b5cf6' },
    { id: 'che', nazev: 'Chemie', zkratka: 'CH', barva: '#ec4899' },
    { id: 'bio', nazev: 'Biologie', zkratka: 'BI', barva: '#22c55e' },
    { id: 'inf', nazev: 'Informatika', zkratka: 'IVT', barva: '#6366f1' }
  ],
  kategorie: {
    test: { label: 'Test / Písemka', class: 'cat-test', ikona: '🔴' },
    ukol: { label: 'Domácí úkol', class: 'cat-ukol', ikona: '🔵' },
    projekt: { label: 'Projekt / Referát', class: 'cat-projekt', ikona: '🟣' },
    zkouseni: { label: 'Ústní zkoušení', class: 'cat-zkouseni', ikona: '🟡' },
    ostatni: { label: 'Ostatní akce', class: 'cat-ostatni', ikona: '🟢' }
  },
  udalosti: [
    {
      id: '1',
      title: 'Test z kvadratických rovnic',
      subject: 'Matematika',
      category: 'test',
      offsetDays: 1,
      time: '08:55',
      note: 'Procvičit diskriminant a Viètovy vzorce',
      done: false
    },
    {
      id: '2',
      title: 'Pracovní list – nepravidelná slovesa',
      subject: 'Angličtina',
      category: 'ukol',
      offsetDays: 0,
      time: '08:00',
      note: 'Odevzdat na začátku hodiny',
      done: false
    }
  ]
};

let appData = null;
let currentViewDate = new Date();
let selectedDateISO = toISO(new Date());

function toISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function normalizeEvents(rawEvents) {
  const today = new Date();
  return rawEvents.map(ev => ({
    ...ev,
    date: ev.date || toISO(addDays(today, ev.offsetDays || 0)),
    time: ev.time || ''
  }));
}

function sortEventsByDateTime(a, b) {
  const dateCmp = a.date.localeCompare(b.date);
  if (dateCmp !== 0) return dateCmp;
  const timeA = a.time || '99:99';
  const timeB = b.time || '99:99';
  return timeA.localeCompare(timeB);
}

async function initApp() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    appData = JSON.parse(saved);
    appData.udalosti = normalizeEvents(appData.udalosti || []);
  } else {
    try {
      const response = await fetch('./data.json');
      if (!response.ok) throw new Error('HTTP error');
      const json = await response.json();
      json.udalosti = normalizeEvents(json.udalosti || []);
      appData = json;
    } catch (e) {
      const copy = JSON.parse(JSON.stringify(FALLBACK_DATA));
      copy.udalosti = normalizeEvents(copy.udalosti);
      appData = copy;
    }
    saveData();
  }

  populateCategorySelects();
  populateSubjectDatalist();
  renderAll();
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

function populateCategorySelects() {
  const filterCat = document.getElementById('filterCategory');
  const taskCat = document.getElementById('taskCategory');
  filterCat.innerHTML = '<option value="all">Všechny kategorie</option>';
  taskCat.innerHTML = '';

  Object.entries(appData.kategorie).forEach(([key, meta]) => {
    const optText = `${meta.ikona || ''} ${meta.label}`.trim();
    filterCat.insertAdjacentHTML('beforeend', `<option value="${key}">${optText}</option>`);
    taskCat.insertAdjacentHTML('beforeend', `<option value="${key}">${optText}</option>`);
  });
}

function populateSubjectDatalist() {
  const dl = document.getElementById('subjectSuggestions');
  dl.innerHTML = (appData.predmety || [])
    .map(p => `<option value="${p.nazev}">`)
    .join('');
}

// Theme
if (localStorage.getItem(THEME_KEY) === 'dark') {
  document.body.classList.add('dark');
  document.getElementById('themeToggle').textContent = '☀️ Světlý režim';
}

document.getElementById('themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
  document.getElementById('themeToggle').textContent = isDark ? '☀️ Světlý režim' : '🌙 Tmavý režim';
});

// Export & Import JSON
document.getElementById('exportJsonBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `skolni_planovac_${toISO(new Date())}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('importJsonInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!parsed.udalosti || !parsed.kategorie) {
        alert('Neplatný formát souboru data.json.');
        return;
      }
      parsed.udalosti = normalizeEvents(parsed.udalosti);
      appData = parsed;
      saveData();
      populateCategorySelects();
      populateSubjectDatalist();
      renderAll();
    } catch {
      alert('Soubor se nepodařilo načíst – zkontroluj syntaxi JSON.');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

// Filters
const filterSubject = document.getElementById('filterSubject');
const filterCategory = document.getElementById('filterCategory');
const hideCompleted = document.getElementById('hideCompleted');

function updateSubjectFilterOptions() {
  const currentVal = filterSubject.value;
  const fromConfig = (appData.predmety || []).map(p => p.nazev);
  const fromEvents = appData.udalosti.map(e => e.subject.trim());
  const subjects = [...new Set([...fromConfig, ...fromEvents].filter(Boolean))].sort();

  filterSubject.innerHTML = '<option value="all">Všechny předměty</option>' +
    subjects.map(s => `<option value="${s}">${s}</option>`).join('');
  if (subjects.includes(currentVal)) filterSubject.value = currentVal;
}

function getFilteredEvents() {
  return appData.udalosti
    .filter(ev => {
      if (filterSubject.value !== 'all' && ev.subject !== filterSubject.value) return false;
      if (filterCategory.value !== 'all' && ev.category !== filterCategory.value) return false;
      if (hideCompleted.checked && ev.done) return false;
      return true;
    })
    .sort(sortEventsByDateTime);
}

[filterSubject, filterCategory, hideCompleted].forEach(el => el.addEventListener('change', renderAll));

function getCountdownText(dateISO) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateISO + 'T00:00:00');
  const diff = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diff < 0) return { text: `Po termínu (${Math.abs(diff)} d.)`, urgent: true };
  if (diff === 0) return { text: 'Dnes', urgent: true };
  if (diff === 1) return { text: 'Zítra', urgent: true };
  if (diff <= 4) return { text: `Za ${diff} dny`, urgent: false };
  return { text: `Za ${diff} dní`, urgent: false };
}

function renderCalendar() {
  const year = currentViewDate.getFullYear();
  const month = currentViewDate.getMonth();
  document.getElementById('calTitle').textContent = `${MONTHS_CS[month]} ${year}`;

  const firstDayOfMonth = new Date(year, month, 1);
  let startWeekday = firstDayOfMonth.getDay() - 1;
  if (startWeekday < 0) startWeekday = 6;

  const startDate = new Date(year, month, 1 - startWeekday);
  const todayISO = toISO(new Date());
  const filtered = getFilteredEvents();

  const grid = document.getElementById('calGrid');
  grid.innerHTML = '';

  for (let i = 0; i < 42; i++) {
    const cellDate = addDays(startDate, i);
    const cellISO = toISO(cellDate);
    const isOtherMonth = cellDate.getMonth() !== month;
    const isToday = cellISO === todayISO;
    const isSelected = cellISO === selectedDateISO;

    const cell = document.createElement('div');
    cell.className = 'day-cell' +
      (isOtherMonth ? ' other-month' : '') +
      (isToday ? ' today' : '') +
      (isSelected ? ' selected' : '');

    const dayHeader = document.createElement('div');
    dayHeader.className = 'day-num';
    dayHeader.innerHTML = `<span>${cellDate.getDate()}</span>` +
      (isToday ? '<span class="today-badge">Dnes</span>' : '');
    cell.appendChild(dayHeader);

    const dayEvents = filtered.filter(e => e.date === cellISO);
    dayEvents.slice(0, 3).forEach(ev => {
      const pill = document.createElement('div');
      const meta = appData.kategorie[ev.category] || { class: 'cat-ostatni' };
      pill.className = `event-pill ${meta.class}` + (ev.done ? ' done' : '');
      const timePrefix = ev.time ? `<span class="pill-time">${ev.time}</span>` : '';
      pill.innerHTML = `${timePrefix}${ev.subject}: ${ev.title}`;
      pill.title = `${ev.time ? ev.time + ' | ' : ''}${ev.subject} – ${ev.title}`;
      cell.appendChild(pill);
    });

    if (dayEvents.length > 3) {
      const more = document.createElement('div');
      more.style.fontSize = '0.7rem';
      more.style.color = 'var(--text-muted)';
      more.textContent = `+ další (${dayEvents.length - 3})`;
      cell.appendChild(more);
    }

    cell.addEventListener('click', () => {
      selectedDateISO = cellISO;
      renderAll();
    });

    grid.appendChild(cell);
  }
}

function createTaskElement(ev, showCountdown = true) {
  const meta = appData.kategorie[ev.category] || { label: 'Ostatní', class: 'cat-ostatni' };
  const item = document.createElement('div');
  item.className = 'task-item' + (ev.done ? ' done' : '');

  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = ev.done;
  cb.addEventListener('change', () => {
    ev.done = cb.checked;
    saveData();
    renderAll();
  });

  const body = document.createElement('div');
  body.className = 'task-body';

  const cd = getCountdownText(ev.date);
  const formattedDate = new Date(ev.date + 'T00:00:00').toLocaleDateString('cs-CZ');

  body.innerHTML = `
    <div class="task-top">
      <span class="task-subject">${ev.subject}</span>
      ${showCountdown ? `<span class="countdown ${cd.urgent && !ev.done ? 'urgent' : ''}">${cd.text}</span>` : ''}
    </div>
    <div class="task-title">${ev.title}</div>
    <div class="task-meta">
      <span class="tag-badge ${meta.class}">${meta.label}</span>
      <span>📅 ${formattedDate}</span>
      ${ev.time ? `<span>⏰ ${ev.time}</span>` : ''}
      ${ev.note ? `<span>• ${ev.note}</span>` : ''}
    </div>
  `;

  const del = document.createElement('button');
  del.className = 'delete-btn';
  del.innerHTML = '✕';
  del.title = 'Smazat';
  del.addEventListener('click', () => {
    appData.udalosti = appData.udalosti.filter(x => x.id !== ev.id);
    saveData();
    renderAll();
  });

  item.append(cb, body, del);
  return item;
}

function renderSidebar() {
  const filtered = getFilteredEvents();

  const selDateObj = new Date(selectedDateISO + 'T00:00:00');
  document.getElementById('selectedDayTitle').textContent =
    `📌 ${selDateObj.toLocaleDateString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric' })}`;

  const dayList = document.getElementById('selectedDayList');
  dayList.innerHTML = '';
  const dayItems = filtered.filter(e => e.date === selectedDateISO);
  if (dayItems.length === 0) {
    dayList.innerHTML = '<div class="empty-state">Na tento den nemáš žádné záznamy.</div>';
  } else {
    dayItems.forEach(ev => dayList.appendChild(createTaskElement(ev, false)));
  }

  const todayISO = toISO(new Date());
  const upcoming = filtered.filter(e => e.date >= todayISO || !e.done);

  document.getElementById('upcomingCount').textContent = `${upcoming.length} položek`;
  const upList = document.getElementById('upcomingList');
  upList.innerHTML = '';
  if (upcoming.length === 0) {
    upList.innerHTML = '<div class="empty-state">Všechno hotovo! 🎉</div>';
  } else {
    upcoming.forEach(ev => upList.appendChild(createTaskElement(ev, true)));
  }
}

function renderAll() {
  updateSubjectFilterOptions();
  renderCalendar();
  renderSidebar();
}

document.getElementById('prevMonth').addEventListener('click', () => {
  currentViewDate = new Date(currentViewDate.getFullYear(), currentViewDate.getMonth() - 1, 1);
  renderCalendar();
});

document.getElementById('nextMonth').addEventListener('click', () => {
  currentViewDate = new Date(currentViewDate.getFullYear(), currentViewDate.getMonth() + 1, 1);
  renderCalendar();
});

document.getElementById('todayBtn').addEventListener('click', () => {
  currentViewDate = new Date();
  selectedDateISO = toISO(new Date());
  renderAll();
});

const modalBackdrop = document.getElementById('modalBackdrop');
const taskForm = document.getElementById('taskForm');

function openModal(defaultDate = selectedDateISO) {
  document.getElementById('taskDate').value = defaultDate;
  modalBackdrop.classList.add('open');
  document.getElementById('taskTitle').focus();
}

document.getElementById('openAddModal').addEventListener('click', () => openModal());
document.getElementById('quickAddDayBtn').addEventListener('click', () => openModal(selectedDateISO));
document.getElementById('closeModal').addEventListener('click', () => modalBackdrop.classList.remove('open'));
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) modalBackdrop.classList.remove('open');
});

taskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const subjectName = document.getElementById('taskSubject').value.trim();
  const newEvent = {
    id: String(Date.now()),
    title: document.getElementById('taskTitle').value.trim(),
    subject: subjectName,
    category: document.getElementById('taskCategory').value,
    date: document.getElementById('taskDate').value,
    time: document.getElementById('taskTime').value || '',
    note: document.getElementById('taskNote').value.trim(),
    done: false
  };

  if (!appData.predmety.some(p => p.nazev.toLowerCase() === subjectName.toLowerCase())) {
    appData.predmety.push({
      id: subjectName.toLowerCase().replace(/\s+/g, '_'),
      nazev: subjectName,
      zkratka: subjectName.slice(0, 3).toUpperCase(),
      barva: '#4f46e5'
    });
    populateSubjectDatalist();
  }

  appData.udalosti.push(newEvent);
  saveData();
  selectedDateISO = newEvent.date;
  currentViewDate = new Date(newEvent.date + 'T00:00:00');
  taskForm.reset();
  modalBackdrop.classList.remove('open');
  renderAll();
});

document.querySelectorAll('.mobile-tabs button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mobile-tabs button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('calendarPanel').classList.toggle('hidden-mobile', tab !== 'calendar');
    document.getElementById('tasksPanel').classList.toggle('hidden-mobile', tab !== 'tasks');
  });
});

initApp();
