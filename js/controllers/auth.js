import { api } from '../models/api.js';
import { me } from '../models/role.js';
import { loadMaster } from '../models/master.js';
import { renderLogin } from '../views/login.js';
import { toast } from '../views/ui.js';
import { router, run } from './base.js';

export const login = () => renderLogin((email, password, btn) => run(btn, async () => {
  await api.login(email, password);
  await start();
}));

export async function start() {
  if (!api.loggedIn()) return login();
  me.role = await api.role();
  if (!me.role) {
    api.logout();
    login();
    return toast('Akun ini belum diberi akses kasir');
  }
  await loadMaster();
  await router.go('kasir');
}
