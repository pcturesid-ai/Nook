// Komponen tampilan bersama.
import { digits, grouped } from '../models/format.js';

export const $ = s => document.querySelector(s);
export const view = $('#view'), nav = $('#nav'), sheet = $('#sheet');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const empty = text => `<p class="empty">${text}</p>`;
export const segmented = (attr, options, current) => `<div class="seg">${Object.entries(options).map(([k, v]) =>
  `<button type="button" data-${attr}="${k}" aria-pressed="${current === k}">${v}</button>`).join('')}</div>`;

// Memasang handler ke semua elemen yang punya atribut data-<name>.
export const on = (root, name, handler) =>
  root.querySelectorAll(`[data-${name}]`).forEach(el => (el.onclick = () => handler(el.dataset[name], el)));

export function header(title, onBack) {
  $('#title').textContent = title;
  $('#back').hidden = !onBack;
  $('#back').onclick = onBack || null;
}

// Bar aksi yang menempel di bawah, selalu terjangkau jempol.
export function dock(html) {
  $('#dock').innerHTML = html;
  $('#dock').hidden = !html;
  document.body.classList.toggle('docked', !!html);
}

export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(t.timer);
  t.timer = setTimeout(() => (t.hidden = true), 3500);
}

export function openSheet(html) {
  // Fokus ke wadah, bukan input pertama, supaya keyboard HP tidak langsung muncul.
  sheet.innerHTML = `<div class="stack" tabindex="-1" autofocus>${html}</div>`;
  sheet.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => sheet.close()));
  if (!sheet.open) sheet.showModal();
}

// Input uang otomatis diberi titik ribuan saat diketik.
export const bindMoney = (el, onValue) => el && (el.oninput = () => {
  el.value = grouped(digits(el.value) || el.value);
  onValue?.(el.value);
});

export function download(name, text, type = 'text/csv;charset=utf-8') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const formData = form => Object.fromEntries(new FormData(form));
export function onSubmit(selector, handler) {
  const form = $(selector);
  form.onsubmit = e => { e.preventDefault(); handler(form, form.querySelector('.primary')); };
}
export const badge = (text, kind = '') => `<span class="badge ${kind}">${esc(text)}</span>`;

// Animasi memuat: kerangka abu-abu yang berkedip pelan.
export const loading = () => {
  view.innerHTML = '<div class="skeleton" role="status" aria-label="Memuat"><i></i><i></i><i></i><i></i></div>';
  scrollTo(0, 0);
};

// Dialog konfirmasi bergaya Nook. Mengembalikan Promise<boolean>.
export function ask(message, { ok = 'Ya', danger = false } = {}) {
  let d = document.getElementById('ask');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'ask';
    document.body.append(d);
  }
  d.innerHTML = `<div class="stack"><h2>${esc(message)}</h2>
    <button class="${danger ? 'danger-fill' : 'primary'}" data-ok>${esc(ok)}</button>
    <button data-no>Batal</button></div>`;
  return new Promise(resolve => {
    d.onclose = () => resolve(d.returnValue === 'ok');
    d.querySelector('[data-ok]').onclick = () => { d.returnValue = 'ok'; d.close(); };
    d.querySelector('[data-no]').onclick = () => { d.returnValue = 'no'; d.close(); };
    d.returnValue = 'no';
    d.showModal();
  });
}
