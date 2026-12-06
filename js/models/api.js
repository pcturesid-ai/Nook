import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';

const STORE = 'nook-session';
let session = null;
try { session = JSON.parse(localStorage.getItem(STORE)); } catch {}
let refreshing = null;

function save(s) {
  session = s && { access_token: s.access_token, refresh_token: s.refresh_token,
    expires_at: Date.now() + s.expires_in * 1000, user_id: s.user.id };
  try { session ? localStorage.setItem(STORE, JSON.stringify(session)) : localStorage.removeItem(STORE); } catch {}
}

async function request(path, { method = 'GET', body, token, headers = {} } = {}) {
  let res;
  try {
    res = await fetch(SUPABASE_URL + path, {
      method,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json',
        ...(token && { Authorization: 'Bearer ' + token }), ...headers },
      body: body && JSON.stringify(body),
    });
  } catch { throw new Error('Tidak ada koneksi internet'); }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = new Error(data?.message || data?.msg || data?.error_description || 'Gagal (' + res.status + ')');
    err.status = res.status;
    throw err;
  }
  return data;
}

async function token() {
  if (!session) throw new Error('Silakan masuk lagi');
  if (Date.now() > session.expires_at - 60000) {
    refreshing ||= request('/auth/v1/token?grant_type=refresh_token',
      { method: 'POST', body: { refresh_token: session.refresh_token } })
      .then(save)
      .catch(e => { if (e.status >= 400 && e.status < 500) save(null); throw e; })
      .finally(() => { refreshing = null; });
    await refreshing;
  }
  return session.access_token;
}

const rest = async (path, opts) => request('/rest/v1/' + path, { ...opts, token: await token() });

export const api = {
  loggedIn: () => !!session,
  async login(email, password) {
    save(await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }));
  },
  // true bila langsung masuk; false bila perlu konfirmasi email dulu.
  async signup(email, password) {
    const data = await request('/auth/v1/signup', { method: 'POST', body: { email, password } });
    if (!data?.access_token) return false;
    save(data);
    return true;
  },
  logout() { save(null); },
  role: async () => (await rest('app_users?select=role'))[0]?.role || null,
  // Supabase membatasi 1000 baris per permintaan, jadi diambil bertahap.
  async list(table, query = '', cols = '*') {
    const all = [];
    for (;;) {
      const rows = await rest(`${table}?select=${cols}&${query}&limit=1000&offset=${all.length}`);
      all.push(...rows);
      if (rows.length < 1000) return all;
    }
  },
  insert: (table, row) => rest(table, { method: 'POST', body: row }),
  update: (table, id, patch) => rest(`${table}?id=eq.${id}`, { method: 'PATCH', body: patch }),
  rpc: (fn, args) => rest('rpc/' + fn, { method: 'POST', body: args }),
};
