/**
 * Udaan — Reminders Screen & Browser Notification Scheduler (Section 9)
 * - Fires browser notifications 10 minutes (or configured LeadMinutes) before Task & Health Record items
 * - Requests notification permission cleanly on first use
 * - Provides manual "Sync to Google Calendar" trigger
 */

import { Api } from '../api.js';
import { formatTime12h, formatDateDisplay } from './dashboard.js';

const NOTIFIED_KEY = 'udaan_notified_ids';
let reminderCheckInterval = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getNotifiedSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function markNotified(key) {
  const set = getNotifiedSet();
  set.add(key);
  const trimmed = Array.from(set).slice(-200);
  localStorage.setItem(NOTIFIED_KEY, JSON.stringify(trimmed));
}

export async function requestNotificationPermissionIfNeeded(remindersEnabled) {
  if (!remindersEnabled) return 'disabled';
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'default') {
    try {
      return await Notification.requestPermission();
    } catch {
      return 'denied';
    }
  }
  return Notification.permission;
}

export function startReminderWatcher(getDashboardDataFn) {
  if (reminderCheckInterval) clearInterval(reminderCheckInterval);

  const checkNow = () => {
    const data = getDashboardDataFn();
    if (!data || !data.config) return;
    const enabled = String(data.config.RemindersEnabled || 'true').toLowerCase() === 'true';
    if (!enabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const leadMins = Math.max(1, Number(data.config.LeadMinutes || 10));
    const leadMs = leadMins * 60 * 1000;
    const reminders = Array.isArray(data.upcomingReminders) ? data.upcomingReminders : [];
    const notified = getNotifiedSet();
    const now = Date.now();

    reminders.forEach((rem) => {
      const target = new Date(`${rem.date}T${rem.time}:00+05:30`).getTime();
      if (isNaN(target)) return;
      const diff = target - now;
      const uniqueKey = `${rem.id}_${rem.date}_${rem.time}`;

      if (diff > 0 && diff <= leadMs && !notified.has(uniqueKey)) {
        markNotified(uniqueKey);
        try {
          new Notification(`Udaan Reminder (${rem.source})`, {
            body: `${rem.title} at ${formatTime12h(rem.time)}${rem.note ? ' — ' + rem.note : ''}`,
            tag: uniqueKey
          });
        } catch {
          // Ignore browser restriction errors
        }
      }
    });
  };

  checkNow();
  reminderCheckInterval = setInterval(checkNow, 30000);
}

function formatCountdown(dateStr, timeStr) {
  const target = new Date(`${dateStr}T${timeStr}:00+05:30`).getTime();
  if (isNaN(target)) return '';
  const diff = target - Date.now();
  if (diff <= 0) return 'Due now';
  const totalMins = Math.floor(diff / 60000);
  const days = Math.floor(totalMins / 1440);
  const hrs = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `in ${days}d ${hrs}h`;
  if (hrs > 0) return `in ${hrs}h ${mins}m`;
  return `in ${mins}m`;
}

export async function renderRemindersScreen(container, dashboardData, ctx) {
  const cfg = (dashboardData && dashboardData.config) || {};
  const remindersEnabled = String(cfg.RemindersEnabled || 'true').toLowerCase() === 'true';
  const reminders = (dashboardData && dashboardData.upcomingReminders) || [];
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';

  container.innerHTML = `
    <div class="card">
      <div class="section-header">
        <h2 class="section-title">Upcoming Reminders</h2>
        <button type="button" id="syncCalBtn" class="btn btn-secondary" style="min-height:40px;padding:6px 12px;font-size:12.5px;">
          Sync Calendar
        </button>
      </div>

      <p class="field-hint" style="margin-top:0;">
        Only <strong>Task</strong> and <strong>Health Record</strong> items trigger reminders (${Number(cfg.LeadMinutes || 10)} min before) and back up to your <strong>"Udaan"</strong> Google Calendar.
      </p>

      ${remindersEnabled && perm === 'default' ? `
        <div class="filter-chip-bar" style="margin-bottom:12px;">
          <span>Enable browser pop-up notifications for upcoming alerts?</span>
          <button type="button" id="enableNotifBtn" class="btn btn-primary" style="min-height:36px;padding:4px 10px;font-size:12px;">Allow</button>
        </div>
      ` : ''}

      ${!remindersEnabled ? `
        <div class="filter-chip-bar" style="margin-bottom:12px;">
          <span>Reminders are currently turned OFF in Settings.</span>
        </div>
      ` : ''}

      ${reminders.length === 0 ? `
        <div class="empty-state">No upcoming reminders.</div>
      ` : `
        <div class="reminder-list">
          ${reminders.map((r) => `
            <div class="reminder-item">
              <div class="reminder-meta">
                <p class="reminder-title">${escapeHtml(r.title)}</p>
                <p class="reminder-sub">${escapeHtml(r.source)} · ${escapeHtml(formatDateDisplay(r.date))} at ${escapeHtml(formatTime12h(r.time))}</p>
                ${r.note ? `<p class="sub-note">${escapeHtml(r.note)}</p>` : ''}
              </div>
              <span class="countdown-badge">${escapeHtml(formatCountdown(r.date, r.time))}</span>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;

  const enableBtn = document.getElementById('enableNotifBtn');
  if (enableBtn) {
    enableBtn.addEventListener('click', async () => {
      const status = await requestNotificationPermissionIfNeeded(true);
      ctx.showToast(status === 'granted' ? 'Browser notifications enabled!' : 'Notification permission not granted.', status !== 'granted');
      renderRemindersScreen(container, dashboardData, ctx);
    });
  }

  document.getElementById('syncCalBtn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Syncing...';
    const res = await Api.syncCalendar();
    btn.disabled = false;
    btn.textContent = 'Sync Calendar';
    if (res.ok) {
      ctx.showToast(`Synced ${res.data.synced || 0} reminder(s) to Google Calendar "Udaan".`);
    } else {
      ctx.showToast(res.error || 'Calendar sync failed.', true);
    }
  });
}
