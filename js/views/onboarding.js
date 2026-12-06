import { $, view, nav, sheet, header, dock, onSubmit } from './ui.js';

export function renderOnboarding(h) {
  nav.hidden = true;
  sheet.close();
  dock('');
  header('Nook');
  view.innerHTML = `
    <form id="create" class="panel stack">
      <h2>Buat toko baru</h2>
      <p>Untuk pemilik barbershop. Kamu jadi owner dan bisa mengundang kasir.</p>
      <label>Nama barbershop<input name="name" required></label>
      <button class="primary">Buat toko</button>
    </form>
    <form id="join" class="panel stack">
      <h2>Gabung ke toko</h2>
      <p>Untuk kasir. Minta kode undangan ke pemilik toko.</p>
      <label>Kode undangan<input name="code" autocapitalize="characters" autocomplete="off" required></label>
      <button class="primary">Gabung</button>
    </form>
    <button class="link danger" id="out">Keluar</button>`;
  onSubmit('#create', (f, btn) => h.create(f.name.value, btn));
  onSubmit('#join', (f, btn) => h.join(f.code.value, btn));
  $('#out').onclick = h.logout;
}
