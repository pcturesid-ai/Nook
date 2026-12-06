import { view, esc, header, dock, $ } from './ui.js';

export function renderTim(code, shopName, h) {
  dock('');
  header('Kode undangan', h.back);
  const text = `Gabung ke kasir ${shopName} di Nook. Buka https://nookapps.vercel.app, daftar, pilih Gabung ke toko, lalu masukkan kode: ${code}`;
  view.innerHTML = `
    <div class="total"><small>Kode undangan kasir</small><strong>${esc(code)}</strong></div>
    <div class="panel stack">
      <p>Kasir daftar di aplikasi, pilih <b>Gabung ke toko</b>, lalu memasukkan kode ini. Akun yang bergabung menjadi kasir, bukan owner.</p>
      <a class="button-link" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Bagikan lewat WhatsApp</a>
      <button id="renew">Buat kode baru</button>
      <small>Kode baru membuat kode lama tidak bisa dipakai lagi. Kasir yang sudah bergabung tetap aktif.</small>
    </div>`;
  $('#renew').onclick = e => h.renew(e.currentTarget);
}
