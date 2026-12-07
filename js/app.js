/**
 * Udaan — Complete Application Controller
 */

import { Api } from './api.js';
import {
  renderDashboard,
  renderDashboardSkeleton,
  formatTime12h,
  formatDateDisplay,
  getTodayKolkata
} from './ui/dashboard.js';
import { openAddForm } from './ui/forms.js';
import { renderCategoryScreen } from './ui/lists.js';
import { renderRemindersScreen, startReminderWatcher } from './ui/reminders.js';
import { renderCalendarScreen } from './ui/calendar.js';
import { renderReportsScreen } from './ui/reports.js';
import { renderSettingsScreen } from './ui/settings.js';

const CATEGORIES = [
  'Task',
  'Fitness',
  'Daily Routine',
  'Health Record',
  'Finance Planning',
  'Dreams',
  'Habits',
  'My Note Book'
];

const state = {
  route: 'home',
  activeCategory: null,
  pinBuffer: '',
  isFirstRun: false,
  dashboardData: null,
  idleTimer: null
};

/* ============================================================================
   TOAST, MODAL & NETWORK STATUS
   ========================================================================== */

let toastTimeout = null;
export function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('error', Boolean(isError));
  el.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.add('hidden'), 3200);
}

export function openModal(title, htmlContent) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = htmlContent;
  document.getElementById('modalOverlay').classList.remove('hidden');
}

export function closeModal() {
  document.getElementById('modalOverlay').classList.add('hidden');
  document.getElementById('modalBody').innerHTML = '';
}

function updateNetworkBanner() {
  const banner = document.getElementById('networkBanner');
  if (!banner) return;
  const queuedCount = Api.getQueue().length;

  if (!navigator.onLine) {
    banner.classList.remove('hidden', 'syncing');
    banner.textContent = queuedCount > 0
      ? `Offline mode (read-only cache). ${queuedCount} change(s) queued to sync.`
      : 'Offline mode — showing cached data.';
  } else if (queuedCount > 0) {
    banner.classList.remove('hidden');
    banner.classList.add('syncing');
    banner.textContent = `Back online — syncing ${queuedCount} pending change(s)...`;
    Api.flushQueue().then((synced) => {
      updateNetworkBanner();
      if (synced > 0) {
        showToast(`Synced ${synced} offline change(s).`);
        if (state.route === 'home') loadHome();
      }
    });
  } else {
    banner.classList.add('hidden');
    banner.classList.remove('syncing');
  }
}

/* ============================================================================
   THEME & AUTO-LOCK IDLE TIMER
   ========================================================================== */

function applyTheme(theme) {
  const clean = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', clean);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', clean === 'light' ? '#163A7A' : '#0B1730');
}

function resetIdleTimer() {
  clearTimeout(state.idleTimer);
  if (!Api.getToken()) return;
  const lockMins = Math.max(1, Number(Api.getUserMeta().lockMinutes || 10));
  state.idleTimer = setTimeout(() => {
    lockApp('Locked automatically after inactivity.');
  }, lockMins * 60 * 1000);
}

function lockApp(reason = '') {
  clearTimeout(state.idleTimer);
  Api.setToken('');
  state.pinBuffer = '';
  renderPinDots();
  document.getElementById('appShell').classList.add('hidden');
  document.getElementById('lockScreen').classList.remove('hidden');
  if (reason) {
    document.getElementById('pinError').textContent = reason;
  }
}

/* ============================================================================
   PIN PAD & FIRST-LAUNCH URL SETUP
   ========================================================================== */

function renderPinDots() {
  const dots = document.querySelectorAll('#pinDots .pin-dot');
  dots.forEach((dot, idx) => {
    dot.classList.toggle('filled', idx < state.pinBuffer.length);
  });
}

async function checkBridgeAndInitLock() {
  const url = Api.getScriptUrl();
  const urlBox = document.getElementById('urlSetupBox');
  const pinBox = document.getElementById('pinBox');
  const promptEl = document.getElementById('pinPromptText');

  if (!url) {
    urlBox.classList.remove('hidden');
    pinBox.classList.add('hidden');
    return;
  }

  urlBox.classList.add('hidden');
  pinBox.classList.remove('hidden');

  if (navigator.onLine) {
    promptEl.textContent = 'Checking connection...';
    const res = await Api.ping();
    if (res.ok && res.data) {
      state.isFirstRun = !res.data.hasPin;
      applyTheme(res.data.theme || 'dark');
      promptEl.textContent = state.isFirstRun
        ? 'First run: Create a 4-digit PIN'
        : 'Enter your 4-digit PIN';
      return;
    }
  }
  promptEl.textContent = 'Enter your 4-digit PIN';
}

