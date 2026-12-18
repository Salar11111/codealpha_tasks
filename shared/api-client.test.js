import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApiClient } from './api-client.js';

const memory = new Map();
const memoryStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => {
    memory.set(String(key), String(value));
  },
  removeItem: (key) => {
    memory.delete(key);
  },
  clear: () => {
    memory.clear();
  },
};

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe('api client', () => {
  let client;

  beforeEach(() => {
    memory.clear();
    vi.stubGlobal('localStorage', memoryStorage);
  });

  afterEach(() => {
    client?.stop();
    memory.clear();
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  function setup() {
    client = createApiClient({
      sessionKey: 'test.session',
      queueKey: 'test.queue',
      replayLockKey: 'test.lock',
      fallbackMessage: 'Request failed',
    });
    return client;
  }

  test('toQuery drops empty values', () => {
    const { toQuery } = setup();
    expect(toQuery({ q: 'linen', page: 2, color: '', size: undefined })).toBe('?q=linen&page=2');
  });

  test('session flag is stored only after a successful login', async () => {
    const { api, hasSession } = setup();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ user: { id: '1' } })));
    expect(hasSession()).toBe(false);
    await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'a@b.c', password: 'secret' }) });
    expect(hasSession()).toBe(true);
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        credentials: 'include',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      })
    );
  });

  test('file uploads do not force a JSON content type', async () => {
    const { api } = setup();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ post: { id: '1' } })));
    const body = new FormData();
    body.append('text', 'hello');
    await api('/posts', { method: 'POST', body });
    const headers = fetch.mock.calls[0][1].headers;
    expect(headers['Content-Type']).toBeUndefined();
  });

  test('a lost connection queues a write and skips a read', async () => {
    const { api } = setup();
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('offline');
    }));
    await expect(api('/posts/1/like', { method: 'POST', body: '{}' })).rejects.toMatchObject({ offline: true });
    expect(JSON.parse(localStorage.getItem('test.queue'))).toHaveLength(1);
    await expect(api('/posts/feed')).rejects.toMatchObject({ offline: true });
    expect(JSON.parse(localStorage.getItem('test.queue'))).toHaveLength(1);
    expect(document.querySelector('[data-codealpha-api-status]').textContent).toMatch(/queued for retry/);
  });

  test('401 clears the session except on the login request itself', async () => {
    const { api, hasSession, setSession } = setup();
    setSession();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ message: 'Unauthorized' }, 401)));
    await expect(api('/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(hasSession()).toBe(false);
    expect(document.querySelector('[data-codealpha-signin-prompt]')).not.toBeNull();

    setSession();
    await expect(api('/auth/login', { method: 'POST', body: '{}' })).rejects.toMatchObject({ status: 401 });
    expect(hasSession()).toBe(true);
  });
});
