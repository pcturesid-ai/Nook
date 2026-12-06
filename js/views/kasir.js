import { $, view, nav, esc, empty, segmented, header, dock, on } from './ui.js';
import { rp } from '../models/format.js';

const initials = n => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export function renderKasirKosong(title, onSetup) {
  nav.hidden = false;
  header(title);
  dock('');
  view.innerHTML = `<div class="panel stack"><h2>Mulai dari sini</h2>
    <p>Tambahkan barber dan layanan dulu.</p>
    <button class="primary" id="toAtur">Buka Atur</button></div>`;
  $('#toAtur').onclick = onSetup;
}

export function renderKasirTerkunci(title, status, onGo) {
  nav.hidden = false;
  header(title);
  dock('');
  view.innerHTML = `<div class="panel stack"><h2>${status === 'tutup' ? 'Kasir hari ini sudah ditutup' : 'Kasir belum dibuka'}</h2>
    <p>${status === 'tutup' ? 'Transaksi baru bisa dibuat lagi besok setelah kasir dibuka.' : 'Isi uang di laci dulu supaya transaksi bisa dicatat.'}</p>
    ${status === 'tutup' ? '' : '<button class="primary" id="toKas">Buka kasir</button>'}</div>`;
  if ($('#toKas')) $('#toKas').onclick = onGo;
}

export function renderKasir({ title, barbers, list, hasProducts, kind, cart, count, total }, h) {
  nav.hidden = false;
  header(title);

  const row = x => {
    const qty = cart.items[x.id]?.qty || 0;
    const out = kind === 'product' && x.stock < 1;
    return `<li class="item${qty ? ' on' : ''}">
      <button class="pick" data-add="${x.id}" ${out ? 'disabled' : ''}>
        <span>${esc(x.name)}</span>
        <small>${rp(x.price)}${kind === 'product' ? (out ? ', habis' : `, stok ${x.stock}`) : ''}</small>
      </button>
      ${qty ? `<div class="step"><button data-less="${x.id}" aria-label="Kurangi ${esc(x.name)}">−</button><b>${qty}</b><button data-add="${x.id}" aria-label="Tambah ${esc(x.name)}">+</button></div>`
        : `<button class="plus" data-add="${x.id}" aria-label="Tambah ${esc(x.name)}" ${out ? 'disabled' : ''}>+</button>`}
    </li>`;
  };

  view.innerHTML = `
    <div class="barbers">${barbers.map(b => `<button data-barber="${b.id}" aria-pressed="${cart.barber === b.id}">
      <i>${esc(initials(b.name))}</i><span>${esc(b.name)}</span></button>`).join('') || empty('Belum ada barber. Tambahkan di menu Atur.')}</div>
    ${hasProducts ? segmented('kind', { service: 'Layanan', product: 'Produk' }, kind) : ''}
    <ul class="list">${list.map(row).join('') || empty('Belum ada layanan.')}</ul>`;

  dock(count ? `<button class="checkout" id="next"><span>${count} item</span><b>${rp(total)}</b><em>Lanjut</em></button>` : '');

  on(view, 'barber', h.barber);
  on(view, 'kind', h.kind);
  on(view, 'add', h.add);
  on(view, 'less', h.less);
  if ($('#next')) $('#next').onclick = h.next;
}
