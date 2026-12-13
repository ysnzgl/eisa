import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn() } }));

let http;
let login;
let seen;

function response(config, data = {}, status = 200) {
  return { config, data, status, statusText: '', headers: {} };
}

function reject(config, status, data = {}) {
  return Promise.reject({ config, response: response(config, data, status) });
}

beforeEach(async () => {
  vi.resetModules();
  ({ http, login } = await import('../api'));
  seen = [];
});

function adapter(handler) {
  http.defaults.adapter = async (config) => {
    seen.push(config);
    return handler(config);
  };
}

describe('Cookie JWT CSRF transport', () => {
  it('shares one bootstrap across parallel writes and keeps reads unchanged', async () => {
    adapter((config) => response(config, config.url === '/api/auth/csrf/' ? { csrfToken: 'masked-one' } : {}));
    await http.get('/api/users/me/');
    expect(seen).toHaveLength(1);
    await Promise.all([http.post('/api/a/', {}), http.patch('/api/b/', {})]);
    expect(seen.filter((r) => r.url === '/api/auth/csrf/')).toHaveLength(1);
    for (const request of seen.filter((r) => ['post', 'patch'].includes(r.method))) {
      expect(request.headers.get('X-CSRFToken')).toBe('masked-one');
      expect(request.withCredentials).toBe(true);
    }
  });

  it('uses the rotated login token for later writes', async () => {
    adapter((config) => {
      if (config.url === '/api/auth/csrf/') return response(config, { csrfToken: 'before-login' });
      if (config.url === '/api/auth/token/') return response(config, { id: 4, rol: 'pharmacist', eczane: 2, csrfToken: 'after-login' });
      return response(config);
    });
    expect(await login('user', 'password')).toEqual({ role: 'pharmacist', pharmacyId: 2, userId: 4 });
    await http.patch('/api/users/me/', { email: 'new@example.test' });
    expect(seen.find((r) => r.url === '/api/auth/token/').headers.get('X-CSRFToken')).toBe('before-login');
    expect(seen.at(-1).headers.get('X-CSRFToken')).toBe('after-login');
  });

  it('recovers once from another tab rotating the CSRF secret', async () => {
    let bootstrapCount = 0;
    let writes = 0;
    adapter((config) => {
      if (config.url === '/api/auth/csrf/') return response(config, { csrfToken: `token-${++bootstrapCount}` });
      if (++writes === 1) return reject(config, 403, { code: 'csrf_failed' });
      return response(config, { saved: true });
    });
    const result = await http.post('/api/save/', { value: 1 });
    expect(result.data.saved).toBe(true);
    expect(bootstrapCount).toBe(2);
    expect(writes).toBe(2);
    expect(seen.at(-1).headers.get('X-CSRFToken')).toBe('token-2');
  });

  it('does not retry a business permission denial or loop on repeated CSRF rejection', async () => {
    adapter((config) => config.url === '/api/auth/csrf/'
      ? response(config, { csrfToken: 'token' }) : reject(config, 403, { code: 'not_allowed' }));
    await expect(http.post('/api/admin/', {})).rejects.toMatchObject({ response: { status: 403 } });
    expect(seen.filter((r) => r.url === '/api/admin/')).toHaveLength(1);

    seen = [];
    adapter((config) => config.url === '/api/auth/csrf/'
      ? response(config, { csrfToken: 'new-token' }) : reject(config, 403, { code: 'csrf_failed' }));
    await expect(http.post('/api/save/', {})).rejects.toMatchObject({ response: { status: 403 } });
    expect(seen.filter((r) => r.url === '/api/save/')).toHaveLength(2);
  });

  it('refreshes an expired access cookie with CSRF and retries the original read', async () => {
    let reads = 0;
    adapter((config) => {
      if (config.url === '/api/auth/csrf/') return response(config, { csrfToken: 'refresh-csrf' });
      if (config.url === '/api/auth/token/refresh/') return response(config, null, 204);
      if (++reads === 1) return reject(config, 401);
      return response(config, { id: 4 });
    });
    expect((await http.get('/api/users/me/')).data.id).toBe(4);
    expect(seen.find((r) => r.url === '/api/auth/token/refresh/').headers.get('X-CSRFToken')).toBe('refresh-csrf');
    expect(reads).toBe(2);
  });

  it('protects multipart uploads without replacing FormData', async () => {
    adapter((config) => response(config, config.url === '/api/auth/csrf/' ? { csrfToken: 'upload-token' } : {}));
    const form = new FormData();
    form.append('name', 'attachment');
    await http.post('/api/upload/', form);
    expect(seen.at(-1).data).toBe(form);
    expect(seen.at(-1).headers.get('X-CSRFToken')).toBe('upload-token');
  });

  it.each([401, 503])('only clears the session on definitive refresh rejection (%s)', async (refreshStatus) => {
    const expired = vi.fn();
    window.addEventListener('eisa-session-expired', expired);
    try {
      adapter((config) => {
        if (config.url === '/api/auth/csrf/') return response(config, { csrfToken: 'token' });
        if (config.url === '/api/auth/token/refresh/') return reject(config, refreshStatus);
        return reject(config, 401);
      });
      await expect(http.get('/api/users/me/')).rejects.toMatchObject({ response: { status: 401 } });
      expect(expired).toHaveBeenCalledTimes(refreshStatus === 401 ? 1 : 0);
    } finally {
      window.removeEventListener('eisa-session-expired', expired);
    }
  });

  it('does not send the mutation when CSRF bootstrap fails', async () => {
    adapter((config) => response(config, {}));
    await expect(http.post('/api/save/', {})).rejects.toThrow('Güvenlik doğrulaması alınamadı.');
    expect(seen.map((r) => r.url)).toEqual(['/api/auth/csrf/']);
  });
});
