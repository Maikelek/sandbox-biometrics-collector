import api, { isCredentialCheck, setUnauthorizedHandler } from './api';

describe('isCredentialCheck', () => {
  it('treats login and password reset as credential checks', () => {
    expect(isCredentialCheck({ url: '/auth', method: 'post' })).toBe(true);
    expect(isCredentialCheck({ url: '/reset-password/reset', method: 'post' })).toBe(true);
  });

  it('treats other auth calls as session calls', () => {
    expect(isCredentialCheck({ url: '/auth', method: 'get' })).toBe(false);
    expect(isCredentialCheck({ url: '/auth/consent', method: 'put' })).toBe(false);
    expect(isCredentialCheck({ url: '/problem', method: 'get' })).toBe(false);
  });
});

describe('401 interceptor', () => {
  const respondWith = (status) => {
    api.defaults.adapter = (config) =>
      Promise.reject(Object.assign(new Error(`HTTP ${status}`), { config, response: { status, data: {} } }));
  };

  afterEach(() => setUnauthorizedHandler(null));

  it('reports an expired session', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    respondWith(401);
    await expect(api.get('/problem')).rejects.toThrow();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not log out on a failed login', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    respondWith(401);
    await expect(api.post('/auth', {})).rejects.toThrow();
    expect(handler).not.toHaveBeenCalled();
  });

  it('ignores other errors', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    respondWith(500);
    await expect(api.get('/problem')).rejects.toThrow();
    expect(handler).not.toHaveBeenCalled();
  });
});
