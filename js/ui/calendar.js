/**
 * Udaan — Calendar View inside Planner (Section 10)
 * - Month view with Previous, Next, Today buttons + toggle to List view
 * - Coloured dots per Task Type, Health Record, Finance Planning, and Dreams
 * - Tap a date to view/tick/edit/delete that day's items (respecting past-date lock)
 * - Colour legend below the calendar
 */

import { Api } from '../api.js';
import { formatTime12h, formatDateDisplay, getTodayKolkata } from './dashboard.js';

const DEFAULT_COLORS = {
  Professional: '#38BDF8',
  Personal: '#2DD4BF',
  Social: '#F472B6',
  'Ad-hoc': '#FB923C',
  'Home work': '#A78BFA',
  'Long goal': '#FACC15',
  Unplanned: '#94A3B8',
  Appointment: '#F87171',
  Health: '#F87171',
  Finance: '#34D399',
  Dreams: '#C084FC'
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseColors(cfg) {
  try {
    const raw = cfg && cfg.CalendarColors ? JSON.parse(cfg.CalendarColors) : {};
    return { ...DEFAULT_COLORS, ...raw };
  } catch {
    return { ...DEFAULT_COLORS };
  }
}

export async function renderCalendarScreen(container, dashboardData, ctx) {
  const today = getTodayKolkata();
  const [initY, initM] = today.split('-').map(Number);

  const calState = {
    year: initY,
    month: initM - 1, // 0-indexed
    selectedDate: today,
    viewMode: 'month', // 'month' | 'list'
    eventsByDate: {},
    colors: parseColors(dashboardData && dashboardData.config)
  };

  container.innerHTML = `
    <div class="card">
      <div class="section-header">
        <h2 class="section-title">Calendar View</h2>
        <button type="button" id="calBackBtn" class="view-all-btn">Planner</button>
      </div>
      <div class="skeleton-line" style="height:220px;"></div>
    </div>
  `;
  document.getElementById('calBackBtn').addEventListener('click', () => ctx.navigate('planner'));

  // Fetch all 4 calendar-dated categories in parallel
  const [tasksRes, healthRes, financeRes, dreamsRes] = await Promise.all([
    Api.listRecords('Task'),
    Api.listRecords('Health Record'),
    Api.listRecords('Finance Planning'),
    Api.listRecords('Dreams')
  ]);

  const map = {};
  const pushEvent = (dateStr, ev) => {
    if (!dateStr) return;
    if (!map[dateStr]) map[dateStr] = [];
    map[dateStr].push(ev);
  };

  (tasksRes.data || []).forEach((t) => {
    const dotColor = calState.colors[t.TaskType] || calState.colors.Personal;
    pushEvent(t.Date, {
      id: t.ID,
      category: 'Task',
      title: t.Title,
      sub: `${t.TaskType} · ${formatTime12h(t.Time)}`,
      color: dotColor,
      done: Boolean(t.Done),
      date: t.Date,
      canTick: true
    });
  });

  (healthRes.data || []).forEach((h) => {
    const dotColor = h.Type === 'DOCTOR VISIT'
      ? (calState.colors.Appointment || calState.colors.Health)
      : calState.colors.Health;
    pushEvent(h.Date, {
      id: h.ID,
      category: 'Health Record',
      title: `${h.Person} — ${h.Type}`,
      sub: `${formatTime12h(h.Time)} · ${h.ValueNote}`,
      color: dotColor,
      done: false,
      date: h.Date,
      canTick: false
    });
  });

  (financeRes.data || []).forEach((f) => {
    pushEvent(f.TargetDate, {
      id: f.ID,
      category: 'Finance Planning',
      title: `${f.Item} (₹${Number(f.Budget || 0).toLocaleString('en-IN')})`,
      sub: `Finance · ${f.Category}`,
      color: calState.colors.Finance,
      done: Boolean(f.Done),
      date: f.TargetDate,
      canTick: true
    });
  });

  (dreamsRes.data || []).forEach((d) => {
    pushEvent(d.TargetDate, {
      id: d.ID,
      category: 'Dreams',
      title: `${d.Item} (₹${Number(d.Budget || 0).toLocaleString('en-IN')})`,
      sub: `Dream · ${d.Category}`,
      color: calState.colors.Dreams,
      done: Boolean(d.Done),
      date: d.TargetDate,
      canTick: true
    });
  });

  calState.eventsByDate = map;
  drawCalendar(container, calState, today, ctx);
}

function drawCalendar(container, calState, today, ctx) {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const firstDay = new Date(calState.year, calState.month, 1).getDay();
  const daysInMonth = new Date(calState.year, calState.month + 1, 0).getDate();
  const monthPrefix = `${calState.year}-${String(calState.month + 1).padStart(2, '0')}`;

  // Build month grid cells
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push('');
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${monthPrefix}-${String(d).padStart(2, '0')}`);
  }

  // Build list view items for current month
  const monthDates = Object.keys(calState.eventsByDate)
    .filter((d) => d.startsWith(monthPrefix))
    .sort();

  const selectedItems = calState.eventsByDate[calState.selectedDate] || [];

  container.innerHTML = `
    <div class="card">
      <div class="section-header">
        <h2 class="section-title">Calendar View</h2>
        <div style="display:flex;gap:6px;">
          <button type="button" id="toggleCalModeBtn" class="btn btn-secondary" style="min-height:40px;padding:6px 10px;font-size:12px;">
            ${calState.viewMode === 'month' ? 'List View' : 'Month View'}
          </button>
          <button type="button" id="calBackPlannerBtn" class="btn btn-secondary" style="min-height:40px;padding:6px 10px;font-size:12px;">
            Planner
          </button>
        </div>
      </div>

      <!-- Month Controls -->
      <div class="cal-nav-bar">
        <button type="button" id="prevMonthBtn" class="mini-btn" aria-label="Previous month">‹ Prev</button>
        <strong class="cal-month-label">${monthNames[calState.month]} ${calState.year}</strong>
        <div style="display:flex;gap:6px;">
          <button type="button" id="todayMonthBtn" class="mini-btn">Today</button>
          <button type="button" id="nextMonthBtn" class="mini-btn" aria-label="Next month">Next ›</button>
        </div>
      </div>

      ${calState.viewMode === 'month' ? `
        <div class="cal-weekdays">
          <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
        </div>
        <div class="cal-grid">
          ${cells.map((dateStr) => {
            if (!dateStr) return '<div class="cal-cell empty"></div>';
            const dayNum = Number(dateStr.slice(-2));
            const events = calState.eventsByDate[dateStr] || [];
            const uniqueColors = Array.from(new Set(events.map((e) => e.color))).slice(0, 4);
            const isToday = dateStr === today;
            const isSelected = dateStr === calState.selectedDate;
            return `
              <button
                type="button"
                class="cal-cell ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}"
                data-cal-date="${dateStr}"
              >
                <span class="cal-day-num">${dayNum}</span>
                <span class="cal-dots">
                  ${uniqueColors.map((c) => `<span class="cal-dot" style="background:${escapeHtml(c)};"></span>`).join('')}
                </span>
              </button>
            `;
          }).join('')}
        </div>

        <!-- Selected Date Drawer -->
        <div class="cal-day-drawer">
          <h3 class="cal-drawer-title">${escapeHtml(formatDateDisplay(calState.selectedDate))}</h3>
          ${selectedItems.length === 0 ? `
            <div class="empty-state" style="padding:14px;">Nothing scheduled on this date.</div>
          ` : `
            <div class="reminder-list">
              ${selectedItems.map((ev) => renderDayEventRow(ev, today)).join('')}
            </div>
          `}
        </div>
      ` : `
        <!-- Month List View -->
        <div class="cal-day-drawer" style="margin-top:8px;">
          ${monthDates.length === 0 ? `
            <div class="empty-state">No scheduled items in ${monthNames[calState.month]} ${calState.year}.</div>
          ` : monthDates.map((d) => `
            <div style="margin-bottom:12px;">
              <h4 class="cal-drawer-title" style="margin-bottom:6px;">${escapeHtml(formatDateDisplay(d))}</h4>
              <div class="reminder-list">
                ${calState.eventsByDate[d].map((ev) => renderDayEventRow(ev, today)).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `}

      <!-- Colour Legend -->
      <div class="cal-legend">
        ${Object.keys(calState.colors).map((label) => `
          <span class="legend-item">
            <span class="cal-dot" style="background:${escapeHtml(calState.colors[label])};"></span>
            <span>${escapeHtml(label)}</span>
          </span>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('calBackPlannerBtn').addEventListener('click', () => ctx.navigate('planner'));
  document.getElementById('toggleCalModeBtn').addEventListener('click', () => {
    calState.viewMode = calState.viewMode === 'month' ? 'list' : 'month';
    drawCalendar(container, calState, today, ctx);
  });

  document.getElementById('prevMonthBtn').addEventListener('click', () => {
    calState.month -= 1;
    if (calState.month < 0) {
      calState.month = 11;
      calState.year -= 1;
    }
    drawCalendar(container, calState, today, ctx);
  });

  document.getElementById('nextMonthBtn').addEventListener('click', () => {
    calState.month += 1;
    if (calState.month > 11) {
      calState.month = 0;
      calState.year += 1;
    }
    drawCalendar(container, calState, today, ctx);
  });

  document.getElementById('todayMonthBtn').addEventListener('click', () => {
    const [y, m] = today.split('-').map(Number);
    calState.year = y;
    calState.month = m - 1;
    calState.selectedDate = today;
    drawCalendar(container, calState, today, ctx);
  });

  container.querySelectorAll('[data-cal-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      calState.selectedDate = btn.getAttribute('data-cal-date');
      drawCalendar(container, calState, today, ctx);
    });
  });

  // Tick or Delete actions inside Calendar drawer
  container.querySelectorAll('.cal-ev-tick').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const cat = cb.getAttribute('data-cat');
      const id = cb.getAttribute('data-id');
      const done = cb.checked;
      const res = await Api.updateRecord(cat, id, { Done: done });
      if (res.ok) {
        ctx.showToast('Updated.');
        ctx.refreshDashboardCache();
      } else {
        cb.checked = !done;
        ctx.showToast(res.error || 'Locked.', true);
      }
    });
  });

  container.querySelectorAll('.cal-ev-open').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.openCategory(btn.getAttribute('data-cat'));
    });
  });
}

function renderDayEventRow(ev, today) {
  const isPast = ev.date < today;
  return `
    <div class="reminder-item">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <span class="cal-dot" style="width:10px;height:10px;background:${escapeHtml(ev.color)};flex-shrink:0;"></span>
        <div class="reminder-meta">
          <p class="reminder-title" style="${ev.done ? 'text-decoration:line-through;opacity:0.65;' : ''}">${escapeHtml(ev.title)}</p>
          <p class="reminder-sub">${escapeHtml(ev.sub)}</p>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        ${ev.canTick ? `
          <label class="tick-wrap" style="min-width:38px;min-height:38px;">
            <input type="checkbox" class="tick-box cal-ev-tick" data-cat="${escapeHtml(ev.category)}" data-id="${escapeHtml(ev.id)}" ${ev.done ? 'checked' : ''} ${isPast ? 'disabled' : ''} />
          </label>
        ` : ''}
        <button type="button" class="mini-btn cal-ev-open" data-cat="${escapeHtml(ev.category)}" style="min-height:36px;padding:4px 8px;">
          Open
        </button>
      </div>
    </div>
  `;
}
