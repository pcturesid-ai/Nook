import { api } from '../models/api.js';
import { toast } from '../views/ui.js';

// Diisi oleh main.js, supaya controller tidak saling mengimpor melingkar.
export const router = { go: async () => {}, login: () => {}, current: () => '', seq: 0 };

// Menjalankan aksi sambil mengunci tombol, supaya tidak tersimpan dua kali.
export async function run(btn, fn) {
  if (btn) btn.disabled = true;
  try { await fn(); }
  catch (e) { toast(e.message); if (!api.loggedIn()) router.login(); }
  finally { if (btn) btn.disabled = false; }
}