async function submitPin() {
  const errorEl = document.getElementById('pinError');
  const promptEl = document.getElementById('pinPromptText');
  errorEl.textContent = '';
  promptEl.textContent = 'Verifying PIN...';

  const res = await Api.login(state.pinBuffer);
  state.pinBuffer = '';
  renderPinDots();

  if (!res.ok) {
    errorEl.textContent = res.error || 'Invalid PIN.';
    promptEl.textContent = state.isFirstRun
      ? 'First run: Create a 4-digit PIN'
      : 'Enter your 4-digit PIN';
    return;
  }

  Api.setToken(res.data.token);
  Api.setUserMeta({
    userName: res.data.userName || 'Friend',
    theme: res.data.theme || 'dark',
    lockMinutes: Number(res.data.lockMinutes || 10)
  });
  applyTheme(res.data.theme || 'dark');

  document.getElementById('lockScreen').classList.add('hidden');
  document.getElementById('appShell').classList.remove('hidden');
  resetIdleTimer();
  startReminderWatcher(() => state.dashboardData);

  if (res.data.firstSetup) {
    showToast('PIN created! Welcome to Udaan.');
  }

  navigate('home');
}

function bindLockScreenEvents() {
  const urlForm = document.getElementById('urlSetupBox');
  const urlInput = document.getElementById('scriptUrlInput');
  const changeUrlLink = document.getElementById('changeUrlLink');

  urlForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = urlInput.value.trim();
    if (!val || !val.startsWith('https://')) {
      showToast('Please paste a valid https:// Apps Script URL.', true);
      return;
    }
    Api.setScriptUrl(val);
    await checkBridgeAndInitLock();
  });

  changeUrlLink.addEventListener('click', () => {
    urlInput.value = Api.getScriptUrl();
    document.getElementById('pinBox').classList.add('hidden');
    urlForm.classList.remove('hidden');
  });

  document.getElementById('pinKeypad').addEventListener('click', (e) => {
    const btn = e.target.closest('.key-btn');
    if (!btn) return;
    const key = btn.getAttribute('data-key');
    document.getElementById('pinError').textContent = '';

    if (key === 'clear') {
      state.pinBuffer = '';
    } else if (key === 'back') {
      state.pinBuffer = state.pinBuffer.slice(0, -1);
    } else if (/^\d$/.test(key) && state.pinBuffer.length < 4) {
      state.pinBuffer += key;
    }

    renderPinDots();
    if (state.pinBuffer.length === 4) {
      submitPin();
    }
  });
}

/* ============================================================================
   TASK DETAIL MODAL (From Dashboard Row Tap)
   ========================================================================== */

function openTaskDetailModal(task) {
  const isPast = task.Date < getTodayKolkata();
  openModal(
    'Task Details',
    `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div><strong>Title:</strong> ${task.Title}</div>
        <div><strong>Date &amp; Time:</strong> ${formatDateDisplay(task.Date)} at ${formatTime12h(task.Time)}</div>
        <div><strong>Task Type:</strong> ${task.TaskType}</div>
        <div><strong>Status:</strong> ${task.Done ? 'Completed' : 'Pending'}</div>
        <div><strong>Note:</strong> ${task.Note || 'No note added.'}</div>
        ${isPast ? `
          <p class="field-hint">This task is from a past date and is locked.</p>
        ` : `
          <div style="display:flex;gap:8px;margin-top:8px;">
            <button type="button" id="modalToggleTaskBtn" class="btn btn-primary" style="flex:1;">
              ${task.Done ? 'Mark Pending' : 'Mark Done'}
            </button>
            <button type="button" id="modalDeleteTaskBtn" class="btn btn-danger">Delete</button>
          </div>
        `}
      </div>
    `
  );

  const toggleBtn = document.getElementById('modalToggleTaskBtn');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', async () => {
      closeModal();
      const res = await Api.updateRecord('Task', task.ID, { Done: !task.Done });
      if (res.ok) {
        showToast('Task updated.');
        loadHome();
      } else {
        showToast(res.error || 'Failed to update task.', true);
      }
    });
  }

  const delBtn = document.getElementById('modalDeleteTaskBtn');
  if (delBtn) {
    delBtn.addEventListener('click', async () => {
      closeModal();
      const res = await Api.deleteRecord('Task', task.ID);
      if (res.ok) {
        showToast('Task deleted.');
        loadHome();
      } else {
        showToast(res.error || 'Failed to delete task.', true);
      }
    });
  }
}

/* ============================================================================
   NAVIGATION & ALL SCREENS
   ========================================================================== */

async function refreshDashboardCache() {
  const res = await Api.getDashboard(getTodayKolkata());
  if (res.ok) {
    state.dashboardData = res.data;
  }
}

async function loadHome() {
  state.activeCategory = null;
  const main = document.getElementById('mainContent');
  if (!state.dashboardData) {
    renderDashboardSkeleton(main);
  }
  const res = await Api.getDashboard(getTodayKolkata());
  if (!res.ok) {
    main.innerHTML = `<div class="card empty-state">${res.error || 'Unable to load dashboard.'}</div>`;
    return;
  }
  state.dashboardData = res.data;
  if (res.data.config && res.data.config.Theme) {
    applyTheme(res.data.config.Theme);
  }
  renderDashboard(main, res.data, {
    navigate,
    openCategory,
    showToast,
    onOpenTaskDetail: openTaskDetailModal
  });
}

