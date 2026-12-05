import { view, nav, sheet, header, dock, onSubmit } from './ui.js';

export function renderLogin(onLogin) {
  nav.hidden = true;
  sheet.close();
  dock('');
  header('Nook');
  view.innerHTML = `
    <form id="login" class="panel stack">
      <h2>Masuk kasir</h2>
      <label>Email<input name="email" type="email" autocomplete="username" required></label>
      <label>Kata sandi<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="primary">Masuk</button>
    </form>`;
  onSubmit('#login', (f, btn) => onLogin(f.email.value, f.password.value, btn));
}
