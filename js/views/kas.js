import { $, view, esc, empty, dock, on, openSheet, bindMoney, formData, onSubmit } from './ui.js';
import { rp, digits, time } from '../models/format.js';
import { CATEGORIES } from '../models/kas.js';

export function renderKas({ date, summary, expenses, closing, spent }, h) {
  const dateLabel = new Date(date + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
  view.innerHTML = `
    <div class="line head"><h2>${dateLabel}</h2></div>
    <div class="panel">
      <div class="line"><span>Penjualan tunai</span><b>${rp(summary.cash_sales)}</b></div>
      <div class="line"><span>Pengeluaran dari laci</span><b>${rp(summary.drawer_expenses)}</b></div>
    </div>
    ${closing ? `<div class="panel">
      <div class="line"><span>Kasir sudah ditutup</span><b>${closing.difference === 0 ? 'Pas' : (closing.difference > 0 ? 'Lebih ' : 'Kurang ') + rp(Math.abs(closing.difference))}</b></div>
      <div class="line muted"><span>Seharusnya ${rp(closing.expected)}</span><span>Dihitung ${rp(closing.counted)}</span></div></div>` : ''}
    <h2>Pengeluaran hari ini, ${rp(spent)}</h2>
    <div class="panel">${expenses.map(e => `<div class="line${e.voided_at ? ' void' : ''}">
      <span>${esc(CATEGORIES[e.category])}<small>${time(e.created_at)}${e.note ? ', ' + esc(e.note) : ''}${e.from_drawer ? '' : ', bukan dari laci'}${e.voided_at ? ', dibatalkan' : ''}</small></span>
      <span><b>${rp(e.amount)}</b>${e.voided_at ? '' : `<br><button class="link danger" data-void="${e.id}">Batalkan</button>`}</span></div>`).join('') || empty('Belum ada pengeluaran.')}</div>`;
  dock(`<div class="actions two"><button class="big" id="addExp">Catat pengeluaran</button>${closing ? '' : '<button class="primary big" id="close">Tutup kasir</button>'}</div>`);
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

export function renderCloseForm({ cashSales, drawerExpenses }, onSave) {
  const calc = opening => digits(opening) + cashSales - drawerExpenses;
  openSheet(`
    <form id="cf" class="stack">
      <h2>Tutup kasir</h2>
      <label>Modal awal di laci (Rp)<input name="opening" inputmode="numeric" data-money value="0" required></label>
      <div class="panel"><div class="line"><span>Seharusnya ada di laci</span><b id="exp"></b></div></div>
      <label>Uang yang dihitung (Rp)<input name="counted" inputmode="numeric" data-money required></label>
      <div class="change" id="diff"></div>
      <label>Catatan (opsional)<input name="note"></label>
      <button class="primary">Tutup kasir</button>
      <button type="button" data-close>Batal</button>
    </form>`);
  const f = $('#cf');
  const refresh = () => {
    $('#exp').textContent = rp(calc(f.opening.value));
    const diff = digits(f.counted.value) - calc(f.opening.value);
    $('#diff').className = 'change' + (diff < 0 ? ' short' : '');
    $('#diff').innerHTML = f.counted.value ? `<span>${diff === 0 ? 'Pas' : diff > 0 ? 'Lebih' : 'Kurang'}</span><b>${rp(Math.abs(diff))}</b>` : '';
  };
  f.querySelectorAll('[data-money]').forEach(el => bindMoney(el, refresh));
  refresh();
  onSubmit('#cf', (form, btn) => {
    if (!confirm('Tutup kasir hari ini? Ini tidak bisa diulang.')) return;
    onSave(digits(form.opening.value), digits(form.counted.value), form.note.value, btn);
  });
}
