import { $, esc, openSheet } from './ui.js';
import { rp } from '../models/format.js';

export function renderStruk({ sale, text, change, fresh, canVoid }, h) {
  const voided = !!sale.voided_at;
  openSheet(`
    <h2>${voided ? 'Transaksi dibatalkan' : fresh ? 'Pembayaran berhasil' : 'Struk'}</h2>
    ${fresh && change > 0 ? `<div class="change"><span>Kembalian</span><b>${rp(change)}</b></div>` : ''}
    <pre>${esc(text.replace(/\*/g, ''))}</pre>
    ${voided ? '' : `
      <label>Nomor WhatsApp<input id="waPhone" inputmode="tel" value="${esc(sale.customer_phone)}" placeholder="Kosongkan untuk pilih kontak"></label>
      <button class="primary" id="wa">Kirim struk ke WhatsApp</button>`}
    <button data-close>${fresh ? 'Transaksi baru' : 'Tutup'}</button>
    ${voided || !canVoid ? '' : '<button class="link danger" id="void">Batalkan transaksi</button>'}`);
  if (voided) return;
  $('#wa').onclick = () => h.send($('#waPhone').value);
  if ($('#void')) $('#void').onclick = e => h.void(e.currentTarget);
}
