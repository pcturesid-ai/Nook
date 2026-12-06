import { $, view, esc, empty, header, dock, on, openSheet, bindMoney, formData, onSubmit } from './ui.js';
import { grouped } from '../models/format.js';

export function renderMenu(items, h, role) {
  dock('');
  header('Atur');
  view.innerHTML = `
    <div class="panel"><div class="line muted"><span>Masuk sebagai</span><b>${role}</b></div></div>
    ${items.length ? `<div class="panel">${items.map(([key, title, note]) => `<button class="line" data-open="${key}"><span>${title}<small>${note}</small></span><i>›</i></button>`).join('')}</div>` : ''}
    <button class="link danger" id="logout">Keluar</button>`;
  on(view, 'open', h.open);
  $('#logout').onclick = h.logout;
}

export function renderShopForm(shop, h) {
  dock('');
  header('Info toko', h.back);
  view.innerHTML = `<form id="shop" class="panel stack">
    <label>Nama<input name="name" value="${esc(shop.name)}" required></label>
    <label>Alamat<input name="address" value="${esc(shop.address)}"></label>
    <label>Pesan penutup<input name="footer" value="${esc(shop.footer)}"></label>
    <button class="primary">Simpan</button></form>`;
  onSubmit('#shop', (form, btn) => h.save(formData(form), btn));
}

export function renderList({ title, addLabel, rows }, h) {
  header(title, h.back);
  view.innerHTML = rows.length ? `<div class="panel">${rows.map(r => `<button class="line${r.active ? '' : ' void'}" data-edit="${r.id}">
    <span>${esc(r.name)}<small class="${r.warn ? 'warn' : ''}">${r.info}${r.active ? '' : ', nonaktif'}</small></span><i>›</i></button>`).join('')}</div>`
    : empty('Belum ada data.');
  dock(`<button class="primary big" id="new">${addLabel}</button>`);
  on(view, 'edit', h.edit);
  $('#new').onclick = () => h.edit();
}

// fields: [kunci, label, tipe, nilai awal]. Tipe: teks, 'money', atau 'pct'.
export function renderItemForm({ title, fields, item }, onSave) {
  openSheet(`
    <form id="ef" class="stack">
      <h2>${title}</h2>
      ${fields.map(([key, label, type, def = '']) => {
        const value = item ? item[key] : def;
        const attrs = type === 'pct' ? 'type="number" min="0" max="100" step="0.01" inputmode="decimal"' : type === 'money' ? 'inputmode="numeric" data-money' : '';
        return `<label>${label}<input name="${key}" ${attrs} value="${esc(type === 'money' ? grouped(value) : value)}" required></label>`;
      }).join('')}
      <label class="check"><input type="checkbox" name="active" ${!item || item.active ? 'checked' : ''}> Aktif</label>
      <button class="primary">Simpan</button>
      <button type="button" data-close>Tutup</button>
    </form>`);
  document.querySelectorAll('#ef [data-money]').forEach(el => bindMoney(el));
  onSubmit('#ef', (form, btn) => onSave(formData(form), btn));
}