function openCategory(targetName) {
  const main = document.getElementById('mainContent');

  if (targetName === 'Calendar View') {
    state.route = 'calendar';
    state.activeCategory = null;
    renderCalendarScreen(main, state.dashboardData, {
      navigate,
      openCategory,
      showToast,
      refreshDashboardCache
    });
    return;
  }

  if (targetName === 'History & Reports') {
    state.route = 'reports';
    state.activeCategory = null;
    renderReportsScreen(main, {
      navigate,
      showToast
    });
    return;
  }

  if (targetName === 'Settings') {
    state.route = 'settings';
    state.activeCategory = null;
    renderSettingsScreen(main, state.dashboardData, {
      navigate,
      openCategory,
      showToast,
      applyTheme,
      lockApp,
      refreshDashboardCache
    });
    return;
  }

  if (CATEGORIES.includes(targetName)) {
    state.route = 'category';
    state.activeCategory = targetName;
    renderCategoryScreen(main, targetName, {
      navigate,
      openModal,
      closeModal,
      showToast,
      getLists: () => (state.dashboardData && state.dashboardData.lists) || {},
      refreshDashboardCache
    });
  }
}

export function navigate(route) {
  state.route = route;
  state.activeCategory = null;
  document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-route') === route);
  });

  const main = document.getElementById('mainContent');
  if (route === 'home') {
    loadHome();
    return;
  }

  if (route === 'planner') {
    main.innerHTML = `
      <div class="card">
        <h2 class="section-title" style="margin-bottom:12px;">Planner Hub</h2>
        <div class="quick-grid" style="grid-template-columns:repeat(2,1fr);">
          ${['Task', 'Fitness', 'Daily Routine', 'Habits', 'Dreams', 'Calendar View']
            .map((label) => `<button type="button" class="quick-tile" data-plan="${label}"><span>${label}</span></button>`)
            .join('')}
        </div>
      </div>
    `;
    main.querySelectorAll('[data-plan]').forEach((b) => {
      b.addEventListener('click', () => openCategory(b.getAttribute('data-plan')));
    });
    return;
  }

  if (route === 'reminders') {
    renderRemindersScreen(main, state.dashboardData, { showToast });
    return;
  }

  if (route === 'more') {
    main.innerHTML = `
      <div class="card">
        <h2 class="section-title" style="margin-bottom:12px;">All Categories &amp; Tools</h2>
        <div class="quick-grid" style="grid-template-columns:repeat(2,1fr);">
          ${[...CATEGORIES, 'History & Reports', 'Settings']
            .map((item) => `<button type="button" class="quick-tile" data-more="${item}"><span>${item}</span></button>`)
            .join('')}
        </div>
      </div>
    `;
    main.querySelectorAll('[data-more]').forEach((b) => {
      b.addEventListener('click', () => openCategory(b.getAttribute('data-more')));
    });
  }
}

/* ============================================================================
   BOOT & PWA SERVICE WORKER
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  applyTheme(Api.getUserMeta().theme || 'dark');

  Api.onAuthExpired = (msg) => lockApp(msg || 'Session expired. Enter PIN.');
  Api.onNetworkChange = updateNetworkBanner;

  window.addEventListener('online', updateNetworkBanner);
  window.addEventListener('offline', updateNetworkBanner);
  updateNetworkBanner();

  ['click', 'keydown', 'touchstart'].forEach((evt) => {
    document.addEventListener(evt, resetIdleTimer, { passive: true });
  });

  bindLockScreenEvents();

  document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-route')));
  });

  document.getElementById('headerBrandHome').addEventListener('click', () => navigate('home'));
  document.getElementById('headerMenuBtn').addEventListener('click', () => navigate('more'));
  document.getElementById('headerProfileBtn').addEventListener('click', () => openCategory('Settings'));
  document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
  document.getElementById('modalOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'modalOverlay') closeModal();
  });

  document.getElementById('fabAddBtn').addEventListener('click', () => {
    openModal(
      'Quick Add — Choose Category',
      `
        <div class="quick-grid" style="grid-template-columns:repeat(2,1fr);">
          ${CATEGORIES.map((cat) => `
            <button type="button" class="quick-tile" data-add-cat="${cat}">
              <span>${cat}</span>
            </button>
          `).join('')}
        </div>
      `
    );
    document.querySelectorAll('[data-add-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-add-cat');
        const lists = (state.dashboardData && state.dashboardData.lists) || {};
        openAddForm(cat, lists, {
          openModal,
          closeModal,
          showToast,
          onSaved: () => {
            if (state.route === 'home') {
              loadHome();
            } else if (state.route === 'category' && state.activeCategory) {
              openCategory(state.activeCategory);
            }
          }
        });
      });
    });
  });

  if (Api.getToken() && Api.getScriptUrl()) {
    document.getElementById('lockScreen').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');
    resetIdleTimer();
    startReminderWatcher(() => state.dashboardData);
    navigate('home');
  } else {
    checkBridgeAndInitLock();
  }
});
