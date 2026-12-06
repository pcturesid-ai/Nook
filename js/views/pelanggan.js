import { view, esc, empty, header, dock, on, openSheet, formData, onSubmit } from './ui.js';
import { rp, dateTime } from '../models/format.js';
import { showPhone } from '../models/pelanggan.js';

export function renderPelangganList(rows, h) {
  dock('');
  header('Pelanggan', h.back);
  if (!rows.length) {
    view.innerHTML = empty('Belum ada pelanggan. Pelanggan tersimpan otomatis kalau nomor WhatsApp diisi saat bayar.');
    return;
  }
  view.innerHTML = `<input id="q" type="search" placeholder="Cari nama atau nomor" autocomplete="off"><div class="panel" id="list"></div>`;
  // Hanya daftar yang digambar ulang saat mengetik, supaya keyboard tetap terbuka.
  const draw = text => {
    const t = text.trim().toLowerCase();
    const list = t ? rows.filter(c => `${c.name} ${showPhone(c.phone)} ${c.phone}`.toLowerCase().includes(t)) : rows;
    view.querySelector('#list').innerHTML = list.map(c => `<button class="line" data-open="${c.id}">
      <span>${esc(c.name || showPhone(c.phone))}<small>${c.name ? esc(showPhone(c.phone)) + ', ' : ''}${c.visits} kunjungan, ${rp(c.spent)}${c.last_visit ? ', terakhir ' + new Date(c.last_visit).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : ''}</small></span><i>›</i></button>`).join('')
      || empty('Tidak ada yang cocok.');
    on(view.querySelector('#list'), 'open', h.open);
  };
  view.querySelector('#q').oninput = e => draw(e.target.value);
  draw('');
}

export function renderPelangganDetail(c, history, onSave) {
  const ok = history.filter(s => !s.voided_at);
  openSheet(`
    <form id="pf" class="stack">
      <h2>${esc(c.name || showPhone(c.phone))}</h2>
      <div class="panel">
        <div class="line"><span>Nomor</span><b>${esc(showPhone(c.phone))}</b></div>
        <div class="line"><span>Kunjungan</span><b>${c.visits}</b></div>
        <div class="line"><span>Total belanja</span><b>${rp(c.spent)}</b></div>
      </div>
      <a class="button-link" href="https://wa.me/${c.phone}" target="_blank" rel="noopener">Chat WhatsApp</a>
      <label>Nama<input name="name" value="${esc(c.name)}"></label>
      <label>Catatan (misalnya potongan favorit)<input name="notes" value="${esc(c.notes)}"></label>
      <button class="primary">Simpan</button>
      ${ok.length ? `<h2>Riwayat</h2><div class="panel">${ok.slice(0, 10).map(s => `<div class="line"><span>${esc(s.barber_name || '-')}<small>${dateTime(s.created_at)}</small></span><b>${rp(s.total)}</b></div>`).join('')}</div>` : ''}
      <button type="button" data-close>Tutup</button>
    </form>`);
  onSubmit('#pf', (form, btn) => onSave(formData(form), btn));
}
