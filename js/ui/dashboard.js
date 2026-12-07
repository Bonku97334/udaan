/**
 * Udaan — Dashboard (Home) UI
 * Implements all 7 dashboard cards & interactions per Section 7:
 *  1. Greeting Card ("Hello, <name>!", "Make today count.", rotating quote, live IST date/time)
 *  2. Today's Priority Tasks (SL NO, TASK, TIME, TASK TYPE, tick box; clickable row & clickable Task Type filter)
 *  3. Today's Fitness Activity (EXERCISE, ROUNDS, STATUS tick)
 *  4. Today's Routine Work (ROUTINE, START, END, STATUS tick; supports next-day END time)
 *  5. Upcoming Reminders (Task & Health Record with live countdown e.g. "in 1h 49m", View All)
 *  6. Quick Access (Notebook, Finance, Health, More)
 */

import { Api } from '../api.js';

const MOTIVATIONAL_QUOTES = [
  'Small daily disciplines build unstoppable momentum.',
  'Focus on the next right step—consistency lifts dreams.',
  'Win the morning, win the day.',
  'Action cures doubt; discipline turns goals into reality.',
  'Show up today with clarity, calm, and purpose.'
];

let clockTimer = null;
let selectedTaskTypeFilter = null;

export function formatTime12h(hhmm) {
  if (!hhmm) return '—';
  const parts = String(hhmm).split(':');
  if (parts.length < 2) return hhmm;
  let h = parseInt(parts[0], 10);
  const m = parts[1];
  if (isNaN(h)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${String(h).padStart(2, '0')}:${m} ${period}`;
}

export function formatDateDisplay(yyyyMmDd) {
  if (!yyyyMmDd) return '';
  const dt = new Date(`${yyyyMmDd}T00:00:00+05:30`);
  if (isNaN(dt.getTime())) return yyyyMmDd;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric'
  }).format(dt);
}

export function getTodayKolkata() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function formatCountdown(dateStr, timeStr) {
  const target = new Date(`${dateStr}T${timeStr}:00+05:30`);
  const diffMs = target.getTime() - Date.now();
  if (isNaN(target.getTime())) return '';
  if (diffMs <= 0) return 'Due now';

  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;

  if (days > 0) return `in ${days}d ${hours}h`;
  if (hours > 0) return `in ${hours}h ${mins}m`;
  return `in ${mins}m`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderDashboardSkeleton(container) {
  container.innerHTML = `
    <div class="dashboard-grid">
      <div class="card span-full">
        <div class="skeleton-line" style="width: 45%; height: 22px;"></div>
        <div class="skeleton-line" style="width: 70%;"></div>
      </div>
      <div class="card">
        <div class="skeleton-line" style="width: 55%; height: 18px;"></div>
        <div class="skeleton-line" style="height: 120px;"></div>
      </div>
      <div class="card">
        <div class="skeleton-line" style="width: 55%; height: 18px;"></div>
        <div class="skeleton-line" style="height: 120px;"></div>
      </div>
    </div>
  `;
}

export function renderDashboard(container, data, callbacks) {
  if (clockTimer) {
    clearInterval(clockTimer);
    clockTimer = null;
  }

  const userName = (data.config && data.config.UserName) || Api.getUserMeta().userName || 'Friend';
  const quoteIndex = new Date().getMinutes() % MOTIVATIONAL_QUOTES.length;
  const quote = MOTIVATIONAL_QUOTES[quoteIndex];

  const allTasks = Array.isArray(data.todaysTasks) ? data.todaysTasks : [];
  const filteredTasks = selectedTaskTypeFilter
    ? allTasks.filter((t) => t.TaskType === selectedTaskTypeFilter)
    : allTasks;
  const visibleTasks = filteredTasks.slice(0, 10);

  const fitnessItems = Array.isArray(data.todaysFitness) ? data.todaysFitness : [];
  const routineItems = Array.isArray(data.todaysRoutine) ? data.todaysRoutine : [];
  const reminders = Array.isArray(data.upcomingReminders) ? data.upcomingReminders : [];

  container.innerHTML = `
    <div class="dashboard-grid">
      <!-- 1. Greeting Card -->
      <section class="greeting-card span-full" aria-label="Daily Greeting">
        <div class="greeting-top">
          <div>
            <h1 class="greeting-hello">Hello, ${escapeHtml(userName)}!</h1>
            <p class="greeting-sub">Make today count.</p>
          </div>
          <div class="live-clock-pill" id="liveClockBox">
            <span id="liveDateText">${escapeHtml(formatDateDisplay(data.today || getTodayKolkata()))}</span>
            <span class="live-clock-time" id="liveTimeText">--:-- --</span>
          </div>
        </div>
        <p class="greeting-quote">“${escapeHtml(quote)}”</p>
      </section>

      <!-- 2. Today's Priority Tasks -->
      <section class="card" aria-label="Today's Priority Tasks">
        <div class="section-header">
          <h2 class="section-title">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="9 11 12 14 22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
            Today's Priority Tasks
          </h2>
          <button type="button" class="view-all-btn" data-nav-category="Task">View All</button>
        </div>

        ${selectedTaskTypeFilter ? `
          <div class="filter-chip-bar">
            <span>Filtered by: <strong>${escapeHtml(selectedTaskTypeFilter)}</strong></span>
            <button type="button" id="clearTaskFilterBtn" class="link-btn" style="min-height:auto;padding:2px 6px;">Clear</button>
          </div>
        ` : ''}

        ${visibleTasks.length === 0 ? `
          <div class="empty-state">No priority tasks scheduled for today.</div>
        ` : `
          <div class="table-scroll">
            <table class="udaan-table">
              <thead>
                <tr>
                  <th>SL NO</th>
                  <th>TASK</th>
                  <th>TIME</th>
                  <th>TASK TYPE</th>
                  <th>DONE</th>
                </tr>
              </thead>
              <tbody>
                ${visibleTasks.map((t, idx) => `
                  <tr class="clickable-row ${t.Done ? 'row-done' : ''}" data-task-id="${escapeHtml(t.ID)}">
                    <td>${idx + 1}</td>
                    <td><strong>${escapeHtml(t.Title)}</strong></td>
                    <td>${escapeHtml(formatTime12h(t.Time))}</td>
                    <td class="no-strike">
                      <span class="type-pill" data-filter-type="${escapeHtml(t.TaskType)}">${escapeHtml(t.TaskType)}</span>
                    </td>
                    <td class="no-strike" style="padding:0;">
                      <label class="tick-wrap" aria-label="Mark ${escapeHtml(t.Title)} done">
                        <input type="checkbox" class="tick-box task-tick" data-id="${escapeHtml(t.ID)}" ${t.Done ? 'checked' : ''} />
                      </label>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>

      <!-- 3. Today's Fitness Activity -->
      <section class="card" aria-label="Today's Fitness Activity">
        <div class="section-header">
          <h2 class="section-title">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6.5 6.5h11v11h-11z" />
              <path d="M2 9v6" />
              <path d="M22 9v6" />
            </svg>
            Today's Fitness Activity
          </h2>
          <button type="button" class="view-all-btn" data-nav-category="Fitness">Manage</button>
        </div>

        ${fitnessItems.length === 0 ? `
          <div class="empty-state">No active exercises yet. Tap + to add your workout list.</div>
        ` : `
          <div class="table-scroll">
            <table class="udaan-table">
              <thead>
                <tr>
                  <th>EXERCISE</th>
                  <th>ROUNDS</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                ${fitnessItems.map((f) => `
                  <tr class="${f.Done ? 'row-done' : ''}">
                    <td><strong>${escapeHtml(f.Exercise)}</strong></td>
                    <td>${escapeHtml(f.Rounds)}</td>
                    <td class="no-strike" style="padding:0;">
                      <label class="tick-wrap" aria-label="Complete ${escapeHtml(f.Exercise)}">
                        <input type="checkbox" class="tick-box daily-tick" data-kind="Fitness" data-id="${escapeHtml(f.ID)}" ${f.Done ? 'checked' : ''} />
                      </label>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>

      <!-- 4. Today's Routine Work -->
      <section class="card" aria-label="Today's Routine Work">
        <div class="section-header">
          <h2 class="section-title">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            Today's Routine Work
          </h2>
          <button type="button" class="view-all-btn" data-nav-category="Daily Routine">Manage</button>
        </div>

        ${routineItems.length === 0 ? `
          <div class="empty-state">No daily routine items yet. Tap + to build your routine.</div>
        ` : `
          <div class="table-scroll">
            <table class="udaan-table">
              <thead>
                <tr>
                  <th>ROUTINE</th>
                  <th>START</th>
                  <th>END</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                ${routineItems.map((r) => {
                  const crossesMidnight = r.StartTime && r.EndTime && r.EndTime < r.StartTime;
                  const endText = r.EndTime
                    ? `${formatTime12h(r.EndTime)}${crossesMidnight ? ' (+1d)' : ''}`
                    : '—';
                  return `
                    <tr class="${r.Done ? 'row-done' : ''}">
                      <td><strong>${escapeHtml(r.Routine)}</strong></td>
                      <td>${escapeHtml(formatTime12h(r.StartTime))}</td>
                      <td>${escapeHtml(endText)}</td>
                      <td class="no-strike" style="padding:0;">
                        <label class="tick-wrap" aria-label="Complete ${escapeHtml(r.Routine)}">
                          <input type="checkbox" class="tick-box daily-tick" data-kind="Routine" data-id="${escapeHtml(r.ID)}" ${r.Done ? 'checked' : ''} />
                        </label>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>

      <!-- 5. Upcoming Reminders -->
      <section class="card" aria-label="Upcoming Reminders">
        <div class="section-header">
          <h2 class="section-title">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            Upcoming Reminders
          </h2>
          <button type="button" class="view-all-btn" data-go-route="reminders">View All</button>
        </div>

        ${reminders.length === 0 ? `
          <div class="empty-state">No upcoming reminders.</div>
        ` : `
          <div class="reminder-list" id="dashboardReminderList">
            ${reminders.slice(0, 5).map((rem) => `
              <div class="reminder-item">
                <div class="reminder-meta">
                  <p class="reminder-title">${escapeHtml(rem.title)}</p>
                  <p class="reminder-sub">${escapeHtml(rem.source)} · ${escapeHtml(formatDateDisplay(rem.date))} at ${escapeHtml(formatTime12h(rem.time))}</p>
                </div>
                <span class="countdown-badge" data-rem-date="${escapeHtml(rem.date)}" data-rem-time="${escapeHtml(rem.time)}">
                  ${escapeHtml(formatCountdown(rem.date, rem.time))}
                </span>
              </div>
            `).join('')}
          </div>
        `}
      </section>

      <!-- 6. Quick Access (Notebook, Finance, Health, More) -->
      <section class="card span-full" aria-label="Quick Access">
        <div class="section-header">
          <h2 class="section-title">Quick Access</h2>
        </div>
        <div class="quick-grid">
          <button type="button" class="quick-tile" data-nav-category="My Note Book">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            <span>Notebook</span>
          </button>

          <button type="button" class="quick-tile" data-nav-category="Finance Planning">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
            <span>Finance</span>
          </button>

          <button type="button" class="quick-tile" data-nav-category="Health Record">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
            </svg>
            <span>Health</span>
          </button>

          <button type="button" class="quick-tile" data-go-route="more">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="1" />
              <circle cx="19" cy="12" r="1" />
              <circle cx="5" cy="12" r="1" />
            </svg>
            <span>More</span>
          </button>
        </div>
      </section>
    </div>
  `;

  // Live IST Date & 12-hour Clock + Reminder Countdowns
  const updateLiveClock = () => {
    const now = new Date();
    const dateEl = document.getElementById('liveDateText');
    const timeEl = document.getElementById('liveTimeText');
    if (dateEl) {
      dateEl.textContent = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        weekday: 'short',
        month: 'short',
        day: '2-digit',
        year: 'numeric'
      }).format(now);
    }
    if (timeEl) {
      timeEl.textContent = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).format(now);
    }

    document.querySelectorAll('.countdown-badge').forEach((badge) => {
      const d = badge.getAttribute('data-rem-date');
      const t = badge.getAttribute('data-rem-time');
      if (d && t) badge.textContent = formatCountdown(d, t);
    });
  };
  updateLiveClock();
  clockTimer = setInterval(updateLiveClock, 15000);

  // Task Type Filter Pill Click
  container.querySelectorAll('.type-pill').forEach((pill) => {
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedTaskTypeFilter = pill.getAttribute('data-filter-type');
      renderDashboard(container, data, callbacks);
    });
  });

  const clearFilterBtn = document.getElementById('clearTaskFilterBtn');
  if (clearFilterBtn) {
    clearFilterBtn.addEventListener('click', () => {
      selectedTaskTypeFilter = null;
      renderDashboard(container, data, callbacks);
    });
  }

  // Clickable Task Row -> Open Task Detail Modal
  container.querySelectorAll('tr[data-task-id]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.tick-wrap') || e.target.closest('.type-pill')) return;
      const taskId = row.getAttribute('data-task-id');
      const task = allTasks.find((t) => t.ID === taskId);
      if (task && callbacks.onOpenTaskDetail) {
        callbacks.onOpenTaskDetail(task);
      }
    });
  });

  // Task Tick Box
  container.querySelectorAll('.task-tick').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const id = cb.getAttribute('data-id');
      const done = cb.checked;
      const tr = cb.closest('tr');
      if (tr) tr.classList.toggle('row-done', done);
      const taskObj = allTasks.find((t) => t.ID === id);
      if (taskObj) taskObj.Done = done;
      Api.setCachedDashboard(data);

      const res = await Api.updateRecord('Task', id, { Done: done });
      if (!res.ok) {
        cb.checked = !done;
        if (tr) tr.classList.toggle('row-done', !done);
        callbacks.showToast(res.error || 'Could not update task.', true);
      } else if (res.queued) {
        callbacks.showToast('Saved offline. Will sync when online.');
      }
    });
  });

  // Fitness & Routine DailyLog Tick Boxes
  container.querySelectorAll('.daily-tick').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const kind = cb.getAttribute('data-kind');
      const itemId = cb.getAttribute('data-id');
      const done = cb.checked;
      const tr = cb.closest('tr');
      if (tr) tr.classList.toggle('row-done', done);

      const list = kind === 'Fitness' ? fitnessItems : routineItems;
      const entry = list.find((x) => x.ID === itemId);
      if (entry) entry.Done = done;
      Api.setCachedDashboard(data);

      const today = data.today || getTodayKolkata();
      const res = await Api.toggleDaily(today, kind, itemId, done);
      if (!res.ok) {
        cb.checked = !done;
        if (tr) tr.classList.toggle('row-done', !done);
        callbacks.showToast(res.error || 'Could not update status.', true);
      } else if (res.queued) {
        callbacks.showToast('Saved offline. Will sync when online.');
      }
    });
  });

  // Navigation buttons inside Dashboard
  container.querySelectorAll('[data-go-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.navigate(btn.getAttribute('data-go-route'));
    });
  });

  container.querySelectorAll('[data-nav-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.openCategory(btn.getAttribute('data-nav-category'));
    });
  });
}
