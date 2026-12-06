import { $, view, esc, empty, dock, on, openSheet, bindMoney, formData, onSubmit, ask } from './ui.js';
import { rp, digits, grouped, time } from '../models/format.js';
import { CATEGORIES } from '../models/kas.js';

export function renderKas({ date, summary, expenses, closing, opening, spent, canVoid }, h) {
  const fix = canVoid ? (closing ? '<button class="link" id="reopen">Buka kembali kasir</button>' : opening !== null ? '<button class="link" id="fixOpen">Ubah modal awal</button>' : '') : '';
  const dateLabel = new Date(date + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
  view.innerHTML = `
    <div class="line head"><h2>${dateLabel}</h2></div>
    <div class="panel">
      <div class="line"><span>Modal awal laci</span><b>${opening === null ? 'Belum buka kasir' : rp(opening)}</b></div>
      <div class="line"><span>Penjualan tunai</span><b>${rp(summary.cash_sales)}</b></div>
      <div class="line"><span>Pengeluaran dari laci</span><b>${rp(summary.drawer_expenses)}</b></div>
    </div>
    ${closing ? `<div class="panel">
      <div class="line"><span>Kasir sudah ditutup</span><b>${closing.difference === 0 ? 'Pas' : (closing.difference > 0 ? 'Lebih ' : 'Kurang ') + rp(Math.abs(closing.difference))}</b></div>
      <div class="line muted"><span>Seharusnya ${rp(closing.expected)}</span><span>Dihitung ${rp(closing.counted)}</span></div></div>` : ''}
    ${fix}
    <h2>Pengeluaran hari ini, ${rp(spent)}</h2>
    <div class="panel">${expenses.map(e => `<div class="line${e.voided_at ? ' void' : ''}">
      <span>${esc(CATEGORIES[e.category])}<small>${time(e.created_at)}${e.note ? ', ' + esc(e.note) : ''}${e.from_drawer ? '' : ', bukan dari laci'}${e.voided_at ? ', dibatalkan' : ''}</small></span>
      <span><b>${rp(e.amount)}</b>${e.voided_at || !canVoid ? '' : `<br><button class="link danger" data-void="${e.id}">Batalkan</button>`}</span></div>`).join('') || empty('Belum ada pengeluaran.')}</div>`;
  dock(`<div class="actions two"><button class="big" id="addExp">Catat pengeluaran</button>${closing ? '' : opening === null ? '<button class="primary big" id="open">Buka kasir</button>' : '<button class="primary big" id="close">Tutup kasir</button>'}</div>`);
  if ($('#open')) $('#open').onclick = h.open;
  if ($('#reopen')) $('#reopen').onclick = h.reopen;
  if ($('#fixOpen')) $('#fixOpen').onclick = h.fixOpen;
  $('#addExp').onclick = h.add;
  if ($('#close')) $('#close').onclick = h.close;
  on(view, 'void', h.void);
}

export function renderExpenseForm(onSave) {
  openSheet(`
    <form id="xf" class="stack">
      <h2>Catat pengeluaran</h2>
      <label>Jumlah (Rp)<input name="amount" inputmode="numeric" data-money required></label>
      <label>Jenis<select name="category">${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>Keterangan (opsional)<input name="note"></label>
      <label class="check"><input type="checkbox" name="from_drawer" checked> Dibayar dari uang laci</label>
      <button class="primary">Simpan</button>
      <button type="button" data-close>Tutup</button>
    </form>`);
  bindMoney($('#xf [data-money]'));
  onSubmit('#xf', (form, btn) => {
    const d = formData(form);
    onSave({ amount: digits(d.amount), category: d.category, note: d.note, from_drawer: 'from_drawer' in d }, btn);
  });
}

export function renderOpenForm(onSave, current = null) {
  openSheet(`
    <form id="of" class="stack">
      <h2>${current === null ? 'Buka kasir' : 'Ubah modal awal'}</h2>
      <label>${current === null ? 'Uang di laci sekarang (Rp)' : 'Modal awal yang benar (Rp)'}<input name="amount" inputmode="numeric" data-money value="${current === null ? 0 : grouped(current)}" required></label>
      <button class="primary">${current === null ? 'Buka kasir' : 'Simpan'}</button>
      <button type="button" data-close>Batal</button>
    </form>`);
  bindMoney($('#of [data-money]'));
  onSubmit('#of', (form, btn) => onSave(digits(form.amount.value), btn));
}

export function renderCloseForm({ cashSales, drawerExpenses, opening }, onSave) {
  const calc = () => opening + cashSales - drawerExpenses;
  openSheet(`
    <form id="cf" class="stack">
      <h2>Tutup kasir</h2>
      <div class="panel"><div class="line muted"><span>Modal awal</span><span>${rp(opening)}</span></div>
      <div class="line"><span>Seharusnya ada di laci</span><b id="exp"></b></div></div>
      <label>Uang yang dihitung (Rp)<input name="counted" inputmode="numeric" data-money required></label>
      <div class="change" id="diff"></div>
      <label>Catatan (opsional)<input name="note"></label>
      <button class="primary">Tutup kasir</button>
      <button type="button" data-close>Batal</button>
    </form>`);
  const f = $('#cf');
  const refresh = () => {
    $('#exp').textContent = rp(calc());
    const diff = digits(f.counted.value) - calc();
    $('#diff').className = 'change' + (diff < 0 ? ' short' : '');
    $('#diff').innerHTML = f.counted.value ? `<span>${diff === 0 ? 'Pas' : diff > 0 ? 'Lebih' : 'Kurang'}</span><b>${rp(Math.abs(diff))}</b>` : '';
  };
  f.querySelectorAll('[data-money]').forEach(el => bindMoney(el, refresh));
  refresh();
  onSubmit('#cf', async (form, btn) => {
    if (!(await ask('Tutup kasir hari ini? Ini tidak bisa diulang.', { ok: 'Tutup kasir' }))) return;
    onSave(digits(form.counted.value), form.note.value, btn);
  });
}
