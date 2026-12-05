import { api } from './api.js';

const $ = s => document.querySelector(s);
const view = $('#view'), nav = $('#nav'), sheet = $('#sheet');
const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const time = d => new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const dateTime = d => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const PAY = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' };

let db = { shop: {}, barbers: [], services: [], products: [] };
let cart = emptyCart();
let tab = 'kasir';
let range = 'hari';
let renderSeq = 0;

function emptyCart() {
  return { id: crypto.randomUUID(), items: {}, barber: '', name: '', phone: '', pay: 'tunai', queueId: null, disc: '', discType: 'rp', cash: '' };
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(t.timer);
  t.timer = setTimeout(() => (t.hidden = true), 3500);
}

// Menjalankan aksi sambil mengunci tombol, supaya tidak tersimpan dua kali.
async function run(btn, fn) {
  if (btn) btn.disabled = true;
  try { await fn(); }
  catch (e) { toast(e.message); if (!api.loggedIn()) showLogin(); }
  finally { if (btn) btn.disabled = false; }
}

async function loadMaster() {
  const [shop, barbers, services, products] = await Promise.all([
    api.list('shop'), api.list('barbers', 'order=name'),
    api.list('services', 'order=name'), api.list('products', 'order=name'),
  ]);
  db = { shop: shop[0], barbers, services, products };
}

/* ---------- Masuk ---------- */
function showLogin() {
  nav.hidden = true;
  sheet.close();
  $('#title').textContent = 'Nook';
  view.innerHTML = `
    <form id="login" class="card stack">
      <h2>Masuk kasir</h2>
      <label>Email<input name="email" type="email" autocomplete="username" required></label>
      <label>Kata sandi<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="primary">Masuk</button>
    </form>`;
  $('#login').onsubmit = e => {
    e.preventDefault();
    const f = e.target;
    run(f.querySelector('button'), async () => {
      await api.login(f.email.value, f.password.value);
      await start();
    });
  };
}

async function start() {
  if (!api.loggedIn()) return showLogin();
  if (!(await api.isStaff())) {
    api.logout();
    showLogin();
    return toast('Akun ini belum diberi akses kasir');
  }
  await loadMaster();
  nav.hidden = false;
  await go('kasir');
}

async function go(next) {
  tab = next;
  for (const b of nav.children) b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
  view.innerHTML = '<p class="muted">Memuat…</p>';
  const seq = ++renderSeq;
  await run(null, () => ({ kasir, antrian, laporan, atur })[tab](seq));
}

/* ---------- Kasir ---------- */
const digits = s => Number(String(s).replace(/\D/g, '')) || 0;
function discountAmount() {
  const sub = cartSubtotal();
  const v = digits(cart.disc);
  return Math.min(sub, cart.discType === 'pct' ? Math.round(sub * Math.min(v, 100) / 100) : v);
}
function changeText() {
  if (!cart.cash) return 'Kosongkan jika uang pas.';
  const diff = digits(cart.cash) - cartTotal();
  return diff < 0 ? 'Kurang ' + rp(-diff) : 'Kembalian ' + rp(diff);
}
// Memperbarui angka tanpa menggambar ulang, supaya keyboard HP tidak tertutup.
function refreshTotals() {
  const d = discountAmount();
  $('#discInfo').textContent = d ? `Subtotal ${rp(cartSubtotal())} − diskon ${rp(d)}` : '';
  if ($('#change')) $('#change').textContent = changeText();
  $('#pay').textContent = 'Bayar ' + rp(cartTotal());
}
const cartLines = () => Object.values(cart.items);
const cartSubtotal = () => cartLines().reduce((s, l) => s + l.price * l.qty, 0);
const cartTotal = () => cartSubtotal() - discountAmount();

