import { $, view, esc, empty, dock, on, openSheet, formData, onSubmit, badge } from './ui.js';
import { time, dateTime } from '../models/format.js';

export function renderAntrian({ today, later }, nameOf, h) {
  const todayIds = new Set(today.map(q => q.id));
  const card = q => `
    <li class="panel queue ${q.status}">
      <div class="line"><b>${esc(q.customer_name)}</b><span class="muted">${q.scheduled_at ? (todayIds.has(q.id) ? time(q.scheduled_at) : dateTime(q.scheduled_at)) : time(q.created_at)}</span></div>
      <div class="muted">${q.status === 'serving' ? badge('Dikerjakan', 'blue') : q.scheduled_at ? badge('Booking', 'amber') : badge('Menunggu')} ${[nameOf('services', q.service_id), nameOf('barbers', q.barber_id)].filter(Boolean).map(esc).join(', ')}</div>
      <div class="actions">
        <button class="link danger" data-cancel="${q.id}">Hapus</button>
        ${q.status === 'waiting' ? `<button data-serve="${q.id}">Mulai</button>` : ''}
        <button class="${q.status === 'serving' ? 'primary' : ''}" data-bill="${q.id}">Bayar</button>
      </div>
    </li>`;

  view.innerHTML = `
    <div class="line head"><h2>Hari ini, ${today.length} orang</h2><button class="link" id="reload">Muat ulang</button></div>
    <ul class="list">${today.map(card).join('') || empty('Belum ada antrian.')}</ul>
    ${later.length ? `<h2>Booking mendatang</h2><ul class="list">${later.map(card).join('')}</ul>` : ''}`;
  dock('<button class="primary big" id="add">Tambah antrian</button>');

  $('#add').onclick = h.add;
  $('#reload').onclick = h.reload;
  on(view, 'serve', h.serve);
  on(view, 'cancel', h.cancel);
  on(view, 'bill', h.bill);
}

export function renderQueueForm({ services, barbers }, onSave) {
  const options = list => '<option value="">Bebas</option>' + list.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  openSheet(`
    <form id="qf" class="stack">
      <h2>Antrian baru</h2>
      <label>Nama<input name="customer_name" required></label>
      <label>Nomor WhatsApp<input name="phone" inputmode="tel"></label>
      <label>Layanan<select name="service_id">${options(services)}</select></label>
      <label>Barber<select name="barber_id">${options(barbers)}</select></label>
      <label>Jadwal (kosongkan jika datang sekarang)<input name="scheduled_at" type="datetime-local"></label>
      <button class="primary">Simpan</button>
      <button type="button" data-close>Tutup</button>
    </form>`);
  onSubmit('#qf', (form, btn) => onSave(formData(form), btn));
}
