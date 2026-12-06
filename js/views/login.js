import { view, nav, sheet, header, dock, onSubmit, segmented, on, esc } from './ui.js';

export function renderLogin(mode, h, message = '') {
  nav.hidden = true;
  sheet.close();
  dock('');
  header('Nook');
  const masuk = mode === 'masuk';
  view.innerHTML = `
    ${segmented('mode', { masuk: 'Masuk', daftar: 'Daftar' }, mode)}
    <form id="login" class="panel stack">
      <h2>${masuk ? 'Masuk' : 'Buat akun'}</h2>
      ${message ? `<p>${esc(message)}</p>` : ''}
      <label>Email<input name="email" type="email" autocomplete="username" required></label>
      <label>Kata sandi<input name="password" type="password" autocomplete="${masuk ? 'current-password' : 'new-password'}" minlength="${masuk ? 1 : 6}" required></label>
      ${masuk ? '' : '<small>Minimal 6 karakter. Setelah daftar, kamu bisa membuat toko baru atau bergabung ke toko dengan kode.</small>'}
      <button class="primary">${masuk ? 'Masuk' : 'Daftar'}</button>
    </form>`;
  on(view, 'mode', h.mode);
  onSubmit('#login', (f, btn) => h.submit(f.email.value, f.password.value, btn));
}