function kasir() {
  $('#title').textContent = db.shop.name;
  const services = db.services.filter(x => x.active);
  const products = db.products.filter(x => x.active);
  const barbers = db.barbers.filter(x => x.active);
  const tile = (kind, x) => {
    const qty = cart.items[x.id]?.qty || 0;
    const out = kind === 'product' && x.stock < 1;
    return `<button class="tile${qty ? ' on' : ''}" data-add="${kind}:${x.id}" ${out ? 'disabled' : ''}>
      <span>${esc(x.name)}</span><b>${rp(x.price)}</b>
      ${kind === 'product' ? `<small>${out ? 'Habis' : 'Stok ' + x.stock}</small>` : ''}
      ${qty ? `<i>${qty}</i>` : ''}</button>`;
  };

  if (!services.length && !products.length) {
    view.innerHTML = `<div class="card stack"><h2>Mulai dari sini</h2>
      <p>Tambahkan barber dan layanan dulu di menu Atur.</p>
      <button class="primary" id="toAtur">Buka Atur</button></div>`;
    $('#toAtur').onclick = () => go('atur');
    return;
  }

  view.innerHTML = `
    <h3>Barber</h3>
    <div class="chips">${barbers.map(b => `<button data-barber="${b.id}" aria-pressed="${cart.barber === b.id}">${esc(b.name)}</button>`).join('') || '<span class="muted">Belum ada barber</span>'}</div>
    <h3>Layanan</h3><div class="grid">${services.map(x => tile('service', x)).join('')}</div>
    ${products.length ? `<h3>Produk</h3><div class="grid">${products.map(x => tile('product', x)).join('')}</div>` : ''}
    ${cartLines().length ? `
      <h3>Pesanan</h3>
      <div class="card stack">
        ${cartLines().map(l => `<div class="row"><span>${esc(l.name)} × ${l.qty}</span><span class="end">${rp(l.price * l.qty)}</span>
          <button class="small" data-less="${l.id}" aria-label="Kurangi ${esc(l.name)}">−</button></div>`).join('')}
        <label>Nama pelanggan (opsional)<input id="cName" value="${esc(cart.name)}"></label>
        <label>Nomor WhatsApp (opsional)<input id="cPhone" inputmode="tel" placeholder="08…" value="${esc(cart.phone)}"></label>
        <div class="chips">${Object.entries(PAY).map(([k, v]) => `<button data-pay="${k}" aria-pressed="${cart.pay === k}">${v}</button>`).join('')}</div>
        <label>Diskon (opsional)<input id="cDisc" inputmode="numeric" value="${esc(cart.disc)}"></label>
        <div class="chips"><button data-disc="rp" aria-pressed="${cart.discType === 'rp'}">Rp</button><button data-disc="pct" aria-pressed="${cart.discType === 'pct'}">%</button></div>
        <div class="muted" id="discInfo"></div>
        ${cart.pay === 'tunai' ? `
          <label>Uang diterima<input id="cCash" inputmode="numeric" value="${esc(cart.cash)}"></label>
          <div class="chips">${[0, 50000, 100000, 200000].map(n => `<button data-cash="${n}">${n ? rp(n) : 'Uang pas'}</button>`).join('')}</div>
          <b id="change"></b>` : ''}
      </div>
      <button class="primary pay" id="pay">Bayar ${rp(cartTotal())}</button>` : ''}`;

  view.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
    const [kind, id] = b.dataset.add.split(':');
    const x = db[kind === 'service' ? 'services' : 'products'].find(v => v.id === id);
    const line = cart.items[id] ||= { kind, id, name: x.name, price: x.price, qty: 0 };
    if (kind === 'product' && line.qty >= x.stock) return toast('Stok tidak cukup');
    line.qty++;
    kasir();
  });
  view.querySelectorAll('[data-less]').forEach(b => b.onclick = () => {
    const line = cart.items[b.dataset.less];
    if (--line.qty < 1) delete cart.items[line.id];
    kasir();
  });
  view.querySelectorAll('[data-barber]').forEach(b => b.onclick = () => { cart.barber = b.dataset.barber; kasir(); });
  view.querySelectorAll('[data-pay]').forEach(b => b.onclick = () => { cart.pay = b.dataset.pay; kasir(); });
  if ($('#cName')) $('#cName').oninput = e => (cart.name = e.target.value);
  if ($('#cPhone')) $('#cPhone').oninput = e => (cart.phone = e.target.value);
  view.querySelectorAll('[data-disc]').forEach(b => b.onclick = () => { cart.discType = b.dataset.disc; kasir(); });
  view.querySelectorAll('[data-cash]').forEach(b => b.onclick = () => {
    cart.cash = String(Number(b.dataset.cash) || cartTotal());
    $('#cCash').value = cart.cash;
    refreshTotals();
  });
  if ($('#cDisc')) $('#cDisc').oninput = e => { cart.disc = e.target.value; refreshTotals(); };
  if ($('#cCash')) $('#cCash').oninput = e => { cart.cash = e.target.value; refreshTotals(); };
  if ($('#pay')) {
    refreshTotals();
    $('#pay').onclick = e => run(e.currentTarget, pay);
  }
}

