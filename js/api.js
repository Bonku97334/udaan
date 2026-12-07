/**
 * Udaan API Layer — Complete Bridge, Cache & Offline Mutation Queue
 */

const STORAGE_KEYS = {
  SCRIPT_URL: 'udaan_script_url',
  TOKEN: 'udaan_session_token',
  DASHBOARD_CACHE: 'udaan_dashboard_cache',
  OFFLINE_QUEUE: 'udaan_offline_queue',
  USER_META: 'udaan_user_meta'
};

export const Api = {
  onAuthExpired: null,
  onNetworkChange: null,

  getScriptUrl() {
    return (localStorage.getItem(STORAGE_KEYS.SCRIPT_URL) || '').trim();
  },

  setScriptUrl(url) {
    localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, String(url || '').trim());
  },

  getToken() {
    return (sessionStorage.getItem(STORAGE_KEYS.TOKEN) || '').trim();
  },

  setToken(token) {
    if (token) {
      sessionStorage.setItem(STORAGE_KEYS.TOKEN, token);
    } else {
      sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
    }
  },

  getUserMeta() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_META) || '{}');
    } catch {
      return {};
    }
  },

  setUserMeta(meta) {
    const merged = { ...this.getUserMeta(), ...meta };
    localStorage.setItem(STORAGE_KEYS.USER_META, JSON.stringify(merged));
  },

  getQueue() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.OFFLINE_QUEUE) || '[]');
    } catch {
      return [];
    }
  },

  setQueue(list) {
    localStorage.setItem(STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(list));
    if (typeof this.onNetworkChange === 'function') {
      this.onNetworkChange();
    }
  },

  enqueueMutation(payload) {
    const queue = this.getQueue();
    queue.push({
      id: 'q_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      queuedAt: new Date().toISOString(),
      payload
    });
    this.setQueue(queue);
  },

  getCachedDashboard() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.DASHBOARD_CACHE) || 'null');
    } catch {
      return null;
    }
  },

  setCachedDashboard(data) {
    localStorage.setItem(STORAGE_KEYS.DASHBOARD_CACHE, JSON.stringify(data));
  },

  async request(action, body = {}, options = {}) {
    const url = this.getScriptUrl();
    if (!url) {
      return { ok: false, error: 'Google Apps Script URL is not configured.' };
    }

    const payload = {
      action,
      token: this.getToken(),
      ...body
    };

    if (!navigator.onLine) {
      if (options.queueIfOffline) {
        this.enqueueMutation(payload);
        return { ok: true, queued: true, data: body };
      }
      return { ok: false, error: 'You are offline.', offline: true };
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!result.ok && result.code === 'AUTH_REQUIRED') {
        this.setToken('');
        if (typeof this.onAuthExpired === 'function') {
          this.onAuthExpired(result.error);
        }
      }

      return result;
    } catch {
      if (options.queueIfOffline) {
        this.enqueueMutation(payload);
        return { ok: true, queued: true, data: body };
      }
      return {
        ok: false,
        error: 'Network unreachable. Showing cached data.',
        offline: true
      };
    }
  },

  async flushQueue() {
    if (!navigator.onLine) return 0;
    const queue = this.getQueue();
    if (queue.length === 0) return 0;

    const remaining = [];
    let synced = 0;

    for (const entry of queue) {
      const freshPayload = { ...entry.payload, token: this.getToken() };
      try {
        const res = await fetch(this.getScriptUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(freshPayload)
        });
        const json = await res.json();
        if (json.ok) {
          synced++;
        } else if (json.code === 'AUTH_REQUIRED') {
          remaining.push(entry);
          this.setToken('');
          if (typeof this.onAuthExpired === 'function') {
            this.onAuthExpired(json.error);
          }
          break;
        }
      } catch {
        remaining.push(entry);
      }
    }

    this.setQueue(remaining);
    return synced;
  },

  ping() {
    return this.request('ping');
  },

  login(pin) {
    return this.request('login', { pin });
  },

  logout() {
    const res = this.request('logout');
    this.setToken('');
    return res;
  },

  changePin(currentPin, newPin) {
    return this.request('changePin', { currentPin, newPin });
  },

  updateConfig(updates) {
    return this.request('updateConfig', { updates });
  },

  saveList(listName, values) {
    return this.request('saveList', { listName, values });
  },

  async getDashboard(dateStr) {
    const res = await this.request('getDashboard', { date: dateStr });
    if (res.ok && res.data) {
      this.setCachedDashboard(res.data);
      if (res.data.config) {
        this.setUserMeta({
          userName: res.data.config.UserName || 'Friend',
          theme: res.data.config.Theme || 'dark',
          lockMinutes: Number(res.data.config.LockMinutes || 10)
        });
      }
      return { ok: true, data: res.data, fromCache: false };
    }

    const cached = this.getCachedDashboard();
    if (cached) {
      return { ok: true, data: cached, fromCache: true, error: res.error };
    }
    return res;
  },

  toggleDaily(date, kind, itemId, done) {
    return this.request('toggleDaily', { date, kind, itemId, done }, { queueIfOffline: true });
  },

  listRecords(category, filters = {}) {
    return this.request('list', { category, ...filters });
  },

  createRecords(category, items) {
    return this.request('create', { category, items }, { queueIfOffline: true });
  },

  updateRecord(category, id, updates) {
    return this.request('update', { category, id, updates }, { queueIfOffline: true });
  },

  deleteRecord(category, id) {
    return this.request('delete', { category, id }, { queueIfOffline: true });
  },

  reorderRecords(category, orderedIds) {
    return this.request('reorder', { category, orderedIds }, { queueIfOffline: true });
  },

  getReport(category, from, to) {
    return this.request('getReport', { category, from, to });
  },

  syncCalendar() {
    return this.request('syncCalendar');
  }
};
