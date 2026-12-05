import { api } from '../models/api.js';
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
  if (!(await api.isStaff())) {
    api.logout();
    login();
    return toast('Akun ini belum diberi akses kasir');
  }
  await loadMaster();
  await router.go('kasir');
}
