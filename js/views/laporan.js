import { view, esc, empty, segmented, on, badge } from './ui.js';
import { rp, time, dateTime, PAY } from '../models/format.js';

export function renderLaporan(r, ranges, h) {
  const monthly = r.range === 'bulan' || r.range === 'lalu';
  const rows = (obj, label, value, note) => Object.entries(obj).map(([k, v]) =>
    `<div class="line"><span>${esc(label(k))}${note ? `<small>${note(v)}</small>` : ''}</span><b>${rp(v[value])}</b></div>`).join('') || empty('Belum ada data.');

  view.innerHTML = `
    ${segmented('range', ranges, r.range)}
    <div class="total"><small>Omzet${monthly ? ` ${r.from.toLocaleDateString('id-ID', { month: 'long' })}` : ''}</small>
      <strong>${rp(r.total)}</strong><span>${r.count} transaksi</span></div>
    <div class="panel">
      <div class="line"><span>Komisi barber</span><b>${rp(r.commission)}</b></div>
      <div class="line"><span>Pengeluaran</span><b>${rp(r.expenses)}</b></div>
      <div class="line"><span>Laba bersih</span><b>${rp(r.total - r.commission - r.expenses)}</b></div>
    </div>
    <h2>Per barber</h2>
    <div class="panel">${rows(r.byBarber, k => k, 'commission', v => `${v.n} transaksi, omzet ${rp(v.total)}`)}</div>
    <h2>Cara bayar</h2>
    <div class="panel">${rows(r.byPayment, k => PAY[k], 'total')}</div>
    <h2>Transaksi</h2>
    <input id="q" type="search" placeholder="Cari nama pelanggan atau barber" autocomplete="off">
    <div class="panel" id="sales"></div>
    <button class="link" id="csv">Unduh transaksi (Excel)</button>`;
  if (view.querySelector('#csv')) view.querySelector('#csv').onclick = h.csv;

  // Hanya daftar yang digambar ulang saat mengetik, supaya keyboard tetap terbuka.
  const drawSales = text => {
    const t = text.trim().toLowerCase();
    const list = t ? r.sales.filter(s => `${s.customer_name} ${s.barber_name}`.toLowerCase().includes(t)) : r.sales;
    view.querySelector('#sales').innerHTML = list.map(s => `<button class="line sale${s.voided_at ? ' void' : ''}" data-sale="${s.id}">
      <span>${esc(s.customer_name || s.barber_name || 'Penjualan produk')}<small>${monthly ? dateTime(s.created_at) : time(s.created_at)} ${s.voided_at ? badge('Batal', 'red') : ''}</small></span>
      <b>${rp(s.total)}</b></button>`).join('') || empty(t ? 'Tidak ada yang cocok.' : 'Belum ada transaksi.');
    on(view.querySelector('#sales'), 'sale', h.open);
  };
  view.querySelector('#q').oninput = e => drawSales(e.target.value);
  drawSales('');
  on(view, 'range', h.range);
}
