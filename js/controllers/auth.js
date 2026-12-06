import { api } from '../models/api.js';
import { me } from '../models/role.js';
import { loadMaster } from '../models/master.js';
import { renderLogin } from '../views/login.js';
import { renderOnboarding } from '../views/onboarding.js';
import { router, run } from './base.js';

let mode = 'masuk';

export const login = (message = '') => renderLogin(mode, {
  mode: next => { mode = next; login(); },
  submit: (email, password, btn) => run(btn, async () => {
    if (mode === 'daftar') {
      if (!(await api.signup(email, password))) {
        mode = 'masuk';
        return login('Akun dibuat. Cek email untuk konfirmasi, lalu masuk.');
      }
    } else {
      await api.login(email, password);
    }
    await start();
  }),
}, message);

// Akun baru belum punya toko: buat toko sendiri atau gabung dengan kode dari pemilik.
const onboarding = () => renderOnboarding({
  create: (name, btn) => run(btn, async () => { await api.rpc('create_shop', { p_name: name }); await start(); }),
  join: (code, btn) => run(btn, async () => { await api.rpc('join_shop', { p_code: code }); await start(); }),
  logout: () => { api.logout(); login(); },
});

export async function start() {
  if (!api.loggedIn()) return login();
  me.role = await api.role();
  if (!me.role) return onboarding();
  await loadMaster();
  await router.go('kasir');
}
