/* ════════════════════════════════════════════════════════════════
   DinosWiki — API Client
   ════════════════════════════════════════════════════════════════ */
'use strict';

const API = (() => {
  const BASE = '/api';

  async function request(method, path, body = null, token = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const opts = { method, headers };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(`${BASE}${path}`, opts);
    const data = await res.json().catch(() => ({}));

    if (!res.ok) throw Object.assign(new Error(data.error || 'Error de red'), { data, status: res.status });
    return data;
  }

  // ── Auth ──────────────────────────────────────────────────────
  const auth = {
    register: (u) => request('POST', '/auth/register', u),
    login:    (u) => request('POST', '/auth/login', u),
    me:       (t) => request('GET',  '/auth/me', null, t),
    resendVerification: (e) => request('POST', '/auth/resend-verification', { email: e }),
    forgotPassword: (e) => request('POST', '/auth/forgot-password', { email: e }),
    resetPassword: (token, password) => request('POST', '/auth/reset-password', { token, password })
  };

  // ── Dinosaurs ─────────────────────────────────────────────────
  const dinosaurs = {
    list:   (params = {}) => {
      const qs = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([,v]) => v)));
      return request('GET', `/dinosaurs${qs.toString() ? '?' + qs : ''}`);
    },
    get: (id, token) => request('GET', `/dinosaurs/${id}`, null, token)
  };

  // ── History ───────────────────────────────────────────────────
  const history = {
    list:   (t, params = {}) => {
      const qs = new URLSearchParams(params);
      return request('GET', `/history${qs.toString() ? '?' + qs : ''}`, null, t);
    },
    stats:  (t)   => request('GET',    '/history/stats', null, t),
    clear:  (t)   => request('DELETE', '/history', null, t),
    remove: (t, id) => request('DELETE', `/history/${id}`, null, t)
  };

  return { auth, dinosaurs, history };
})();
