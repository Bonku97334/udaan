/**
 * Udaan — Settings Screen (Section 12)
 * - Apps Script Web App URL & Connection Test
 * - Theme (dark default / light)
 * - Greeting Name
 * - Manage Lists (add, edit, remove, re-order): PersonNames, TaskTypes, FinanceCategories, DreamCategories, Fitness, Daily Routine
 * - Reminders on/off
 * - Calendar colours
 * - Change PIN (asks current PIN first) & Idle Lock time
 */

import { Api } from '../api.js';
import { requestNotificationPermissionIfNeeded } from './reminders.js';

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

export async function renderSettingsScreen(container, dashboardData, ctx) {
  const cfg = (dashboardData && dashboardData.config) || {};
  const lists = (dashboardData && dashboardData.lists) || {};
  const currentUrl = Api.getScriptUrl();
  const currentTheme = cfg.Theme || Api.getUserMeta().theme || 'dark';
  const currentName = cfg.UserName || Api.getUserMeta().userName || 'Friend';
  const lockMinutes = Number(cfg.LockMinutes || Api.getUserMeta().lockMinutes || 10);
  const remindersEnabled = String(cfg.RemindersEnabled || 'true').toLowerCase() === 'true';

  let colors = { ...DEFAULT_COLORS };
  try {
    if (cfg.CalendarColors) colors = { ...colors, ...JSON.parse(cfg.CalendarColors) };
  } catch {
    // Use defaults
  }

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:14px;">
      <!-- 1. Connection & Apps Script URL -->
      <section class="card">
        <div class="section-header">
          <h2 class="section-title">Settings</h2>
          <button type="button" id="setBackBtn" class="view-all-btn">Home</button>
        </div>

        <div class="form-group">
          <label class="field-label" for="setUrlInput">Google Apps Script Web App URL</label>
          <input id="setUrlInput" type="url" class="text-input" value="${escapeHtml(currentUrl)}" />
        </div>
        <div class="form-actions" style="margin-top:10px;">
          <button type="button" id="testConnBtn" class="btn btn-secondary">Test Connection</button>
          <button type="button" id="saveUrlSettingBtn" class="btn btn-primary">Save URL</button>
        </div>
      </section>

      <!-- 2. Profile, Theme & Reminders -->
      <section class="card">
        <h3 class="section-title" style="margin-bottom:12px;">Profile, Theme &amp; Reminders</h3>
        <form id="generalSettingsForm" class="udaan-form">
          <div class="form-group">
            <label class="field-label" for="setUserName">Your Name (Greeting)</label>
            <input id="setUserName" type="text" class="text-input" value="${escapeHtml(currentName)}" required />
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="field-label" for="setTheme">Theme</label>
              <select id="setTheme" class="text-input">
                <option value="dark" ${currentTheme === 'dark' ? 'selected' : ''}>Dark Navy (Default)</option>
                <option value="light" ${currentTheme === 'light' ? 'selected' : ''}>Light</option>
              </select>
            </div>

            <div class="form-group">
              <label class="field-label" for="setLockMins">Auto-Lock (minutes)</label>
              <input id="setLockMins" type="number" min="1" max="120" class="text-input" value="${lockMinutes}" required />
            </div>
          </div>

          <label class="checkbox-card">
            <input id="setRemindersOn" type="checkbox" class="tick-box" ${remindersEnabled ? 'checked' : ''} />
            <span>Enable Reminders &amp; Google Calendar Alerts</span>
          </label>

          <button type="submit" class="btn btn-primary btn-block">Save Preferences</button>
        </form>
      </section>

      <!-- 3. Manage Dropdown Lists & Master Lists -->
      <section class="card">
        <h3 class="section-title" style="margin-bottom:8px;">Manage Lists &amp; Master Routines</h3>
        <p class="field-hint" style="margin-top:0;">Add, edit, remove, or re-order your dropdown lists and daily master lists.</p>

        <div class="form-group" style="margin-bottom:10px;">
          <label class="field-label" for="listPicker">Choose List to Manage</label>
          <select id="listPicker" class="text-input">
            <option value="PersonNames">Person Names (Health Record)</option>
            <option value="TaskTypes">Task Types</option>
            <option value="FinanceCategories">Finance Categories</option>
            <option value="DreamCategories">Dream Categories</option>
            <option value="Fitness">Fitness Exercises (Order / Edit)</option>
            <option value="Daily Routine">Daily Routine Items (Order / Edit)</option>
          </select>
        </div>

        <div id="listManagerArea"></div>
      </section>

      <!-- 4. Calendar Colours -->
      <section class="card">
        <h3 class="section-title" style="margin-bottom:10px;">Calendar Dot Colours</h3>
        <div class="color-grid">
          ${Object.keys(colors).map((key) => `
            <label class="color-item">
              <span>${escapeHtml(key)}</span>
              <input type="color" class="cal-color-input" data-color-key="${escapeHtml(key)}" value="${escapeHtml(colors[key])}" />
            </label>
          `).join('')}
        </div>
        <button type="button" id="saveColorsBtn" class="btn btn-primary btn-block" style="margin-top:12px;">Save Calendar Colours</button>
      </section>

      <!-- 5. Change 4-Digit PIN & Lock Now -->
      <section class="card">
        <h3 class="section-title" style="margin-bottom:10px;">Security &amp; 4-Digit PIN</h3>
        <form id="changePinForm" class="udaan-form">
          <div class="form-row-2">
            <div class="form-group">
              <label class="field-label" for="curPinInput">Current 4-Digit PIN</label>
              <input id="curPinInput" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" class="text-input" placeholder="••••" required />
            </div>
            <div class="form-group">
              <label class="field-label" for="newPinInput">New 4-Digit PIN</label>
              <input id="newPinInput" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" class="text-input" placeholder="••••" required />
            </div>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Change PIN</button>
            <button type="button" id="lockNowBtn" class="btn btn-danger">Lock App Now</button>
          </div>
        </form>
      </section>
    </div>
  `;

  document.getElementById('setBackBtn').addEventListener('click', () => ctx.navigate('home'));

  // URL Save & Test
  document.getElementById('saveUrlSettingBtn').addEventListener('click', () => {
    const val = document.getElementById('setUrlInput').value.trim();
    if (!val.startsWith('https://')) {
      ctx.showToast('Enter a valid https:// Apps Script URL.', true);
      return;
    }
    Api.setScriptUrl(val);
    ctx.showToast('Apps Script URL saved in browser.');
  });

  document.getElementById('testConnBtn').addEventListener('click', async () => {
    const val = document.getElementById('setUrlInput').value.trim();
    if (val) Api.setScriptUrl(val);
    const res = await Api.ping();
    if (res.ok) {
      ctx.showToast('Connection successful! Bridge is active.');
    } else {
      ctx.showToast(res.error || 'Connection failed.', true);
    }
  });

  // General Preferences
  document.getElementById('generalSettingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const UserName = document.getElementById('setUserName').value.trim() || 'Friend';
    const Theme = document.getElementById('setTheme').value;
    const LockMinutes = Math.max(1, Number(document.getElementById('setLockMins').value || 10));
    const RemindersEnabled = document.getElementById('setRemindersOn').checked;

    if (RemindersEnabled) {
      await requestNotificationPermissionIfNeeded(true);
    }

    const res = await Api.updateConfig({
      UserName,
      Theme,
      LockMinutes: String(LockMinutes),
      RemindersEnabled: String(RemindersEnabled)
    });

    if (res.ok) {
      ctx.applyTheme(Theme);
      Api.setUserMeta({ userName: UserName, theme: Theme, lockMinutes: LockMinutes });
      await ctx.refreshDashboardCache();
      ctx.showToast('Settings saved!');
    } else {
      ctx.showToast(res.error || 'Could not save settings.', true);
    }
  });

  // List Manager
  const listPicker = document.getElementById('listPicker');
  const listArea = document.getElementById('listManagerArea');
  const renderSelectedList = () => {
    const selected = listPicker.value;
    if (selected === 'Fitness' || selected === 'Daily Routine') {
      listArea.innerHTML = `
        <button type="button" id="jumpMasterListBtn" class="btn btn-secondary btn-block">
          Open ${selected} Master List (Add / Edit / Re-order)
        </button>
      `;
      document.getElementById('jumpMasterListBtn').addEventListener('click', () => {
        ctx.openCategory(selected);
      });
      return;
    }

    const items = [...(lists[selected] || [])];
    listArea.innerHTML = `
      <div style="display:flex;gap:8px;margin-bottom:10px;">
        <input id="newListItemInput" type="text" class="text-input" placeholder="Add new item..." />
        <button type="button" id="addListItemBtn" class="btn btn-primary">Add</button>
      </div>
      ${items.length === 0 ? '<div class="empty-state">No items yet.</div>' : `
        <div class="reminder-list">
          ${items.map((val, idx) => `
            <div class="reminder-item" style="padding:8px 10px;">
              <strong>${escapeHtml(val)}</strong>
              <div class="row-actions">
                <button type="button" class="mini-btn list-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" class="mini-btn list-down" data-idx="${idx}" ${idx === items.length - 1 ? 'disabled' : ''}>↓</button>
                <button type="button" class="mini-btn list-edit" data-idx="${idx}">Edit</button>
                <button type="button" class="mini-btn danger list-del" data-idx="${idx}">Del</button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    `;

    const persistList = async (updatedArr) => {
      const res = await Api.saveList(selected, updatedArr);
      if (res.ok) {
        lists[selected] = res.data[selected] || updatedArr;
        await ctx.refreshDashboardCache();
        ctx.showToast('List updated.');
        renderSelectedList();
      } else {
        ctx.showToast(res.error || 'Failed to update list.', true);
      }
    };

    document.getElementById('addListItemBtn').addEventListener('click', () => {
      const v = document.getElementById('newListItemInput').value.trim();
      if (!v) return;
      if (!items.includes(v)) items.push(v);
      persistList(items);
    });

    listArea.querySelectorAll('.list-up').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.getAttribute('data-idx'));
        [items[i - 1], items[i]] = [items[i], items[i - 1]];
        persistList(items);
      });
    });

    listArea.querySelectorAll('.list-down').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.getAttribute('data-idx'));
        [items[i], items[i + 1]] = [items[i + 1], items[i]];
        persistList(items);
      });
    });

    listArea.querySelectorAll('.list-edit').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.getAttribute('data-idx'));
        const nextVal = window.prompt('Edit item name:', items[i]);
        if (nextVal && nextVal.trim()) {
          items[i] = nextVal.trim();
          persistList(items);
        }
      });
    });

    listArea.querySelectorAll('.list-del').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.getAttribute('data-idx'));
        items.splice(i, 1);
        persistList(items);
      });
    });
  };

  listPicker.addEventListener('change', renderSelectedList);
  renderSelectedList();

  // Save Calendar Colours
  document.getElementById('saveColorsBtn').addEventListener('click', async () => {
    const nextColors = {};
    document.querySelectorAll('.cal-color-input').forEach((inp) => {
      nextColors[inp.getAttribute('data-color-key')] = inp.value;
    });
    const res = await Api.updateConfig({ CalendarColors: nextColors });
    if (res.ok) {
      await ctx.refreshDashboardCache();
      ctx.showToast('Calendar colours saved!');
    } else {
      ctx.showToast(res.error || 'Could not save colours.', true);
    }
  });

  // Change PIN
  document.getElementById('changePinForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cur = document.getElementById('curPinInput').value.trim();
    const next = document.getElementById('newPinInput').value.trim();
    if (!/^\d{4}$/.test(cur) || !/^\d{4}$/.test(next)) {
      ctx.showToast('PIN must be 4 digits.', true);
      return;
    }
    const res = await Api.changePin(cur, next);
    if (res.ok) {
      document.getElementById('curPinInput').value = '';
      document.getElementById('newPinInput').value = '';
      ctx.showToast('PIN changed successfully!');
    } else {
      ctx.showToast(res.error || 'Could not change PIN.', true);
    }
  });

  document.getElementById('lockNowBtn').addEventListener('click', () => {
    ctx.lockApp('App locked.');
  });
}