async function pay() {
  if (!cart.barber && cartLines().some(l => l.kind === 'service')) throw new Error('Pilih barber dulu');
  const cash = cart.pay === 'tunai' && cart.cash ? digits(cart.cash) : null;
  if (cash !== null && cash < cartTotal()) throw new Error('Uang diterima kurang');
  const id = cart.id;
  await api.rpc('create_sale', {
    p_id: id, p_barber_id: cart.barber || null, p_customer_name: cart.name.trim(),
    p_customer_phone: cart.phone.trim(), p_payment_method: cart.pay,
    p_items: cartLines().map(({ kind, id, qty }) => ({ kind, id, qty })), p_queue_id: cart.queueId,
    p_discount: discountAmount(), p_cash_received: cash,
  });
  cart = emptyCart();
  await loadMaster();
  kasir();
  await showReceipt(id);
}

/* ---------- Struk ---------- */
function waNumber(phone) {
  const d = phone.replace(/\D/g, '');
  if (!d) return '';
  return d.startsWith('0') ? '62' + d.slice(1) : d.startsWith('8') ? '62' + d : d;
}

async function showReceipt(id) {
  const [[sale], items] = await Promise.all([
    api.list('sales', 'id=eq.' + id), api.list('sale_items', `sale_id=eq.${id}&order=id`),
  ]);
  const s = db.shop;
  const text = [
    `*${s.name}*`, s.address, dateTime(sale.created_at),
    sale.barber_name && 'Barber: ' + sale.barber_name,
    sale.customer_name && 'Pelanggan: ' + sale.customer_name,
    '',
    ...items.map(i => `${i.name} × ${i.qty} = ${rp(i.price * i.qty)}`),
    '',
    sale.discount > 0 && `Subtotal: ${rp(sale.total + sale.discount)}`,
    sale.discount > 0 && `Diskon: −${rp(sale.discount)}`,
    `*Total: ${rp(sale.total)}* (${PAY[sale.payment_method]})`,
    sale.cash_received !== null && `Diterima: ${rp(sale.cash_received)}`,
    sale.cash_received !== null && `Kembalian: ${rp(sale.cash_received - sale.total)}`,
    sale.voided_at && 'TRANSAKSI DIBATALKAN',
    s.footer,
  ].filter(x => typeof x === 'string').join('\n').replace(/\n{3,}/g, '\n\n');

  openSheet(`
    <h2>${sale.voided_at ? 'Transaksi batal' : 'Struk'}</h2>
    <pre>${esc(text.replace(/\*/g, ''))}</pre>
    ${sale.voided_at ? '' : `
      <label>Nomor WhatsApp<input id="waPhone" inputmode="tel" value="${esc(sale.customer_phone)}" placeholder="Kosongkan untuk pilih kontak"></label>
      <button class="primary" id="wa">Kirim via WhatsApp</button>
      <button class="danger" id="void">Batalkan transaksi</button>`}
    <button data-close>Tutup</button>`);
  if (sale.voided_at) return;
  $('#wa').onclick = () => window.open(`https://wa.me/${waNumber($('#waPhone').value)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  $('#void').onclick = e => {
    if (!confirm('Batalkan transaksi ini? Stok produk akan dikembalikan.')) return;
    run(e.currentTarget, async () => {
      await api.rpc('void_sale', { p_id: id });
      await loadMaster();
      sheet.close();
      toast('Transaksi dibatalkan');
      await go(tab);
    });
  };
}

function openSheet(html) {
  sheet.innerHTML = `<div class="stack">${html}</div>`;
  sheet.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => sheet.close()));
  if (!sheet.open) sheet.showModal();
}

/* ---------- Antrian & booking ---------- */
async function antrian(seq) {
  $('#title').textContent = 'Antrian';
  const rows = await api.list('queue', 'status=in.(waiting,serving)&order=created_at');
  if (seq !== renderSeq) return;
  const when = q => new Date(q.scheduled_at || q.created_at);
  rows.sort((a, b) => when(a) - when(b));
  const today = new Date(); today.setHours(23, 59, 59, 999);
  const now = rows.filter(q => when(q) <= today);
  const later = rows.filter(q => when(q) > today);
  const nameOf = (list, id) => list.find(x => x.id === id)?.name;
  const card = q => `
    <div class="card stack">
      <div class="row"><b>${esc(q.customer_name)}</b><span class="end badge ${q.status}">${q.status === 'serving' ? 'Dikerjakan' : q.scheduled_at ? 'Booking' : 'Menunggu'}</span></div>
      <div class="muted">${q.scheduled_at ? dateTime(q.scheduled_at) : 'Datang ' + time(q.created_at)}
        ${[nameOf(db.services, q.service_id), nameOf(db.barbers, q.barber_id)].filter(Boolean).map(esc).map(x => ' · ' + x).join('')}</div>
      <div class="chips">
        ${q.status === 'waiting' ? `<button data-serve="${q.id}">Mulai</button>` : ''}
        <button data-bill="${q.id}">Bayar</button>
        <button class="danger" data-cancel="${q.id}">Batal</button>
      </div>
    </div>`;

  view.innerHTML = `
    <button class="primary" id="add">+ Tambah antrian / booking</button>
    <h3>Hari ini (${now.length})</h3>${now.map(card).join('') || '<p class="muted">Belum ada antrian.</p>'}
    ${later.length ? `<h3>Booking mendatang</h3>${later.map(card).join('')}` : ''}
    <button id="reload">Muat ulang</button>`;

  $('#add').onclick = queueForm;
  $('#reload').onclick = () => go('antrian');
  const setStatus = (btn, id, status) => run(btn, async () => { await api.update('queue', id, { status }); await go('antrian'); });
  view.querySelectorAll('[data-serve]').forEach(b => (b.onclick = () => setStatus(b, b.dataset.serve, 'serving')));
  view.querySelectorAll('[data-cancel]').forEach(b => (b.onclick = () => confirm('Hapus dari antrian?') && setStatus(b, b.dataset.cancel, 'cancelled')));
  view.querySelectorAll('[data-bill]').forEach(b => (b.onclick = () => {
    const q = rows.find(x => x.id === b.dataset.bill);
    const svc = db.services.find(x => x.id === q.service_id && x.active);
    cart = emptyCart();
    Object.assign(cart, { barber: q.barber_id || '', name: q.customer_name, phone: q.phone, queueId: q.id });
    if (svc) cart.items[svc.id] = { kind: 'service', id: svc.id, name: svc.name, price: svc.price, qty: 1 };
    go('kasir');
  }));
}

function queueForm() {
  const options = list => '<option value="">Bebas</option>' + list.filter(x => x.active).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  openSheet(`
    <form id="qf" class="stack">
      <h2>Antrian baru</h2>
      <label>Nama<input name="customer_name" required></label>
      <label>Nomor WhatsApp<input name="phone" inputmode="tel"></label>
      <label>Layanan<select name="service_id">${options(db.services)}</select></label>
      <label>Barber<select name="barber_id">${options(db.barbers)}</select></label>
      <label>Jadwal (kosongkan jika datang sekarang)<input name="scheduled_at" type="datetime-local"></label>
      <button class="primary">Simpan</button>
      <button type="button" data-close>Tutup</button>
    </form>`);
  $('#qf').onsubmit = e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    d.customer_name = d.customer_name.trim();
    d.service_id ||= null;
    d.barber_id ||= null;
    d.scheduled_at = d.scheduled_at ? new Date(d.scheduled_at).toISOString() : null;
    run(e.target.querySelector('.primary'), async () => {
      await api.insert('queue', d);
      sheet.close();
      await go('antrian');
    });
  };
}

/* ---------- Laporan ---------- */
function bounds() {
  const from = new Date(); from.setHours(0, 0, 0, 0);
  let to = new Date(from); to.setDate(to.getDate() + 1);
  if (range === 'kemarin') { to = new Date(from); from.setDate(from.getDate() - 1); }
  if (range === 'bulan') from.setDate(1);
  if (range === 'lalu') { from.setDate(1); to = new Date(from); from.setMonth(from.getMonth() - 1); }
  return [from, to];
}

async function laporan(seq) {
  $('#title').textContent = 'Laporan';
  const [from, to] = bounds();
  const sales = await api.list('sales', `created_at=gte.${from.toISOString()}&created_at=lt.${to.toISOString()}&order=created_at.desc`);
  if (seq !== renderSeq) return;
  const ok = sales.filter(s => !s.voided_at);
  const sum = (list, key) => list.reduce((t, x) => t + x[key], 0);
  const group = key => ok.reduce((m, s) => {
    const k = s[key];
    if (k) { m[k] ||= { n: 0, total: 0, commission: 0 }; m[k].n++; m[k].total += s.total; m[k].commission += s.commission; }
    return m;
  }, {});
  const filters = { hari: 'Hari ini', kemarin: 'Kemarin', bulan: 'Bulan ini', lalu: 'Bulan lalu' };

  view.innerHTML = `
    <div class="chips">${Object.entries(filters).map(([k, v]) => `<button data-range="${k}" aria-pressed="${range === k}">${v}</button>`).join('')}</div>
    <p class="muted">${ymd(from)} s.d. ${ymd(new Date(to - 1))}</p>
    <div class="card"><small>Omzet</small><div class="big">${rp(sum(ok, 'total'))}</div>
      <div class="muted">${ok.length} transaksi · komisi ${rp(sum(ok, 'commission'))} · setelah komisi ${rp(sum(ok, 'total') - sum(ok, 'commission'))}</div></div>
    <h3>Komisi barber</h3>
    <div class="card stack">${Object.entries(group('barber_name')).map(([n, v]) => `<div class="row"><span>${esc(n)}<br><small class="muted">${v.n} transaksi · ${rp(v.total)}</small></span><b class="end">${rp(v.commission)}</b></div>`).join('') || '<span class="muted">Belum ada data.</span>'}</div>
    <h3>Cara bayar</h3>
    <div class="card stack">${Object.entries(group('payment_method')).map(([n, v]) => `<div class="row"><span>${PAY[n]}</span><b class="end">${rp(v.total)}</b></div>`).join('') || '<span class="muted">Belum ada data.</span>'}</div>
    <h3>Transaksi</h3>
    ${sales.map(s => `<button class="card row sale${s.voided_at ? ' void' : ''}" data-sale="${s.id}">
      <span>${esc(s.customer_name || s.barber_name || 'Penjualan produk')}<br><small class="muted">${dateTime(s.created_at)}${s.voided_at ? ' · batal' : ''}</small></span>
      <b class="end">${rp(s.total)}</b></button>`).join('') || '<p class="muted">Belum ada transaksi.</p>'}`;

  view.querySelectorAll('[data-range]').forEach(b => (b.onclick = () => { range = b.dataset.range; go('laporan'); }));
  view.querySelectorAll('[data-sale]').forEach(b => (b.onclick = () => run(b, () => showReceipt(b.dataset.sale))));
}

/* ---------- Atur: barber, layanan, produk & stok, toko ---------- */
const FORMS = {
  barbers: { title: 'Barber', fields: [['name', 'Nama'], ['commission_pct', 'Komisi layanan (%)', 'number', 40]], info: x => `Komisi ${Number(x.commission_pct)}%` },
  services: { title: 'Layanan', fields: [['name', 'Nama layanan'], ['price', 'Harga (Rp)', 'number']], info: x => rp(x.price) },
  products: { title: 'Produk & stok', fields: [['name', 'Nama produk'], ['price', 'Harga (Rp)', 'number'], ['stock', 'Stok', 'number', 0]], info: x => `${rp(x.price)} · stok ${x.stock}` },
};

function atur() {
  $('#title').textContent = 'Atur';
  view.innerHTML = Object.entries(FORMS).map(([table, f]) => `
    <h3>${f.title}</h3>
    ${db[table].map(x => `<button class="card row${x.active ? '' : ' void'}" data-edit="${table}:${x.id}">
      <span>${esc(x.name)}${x.active ? '' : ' (nonaktif)'}</span>
      <span class="end ${table === 'products' && x.stock <= 3 ? 'warn' : 'muted'}">${f.info(x)}</span></button>`).join('')}
    <button data-edit="${table}:">+ Tambah</button>`).join('') + `
    <h3>Toko (tampil di struk)</h3>
    <form id="shop" class="card stack">
      <label>Nama<input name="name" value="${esc(db.shop.name)}" required></label>
      <label>Alamat<input name="address" value="${esc(db.shop.address)}"></label>
      <label>Pesan penutup<input name="footer" value="${esc(db.shop.footer)}"></label>
      <button class="primary">Simpan</button>
    </form>
    <button class="danger" id="logout">Keluar</button>`;

  view.querySelectorAll('[data-edit]').forEach(b => (b.onclick = () => editForm(...b.dataset.edit.split(':'))));
  $('#shop').onsubmit = e => {
    e.preventDefault();
    run(e.target.querySelector('button'), async () => {
      await api.update('shop', 1, Object.fromEntries(new FormData(e.target)));
      await loadMaster();
      toast('Tersimpan');
    });
  };
  $('#logout').onclick = () => { api.logout(); cart = emptyCart(); showLogin(); };
}

function editForm(table, id) {
  const f = FORMS[table];
  const item = db[table].find(x => x.id === id);
  openSheet(`
    <form id="ef" class="stack">
      <h2>${item ? 'Ubah' : 'Tambah'} ${f.title.toLowerCase()}</h2>
      ${f.fields.map(([key, label, type = 'text', def = '']) => `<label>${label}<input name="${key}" type="${type}" ${type === 'number' ? `min="0" step="${key === 'commission_pct' ? '0.01' : '1'}" inputmode="decimal"` : ''} ${key === 'commission_pct' ? 'max="100"' : ''} value="${esc(item ? item[key] : def)}" required></label>`).join('')}
      <label class="check"><input type="checkbox" name="active" ${!item || item.active ? 'checked' : ''}> Aktif</label>
      <button class="primary">Simpan</button>
      <button type="button" data-close>Tutup</button>
    </form>`);
  $('#ef').onsubmit = e => {
    e.preventDefault();
    const form = e.target;
    const row = { active: form.elements.active.checked };
    for (const [key, , type] of f.fields) {
      const v = form.elements[key].value.trim();
      row[key] = type === 'number' ? Number(v) : v;
    }
    run(form.querySelector('.primary'), async () => {
      await (item ? api.update(table, id, row) : api.insert(table, row));
      await loadMaster();
      // Harga atau status bisa berubah, jadi keranjang dikosongkan.
      cart = emptyCart();
      sheet.close();
      atur();
    });
  };
}

nav.querySelectorAll('button').forEach(b => (b.onclick = () => go(b.dataset.tab)));
run(null, start);
