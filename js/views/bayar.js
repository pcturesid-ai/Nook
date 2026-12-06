import { $, view, nav, esc, segmented, header, dock, on, bindMoney } from './ui.js';
import { rp, digits, PAY } from '../models/format.js';
import { showPhone } from '../models/pelanggan.js';

export function renderBayar({ cart, lines, barber, customers = [] }, h) {
  nav.hidden = true;
  header('Pembayaran', h.back);

  view.innerHTML = `
    <div class="total"><small>Total bayar</small><strong id="total"></strong><span id="discInfo"></span></div>
    <div class="panel">
      ${barber ? `<div class="line muted"><span>Barber</span><span>${esc(barber.name)}</span></div>` : ''}
      ${lines.map(l => `<div class="line"><span>${esc(l.name)}${l.qty > 1 ? ' × ' + l.qty : ''}</span><span>${rp(l.price * l.qty)}</span></div>`).join('')}
    </div>
    <div class="extras">
      ${cart.showDisc ? '' : '<button id="openDisc">+ Diskon</button>'}
      ${cart.showCust ? '' : `<button id="openCust">${cart.name ? esc(cart.name) : '+ Pelanggan'}</button>`}
    </div>
    ${cart.showDisc ? `<div class="panel stack">
      <label>Diskon<input id="cDisc" inputmode="numeric" value="${esc(cart.disc)}"></label>
      ${segmented('disc', { rp: 'Rupiah', pct: 'Persen' }, cart.discType)}</div>` : ''}
    ${cart.showCust ? `<div class="panel stack">
      <label>Nomor WhatsApp<input id="cPhone" inputmode="tel" placeholder="08…" list="custPhones" autocomplete="off" value="${esc(cart.phone)}"></label>
      <label>Nama pelanggan<input id="cName" list="custNames" autocomplete="off" value="${esc(cart.name)}"></label>
      <small id="custHint"></small>
      <datalist id="custPhones">${customers.map(c => `<option value="${esc(showPhone(c.phone))}" label="${esc(c.name)}"></option>`).join('')}</datalist>
      <datalist id="custNames">${customers.filter(c => c.name).map(c => `<option value="${esc(c.name)}" label="${esc(showPhone(c.phone))}"></option>`).join('')}</datalist></div>` : ''}
    ${segmented('pay', PAY, cart.pay)}
    ${cart.pay === 'tunai' ? `
      <label class="money"><span>Uang diterima</span><input id="cCash" inputmode="numeric" placeholder="Uang pas" value="${esc(cart.cash)}"></label>
      <div class="quick" id="quick"></div>
      <div class="change" id="change"></div>` : ''}`;

  dock('<p class="error" id="error" role="alert"></p><button class="primary big" id="pay"></button>');

  if ($('#openDisc')) $('#openDisc').onclick = () => h.open('showDisc', '#cDisc');
  if ($('#openCust')) $('#openCust').onclick = () => h.open('showCust', '#cName');
  on(view, 'disc', h.discType);
  on(view, 'pay', h.method);
  bindMoney($('#cDisc'), v => h.input('disc', v));
  bindMoney($('#cCash'), v => h.input('cash', v));
  if ($('#cName')) $('#cName').oninput = e => h.input('name', e.target.value);
  if ($('#cPhone')) $('#cPhone').oninput = e => h.input('phone', e.target.value);
  $('#pay').onclick = e => h.pay(e.currentTarget);
}

// Hanya angka yang diperbarui, supaya keyboard HP tidak tertutup saat mengetik.
export function updateTotals({ total, subtotal, discount, cash, quick }, onQuick) {
  $('#total').textContent = rp(total);
  $('#discInfo').textContent = discount ? `Hemat ${rp(discount)} dari ${rp(subtotal)}` : '';
  $('#pay').textContent = 'Bayar ' + rp(total);
  $('#error').textContent = '';
  if (!$('#quick')) return;
  $('#quick').innerHTML = quick.map(n => `<button data-cash="${n}" aria-pressed="${digits(cash) === n}">${n === total ? 'Uang pas' : rp(n)}</button>`).join('');
  on($('#quick'), 'cash', onQuick);
  const diff = digits(cash) - total;
  $('#change').className = 'change' + (cash && diff < 0 ? ' short' : '');
  $('#change').innerHTML = cash ? `<span>${diff < 0 ? 'Kurang' : 'Kembalian'}</span><b>${rp(Math.abs(diff))}</b>` : '';
}

export function setCustomerFields({ name, phone, hint }) {
  if (name !== undefined && $('#cName')) $('#cName').value = name;
  if (phone !== undefined && $('#cPhone')) $('#cPhone').value = phone;
  if ($('#custHint')) $('#custHint').textContent = hint || '';
}
export const setCashInput = value => ($('#cCash').value = value);
export const focus = selector => $(selector)?.focus();
export function showError(message) {
  if (!$('#error')) return false;
  $('#error').textContent = message;
  return true;
}
