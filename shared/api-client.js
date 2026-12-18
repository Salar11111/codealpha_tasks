/**
 * One fetch helper for the three clients. Each app calls createApiClient()
 * once from its own src/api/client.js so session banners stay per-app.
 */
export function createApiClient({
  signInBackground = '#16181d',
  fallbackMessage = 'Request failed',
  sessionKey = 'codealpha.session.v1',
  queueKey = 'codealpha.offlineQueue.v1',
  replayLockKey = 'codealpha.replayLock.v1',
} = {}) {
  const API_BASE = (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '');
  const OFFLINE_MESSAGE = 'Cannot reach the server. Check your connection and try again.';
  const SERVER_MESSAGE = 'The server is not responding correctly. Please try again shortly.';
  const MUTATIONS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
  const MAX_QUEUED = 50;

  let statusBanner;
  let signInBanner;
  let retryTimer;
  let replaying = false;
  let serverReachable = true;
  let statusReason = 'network';

  function storage() {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
      return null;
    }
  }

  function hasSession() {
    const store = storage();
    try {
      return !!store && store.getItem(sessionKey) === '1';
    } catch {
      return false;
    }
  }

  function setSession() {
    const store = storage();
    try {
      store?.setItem(sessionKey, '1');
    } catch {
      /* storage may be disabled */
    }
  }

  function clearSession() {
    const store = storage();
    try {
      store?.removeItem(sessionKey);
    } catch {
      /* storage may be disabled */
    }
  }

  function readQueue() {
    const store = storage();
    try {
      const parsed = store ? JSON.parse(store.getItem(queueKey) || '[]') : [];
      return Array.isArray(parsed) ? parsed.filter((item) => item && item.id && typeof item.path === 'string') : [];
    } catch {
      return [];
    }
  }

  function writeQueue(queue) {
    const store = storage();
    try {
      store?.setItem(queueKey, JSON.stringify(queue));
    } catch {
      /* storage may be disabled; the in-memory copy still drives this page */
    }
    renderBanner();
  }

  function ensureBanner() {
    if (typeof document === 'undefined' || !document.body) return null;
    statusBanner = statusBanner || document.querySelector('[data-codealpha-api-status]');
    if (statusBanner) return statusBanner;
    statusBanner = document.createElement('div');
    statusBanner.setAttribute('data-codealpha-api-status', '');
    statusBanner.setAttribute('role', 'status');
    statusBanner.style.cssText =
      'position:fixed;top:0;left:0;right:0;z-index:10000;padding:10px 16px;text-align:center;' +
      'background:#7c1d1d;color:#fff;font:500 14px/1.4 system-ui,sans-serif';
    document.body.appendChild(statusBanner);
    return statusBanner;
  }

  function renderBanner() {
    const count = readQueue().length;
    if (serverReachable && !count) {
      if (statusBanner) statusBanner.style.display = 'none';
      stopRetryLoop();
      return;
    }
    const banner = ensureBanner();
    if (!banner) return;
    const base = serverReachable ? '' : statusReason === 'server' ? SERVER_MESSAGE : OFFLINE_MESSAGE;
    const queued = count ? `${count} change${count === 1 ? '' : 's'} queued for retry (not saved yet).` : '';
    banner.textContent = [base, queued].filter(Boolean).join(' ');
    banner.style.display = 'block';
    startRetryLoop();
  }

  function setApiReachable(reachable, reason = 'network') {
    serverReachable = reachable;
    statusReason = reason;
    renderBanner();
    if (reachable) void replayQueue();
  }

  function showSignInPrompt() {
    if (typeof document === 'undefined' || !document.body) return;
    signInBanner = signInBanner || document.querySelector('[data-codealpha-signin-prompt]');
    if (signInBanner) return;
    signInBanner = document.createElement('div');
    signInBanner.setAttribute('data-codealpha-signin-prompt', '');
    signInBanner.setAttribute('role', 'alert');
    signInBanner.style.cssText =
      'position:fixed;bottom:0;left:0;right:0;z-index:10001;display:flex;gap:12px;align-items:center;' +
      'justify-content:center;padding:12px 16px;color:#fff;font:500 14px/1.4 inherit';
    signInBanner.style.background = signInBackground;
    document.body.style.paddingBottom = '52px';
    const text = document.createElement('span');
    text.textContent = 'Your session ended. Sign in again to continue.';
    const link = document.createElement('a');
    link.href = '/login';
    link.textContent = 'Sign in';
    link.style.cssText = 'color:#fff;font-weight:700;text-underline-offset:3px';
    signInBanner.append(text, link);
    document.body.appendChild(signInBanner);
  }

  function hideSignInPrompt() {
    if (signInBanner) {
      signInBanner.remove();
      signInBanner = null;
    }
    if (typeof document !== 'undefined' && document.body) document.body.style.paddingBottom = '';
  }

  function handleUnauthorized() {
    clearSession();
    writeQueue([]);
    showSignInPrompt();
  }

  function serializeBody(body) {
    if (body === undefined || body === null) return null;
    if (typeof body === 'string') return { kind: 'text', value: body };
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      const pairs = [];
      for (const [key, value] of body.entries()) {
        // Files cannot be persisted in localStorage; do not claim to queue them.
        if (typeof value !== 'string') return null;
        pairs.push([key, value]);
      }
      return { kind: 'form', value: pairs };
    }
    try {
      return { kind: 'text', value: JSON.stringify(body) };
    } catch {
      return null;
    }
  }

  function requestBody(entry) {
    if (!entry.body) return undefined;
    if (entry.body.kind === 'form' && typeof FormData !== 'undefined') {
      const form = new FormData();
      for (const [key, value] of entry.body.value || []) form.append(key, value);
      return form;
    }
    return entry.body.value;
  }

  function enqueue(path, options = {}) {
    const method = String(options.method || 'GET').toUpperCase();
    if (!MUTATIONS.has(method)) return;
    const body = serializeBody(options.body);
    if (options.body !== undefined && options.body !== null && !body) return;
    const entry = {
      id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      path,
      method,
      headers: { ...(options.headers || {}) },
      body,
      createdAt: Date.now(),
    };
    if (body?.kind === 'form') {
      delete entry.headers['Content-Type'];
      delete entry.headers['content-type'];
    }
    const queue = readQueue();
    if (queue.length >= MAX_QUEUED) queue.shift();
    queue.push(entry);
    writeQueue(queue);
  }

  function removeQueued(id) {
    writeQueue(readQueue().filter((item) => item.id !== id));
  }

  // A short-lived lock in localStorage keeps two tabs (or two HMR module
  // instances) from replaying the same queued write at once.
  function acquireReplayLock() {
    const store = storage();
    if (!store) return true;
    try {
      const heldAt = Number(store.getItem(replayLockKey) || 0);
      if (heldAt && Date.now() - heldAt < 30000) return false;
      store.setItem(replayLockKey, String(Date.now()));
      return true;
    } catch {
      return true;
    }
  }

  function releaseReplayLock() {
    const store = storage();
    try {
      store?.removeItem(replayLockKey);
    } catch {
      /* storage may be disabled */
    }
  }

  async function replayOne(entry) {
    let res;
    try {
      res = await fetch(`${API_BASE}/api${entry.path}`, {
        method: entry.method,
        headers: { ...entry.headers },
        body: requestBody(entry),
        credentials: 'include',
      });
    } catch {
      serverReachable = false;
      statusReason = 'network';
      renderBanner();
      return false;
    }
    if (res.status === 401) {
      removeQueued(entry.id);
      handleUnauthorized();
      return true;
    }
    if (res.status >= 400 && res.status < 500) {
      removeQueued(entry.id);
      return true;
    }
    if (!res.ok) {
      serverReachable = false;
      statusReason = 'server';
      renderBanner();
      return false;
    }
    removeQueued(entry.id);
    if (!readQueue().length) setApiReachable(true);
    return true;
  }

  async function replayQueue() {
    if (replaying || typeof window === 'undefined') return;
    if (!readQueue().length) return;
    if (!acquireReplayLock()) return;
    replaying = true;
    try {
      for (const entry of readQueue()) {
        if (!readQueue().some((item) => item.id === entry.id)) continue;
        // Sequential replay; stop on an unreachable server and retry on the next ping.
        if (!(await replayOne(entry))) break;
      }
    } finally {
      replaying = false;
      releaseReplayLock();
      renderBanner();
    }
  }

  async function pingHealth() {
    try {
      const res = await fetch(`${API_BASE}/api/health`, { cache: 'no-store', credentials: 'include' });
      if (!res.ok) return false;
      setApiReachable(true);
      return true;
    } catch {
      serverReachable = false;
      statusReason = 'network';
      renderBanner();
      return false;
    }
  }

  function startRetryLoop() {
    if (typeof window === 'undefined' || retryTimer) return;
    retryTimer = window.setInterval(() => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      void pingHealth();
    }, 5000);
  }

  function stopRetryLoop() {
    if (retryTimer !== undefined) {
      window.clearInterval(retryTimer);
      retryTimer = undefined;
    }
  }

  function onOnline() {
    void pingHealth();
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
    if (readQueue().length) void pingHealth();
  }

  function stop() {
    stopRetryLoop();
    if (typeof window !== 'undefined') window.removeEventListener('online', onOnline);
  }

  async function api(path, options = {}) {
    const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const headers = {
      ...(options.body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    };
    let res;
    try {
      res = await fetch(`${API_BASE}/api${path}`, {
        ...options,
        headers,
        credentials: 'include',
      });
    } catch (error) {
      enqueue(path, { ...options, headers });
      setApiReachable(false);
      const offlineError = new Error(OFFLINE_MESSAGE);
      offlineError.offline = true;
      offlineError.cause = error;
      throw offlineError;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status >= 500) {
        enqueue(path, { ...options, headers });
        serverReachable = false;
        statusReason = 'server';
        renderBanner();
      } else {
        setApiReachable(true);
      }
      if (res.status === 401 && path !== '/auth/login' && path !== '/auth/register') handleUnauthorized();
      const error = new Error(
        data.message || (res.status === 429 ? 'Too many attempts. Try again in a few minutes.' : fallbackMessage)
      );
      error.status = res.status;
      throw error;
    }
    setApiReachable(true);
    if (path === '/auth/login' || path === '/auth/register') {
      setSession();
      hideSignInPrompt();
    }
    return data;
  }

  function toQuery(params = {}) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === '') continue;
      search.set(key, String(value));
    }
    const query = search.toString();
    return query ? `?${query}` : '';
  }

  return { api, toQuery, hasSession, setSession, clearSession, stop };
}
