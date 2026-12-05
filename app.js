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
let step = 'pilih';      // pilih | bayar
let kind = 'service';    // tab daftar di kasir
let section = null;      // sub-halaman Atur
let renderSeq = 0;

function emptyCart() {
  return { id: crypto.randomUUID(), items: {}, barber: '', name: '', phone: '', pay: 'tunai', queueId: null,
    disc: '', discType: 'rp', cash: '', showDisc: false, showCust: false };
}

const digits = v => Number(String(v).replace(/\D/g, '')) || 0;
const grouped = v => String(v).replace(/\D/g, '') ? digits(v).toLocaleString('id-ID') : '';
// Input uang otomatis diberi titik ribuan saat diketik.
const bindMoney = (el, onValue) => el && (el.oninput = () => { el.value = grouped(el.value); onValue?.(el.value); });
const initials = n => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

function header(title, onBack) {
  $('#title').textContent = title;
  $('#back').hidden = !onBack;
  $('#back').onclick = onBack || null;
}
// Bar aksi yang menempel di bawah, selalu terjangkau jempol.
function dock(html) {
  $('#dock').innerHTML = html;
  $('#dock').hidden = !html;
  document.body.classList.toggle('docked', !!html);
}
const segmented = (attr, options, current) => `<div class="seg">${Object.entries(options).map(([k, v]) =>
  `<button type="button" data-${attr}="${k}" aria-pressed="${current === k}">${v}</button>`).join('')}</div>`;
const empty = text => `<p class="empty">${text}</p>`;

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
  dock('');
  header('Nook');
  view.innerHTML = `
    <form id="login" class="panel stack">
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
  step = 'pilih';
  section = null;
  for (const b of nav.querySelectorAll('button')) b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
  nav.hidden = false;
  dock('');
  header({ kasir: db.shop.name, antrian: 'Antrian', laporan: 'Laporan', atur: 'Atur' }[tab]);
  view.innerHTML = empty('Memuat…');
  scrollTo(0, 0);
  const seq = ++renderSeq;
  await run(null, () => ({ kasir, antrian, laporan, atur })[tab](seq));
}

/* ---------- Kasir ---------- */
const cartLines = () => Object.values(cart.items);
const cartCount = () => cartLines().reduce((n, l) => n + l.qty, 0);
const cartSubtotal = () => cartLines().reduce((t, l) => t + l.price * l.qty, 0);
function discountAmount() {
  const sub = cartSubtotal(), v = digits(cart.disc);
  return Math.min(sub, cart.discType === 'pct' ? Math.round(sub * Math.min(v, 100) / 100) : v);
}
const cartTotal = () => cartSubtotal() - discountAmount();
const needsBarber = () => !cart.barber && cartLines().some(l => l.kind === 'service');

function kasir() {
  if (step === 'bayar' && cartLines().length) return bayar();
  step = 'pilih';
  nav.hidden = false;
  header(db.shop.name);
  const barbers = db.barbers.filter(x => x.active);
  const services = db.services.filter(x => x.active);
  const products = db.products.filter(x => x.active);

  if (!services.length && !products.length) {
    dock('');
    view.innerHTML = `<div class="panel stack"><h2>Mulai dari sini</h2>
      <p>Tambahkan barber dan layanan dulu.</p>
      <button class="primary" id="toAtur">Buka Atur</button></div>`;
    $('#toAtur').onclick = () => go('atur');
    return;
  }
  if (!products.length) kind = 'service';
  if (barbers.length === 1) cart.barber = barbers[0].id;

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
  const list = kind === 'service' ? services : products;

  view.innerHTML = `
    <div class="barbers">${barbers.map(b => `<button data-barber="${b.id}" aria-pressed="${cart.barber === b.id}">
      <i>${esc(initials(b.name))}</i><span>${esc(b.name)}</span></button>`).join('') || empty('Belum ada barber. Tambahkan di menu Atur.')}</div>
    ${products.length ? segmented('kind', { service: 'Layanan', product: 'Produk' }, kind) : ''}
    <ul class="list">${list.map(row).join('') || empty('Belum ada layanan.')}</ul>`;

  dock(cartCount() ? `<button class="checkout" id="next"><span>${cartCount()} item</span><b>${rp(cartTotal())}</b><em>Lanjut</em></button>` : '');

  view.querySelectorAll('[data-barber]').forEach(b => (b.onclick = () => { cart.barber = b.dataset.barber; kasir(); }));
  view.querySelectorAll('[data-kind]').forEach(b => (b.onclick = () => { kind = b.dataset.kind; kasir(); }));
  view.querySelectorAll('[data-add]').forEach(b => (b.onclick = () => {
    const x = list.find(v => v.id === b.dataset.add);
    const line = cart.items[x.id] || { kind, id: x.id, name: x.name, price: x.price, qty: 0 };
    if (kind === 'product' && line.qty >= x.stock) return toast('Stok tidak cukup');
    line.qty++;
    cart.items[x.id] = line;
    kasir();
  }));
  view.querySelectorAll('[data-less]').forEach(b => (b.onclick = () => {
    const line = cart.items[b.dataset.less];
    if (--line.qty < 1) delete cart.items[line.id];
    kasir();
  }));
  if ($('#next')) $('#next').onclick = () => {
    if (needsBarber()) return toast('Pilih barber dulu');
    step = 'bayar';
    scrollTo(0, 0);
    bayar();
  };
}

function quickCash(total) {
  const up = [10000, 50000, 100000].map(n => Math.ceil(total / n) * n);
  return [...new Set([total, ...up])].filter(n => n > 0);
}

function bayar() {
  nav.hidden = true;
  header('Pembayaran', () => { step = 'pilih'; kasir(); });
  const barber = db.barbers.find(b => b.id === cart.barber);

  view.innerHTML = `
    <div class="total"><small>Total bayar</small><strong id="total"></strong><span id="discInfo"></span></div>
    <div class="panel">
      ${barber ? `<div class="line muted"><span>Barber</span><span>${esc(barber.name)}</span></div>` : ''}
      ${cartLines().map(l => `<div class="line"><span>${esc(l.name)}${l.qty > 1 ? ' × ' + l.qty : ''}</span><span>${rp(l.price * l.qty)}</span></div>`).join('')}
    </div>
    <div class="extras">
      ${cart.showDisc ? '' : '<button id="openDisc">+ Diskon</button>'}
      ${cart.showCust ? '' : `<button id="openCust">${cart.name ? esc(cart.name) : '+ Pelanggan'}</button>`}
    </div>
    ${cart.showDisc ? `<div class="panel stack">
      <label>Diskon<input id="cDisc" inputmode="numeric" value="${esc(cart.disc)}"></label>
      ${segmented('disc', { rp: 'Rupiah', pct: 'Persen' }, cart.discType)}</div>` : ''}
    ${cart.showCust ? `<div class="panel stack">
      <label>Nama pelanggan<input id="cName" value="${esc(cart.name)}"></label>
      <label>Nomor WhatsApp<input id="cPhone" inputmode="tel" placeholder="08…" value="${esc(cart.phone)}"></label></div>` : ''}
    ${segmented('pay', PAY, cart.pay)}
    ${cart.pay === 'tunai' ? `
      <label class="money"><span>Uang diterima</span><input id="cCash" inputmode="numeric" placeholder="Uang pas" value="${esc(cart.cash)}"></label>
      <div class="quick" id="quick"></div>
      <div class="change" id="change"></div>` : ''}`;

  dock('<p class="error" id="error" role="alert"></p><button class="primary big" id="pay"></button>');

  // Hanya angka yang diperbarui, supaya keyboard HP tidak tertutup saat mengetik.
  const refresh = () => {
    const d = discountAmount(), total = cartTotal();
    $('#total').textContent = rp(total);
    $('#discInfo').textContent = d ? `Hemat ${rp(d)} dari ${rp(cartSubtotal())}` : '';
    $('#pay').textContent = 'Bayar ' + rp(total);
    $('#error').textContent = '';
    if (cart.pay !== 'tunai') return;
    $('#quick').innerHTML = quickCash(total).map(n => `<button data-cash="${n}" aria-pressed="${digits(cart.cash) === n}">${n === total ? 'Uang pas' : rp(n)}</button>`).join('');
    $('#quick').querySelectorAll('button').forEach(b => (b.onclick = () => {
      cart.cash = grouped(b.dataset.cash);
      $('#cCash').value = cart.cash;
      refresh();
    }));
    const diff = digits(cart.cash) - total;
    $('#change').className = 'change' + (cart.cash && diff < 0 ? ' short' : '');
    $('#change').innerHTML = cart.cash ? `<span>${diff < 0 ? 'Kurang' : 'Kembalian'}</span><b>${rp(Math.abs(diff))}</b>` : '';
  };

  if ($('#openDisc')) $('#openDisc').onclick = () => { cart.showDisc = true; bayar(); $('#cDisc').focus(); };
  if ($('#openCust')) $('#openCust').onclick = () => { cart.showCust = true; bayar(); $('#cName').focus(); };
  view.querySelectorAll('[data-disc]').forEach(b => (b.onclick = () => { cart.discType = b.dataset.disc; cart.disc = ''; bayar(); }));
  view.querySelectorAll('[data-pay]').forEach(b => (b.onclick = () => { cart.pay = b.dataset.pay; bayar(); }));
  bindMoney($('#cDisc'), v => { cart.disc = v; refresh(); });
  bindMoney($('#cCash'), v => { cart.cash = v; refresh(); });
  if ($('#cName')) $('#cName').oninput = e => (cart.name = e.target.value);
  if ($('#cPhone')) $('#cPhone').oninput = e => (cart.phone = e.target.value);
  $('#pay').onclick = async e => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try { await pay(); }
    catch (err) {
      if (!api.loggedIn()) return showLogin();
      if ($('#error')) $('#error').textContent = err.message; else toast(err.message);
    } finally { btn.disabled = false; }
  };
  refresh();
}

async function pay() {
  const cash = cart.pay === 'tunai' && cart.cash ? digits(cart.cash) : null;
  if (cash !== null && cash < cartTotal()) throw new Error('Uang diterima kurang ' + rp(cartTotal() - cash));
  const id = cart.id;
  await api.rpc('create_sale', {
    p_id: id, p_barber_id: cart.barber || null, p_customer_name: cart.name.trim(),
    p_customer_phone: cart.phone.trim(), p_payment_method: cart.pay,
    p_items: cartLines().map(({ kind, id, qty }) => ({ kind, id, qty })), p_queue_id: cart.queueId,
    p_discount: discountAmount(), p_cash_received: cash,
  });
  cart = emptyCart();
  step = 'pilih';
  await loadMaster();
  kasir();
  await showReceipt(id, true);
}

/* ---------- Struk ---------- */
function waNumber(phone) {
  const d = phone.replace(/\D/g, '');
  if (!d) return '';
  return d.startsWith('0') ? '62' + d.slice(1) : d.startsWith('8') ? '62' + d : d;
}

async function showReceipt(id, fresh = false) {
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

  const change = sale.cash_received === null ? 0 : sale.cash_received - sale.total;
  openSheet(`
    <h2>${sale.voided_at ? 'Transaksi dibatalkan' : fresh ? 'Pembayaran berhasil' : 'Struk'}</h2>
    ${fresh && change > 0 ? `<div class="change"><span>Kembalian</span><b>${rp(change)}</b></div>` : ''}
    <pre>${esc(text.replace(/\*/g, ''))}</pre>
    ${sale.voided_at ? '' : `
      <label>Nomor WhatsApp<input id="waPhone" inputmode="tel" value="${esc(sale.customer_phone)}" placeholder="Kosongkan untuk pilih kontak"></label>
      <button class="primary" id="wa">Kirim struk ke WhatsApp</button>`}
    <button data-close>${fresh ? 'Transaksi baru' : 'Tutup'}</button>
    ${sale.voided_at ? '' : '<button class="link danger" id="void">Batalkan transaksi</button>'}`);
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
  sheet.innerHTML = `<div class="stack" tabindex="-1" autofocus>${html}</div>`;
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
    <li class="panel queue ${q.status}">
      <div class="line"><b>${esc(q.customer_name)}</b><span class="muted">${q.scheduled_at ? (when(q) <= today ? time(q.scheduled_at) : dateTime(q.scheduled_at)) : time(q.created_at)}</span></div>
      <div class="muted">${[q.status === 'serving' ? 'Sedang dikerjakan' : q.scheduled_at ? 'Booking' : 'Menunggu', nameOf(db.services, q.service_id), nameOf(db.barbers, q.barber_id)].filter(Boolean).map(esc).join(', ')}</div>
      <div class="actions">
        <button class="link danger" data-cancel="${q.id}">Hapus</button>
        ${q.status === 'waiting' ? `<button data-serve="${q.id}">Mulai</button>` : ''}
        <button class="${q.status === 'serving' ? 'primary' : ''}" data-bill="${q.id}">Bayar</button>
      </div>
    </li>`;

  view.innerHTML = `
    <div class="line head"><h2>Hari ini, ${now.length} orang</h2><button class="link" id="reload">Muat ulang</button></div>
    <ul class="list">${now.map(card).join('') || empty('Belum ada antrian.')}</ul>
    ${later.length ? `<h2>Booking mendatang</h2><ul class="list">${later.map(card).join('')}</ul>` : ''}`;
  dock('<button class="primary big" id="add">Tambah antrian</button>');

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

  const rows = (obj, label, value, note) => Object.entries(obj).map(([k, v]) =>
    `<div class="line"><span>${esc(label(k))}${note ? `<small>${note(v)}</small>` : ''}</span><b>${rp(v[value])}</b></div>`).join('') || empty('Belum ada data.');

  view.innerHTML = `
    ${segmented('range', filters, range)}
    <div class="total"><small>Omzet${range === 'bulan' || range === 'lalu' ? ` ${from.toLocaleDateString('id-ID', { month: 'long' })}` : ''}</small>
      <strong>${rp(sum(ok, 'total'))}</strong><span>${ok.length} transaksi</span></div>
    <div class="panel">
      <div class="line"><span>Komisi barber</span><b>${rp(sum(ok, 'commission'))}</b></div>
      <div class="line"><span>Sisa setelah komisi</span><b>${rp(sum(ok, 'total') - sum(ok, 'commission'))}</b></div>
    </div>
    <h2>Per barber</h2>
    <div class="panel">${rows(group('barber_name'), k => k, 'commission', v => `${v.n} transaksi, omzet ${rp(v.total)}`)}</div>
    <h2>Cara bayar</h2>
    <div class="panel">${rows(group('payment_method'), k => PAY[k], 'total')}</div>
    <h2>Transaksi</h2>
    <div class="panel">${sales.map(s => `<button class="line sale${s.voided_at ? ' void' : ''}" data-sale="${s.id}">
      <span>${esc(s.customer_name || s.barber_name || 'Penjualan produk')}<small>${range === 'hari' || range === 'kemarin' ? time(s.created_at) : dateTime(s.created_at)}${s.voided_at ? ', batal' : ''}</small></span>
      <b>${rp(s.total)}</b></button>`).join('') || empty('Belum ada transaksi.')}</div>`;

  view.querySelectorAll('[data-range]').forEach(b => (b.onclick = () => { range = b.dataset.range; go('laporan'); }));
  view.querySelectorAll('[data-sale]').forEach(b => (b.onclick = () => run(b, () => showReceipt(b.dataset.sale))));
}

/* ---------- Atur: barber, layanan, produk & stok, toko ---------- */
const FORMS = {
  barbers: { title: 'Barber', fields: [['name', 'Nama'], ['commission_pct', 'Komisi layanan (%)', 'pct', 40]], info: x => `Komisi ${Number(x.commission_pct)}%` },
  services: { title: 'Layanan', fields: [['name', 'Nama layanan'], ['price', 'Harga (Rp)', 'money']], info: x => rp(x.price) },
  products: { title: 'Produk dan stok', fields: [['name', 'Nama produk'], ['price', 'Harga (Rp)', 'money'], ['stock', 'Stok', 'money', 0]], info: x => `${rp(x.price)}, stok ${x.stock}` },
};

function atur() {
  dock('');
  const open = next => { section = next; scrollTo(0, 0); atur(); };
  const menu = (key, title, note) => `<button class="line" data-open="${key}"><span>${title}<small>${note}</small></span><i>›</i></button>`;

  if (!section) {
    header('Atur');
    view.innerHTML = `
      <div class="panel">
        ${menu('barbers', 'Barber', `${db.barbers.filter(x => x.active).length} aktif`)}
        ${menu('services', 'Layanan', `${db.services.filter(x => x.active).length} aktif`)}
        ${menu('products', 'Produk dan stok', `${db.products.filter(x => x.active).length} aktif`)}
        ${menu('shop', 'Info toko', 'Tampil di struk')}
      </div>
      <button class="link danger" id="logout">Keluar</button>`;
    view.querySelectorAll('[data-open]').forEach(b => (b.onclick = () => open(b.dataset.open)));
    $('#logout').onclick = () => confirm('Keluar dari akun kasir?') && (api.logout(), (cart = emptyCart()), showLogin());
    return;
  }

  if (section === 'shop') {
    header('Info toko', () => open(null));
    view.innerHTML = `<form id="shop" class="panel stack">
      <label>Nama<input name="name" value="${esc(db.shop.name)}" required></label>
      <label>Alamat<input name="address" value="${esc(db.shop.address)}"></label>
      <label>Pesan penutup<input name="footer" value="${esc(db.shop.footer)}"></label>
      <button class="primary">Simpan</button></form>`;
    $('#shop').onsubmit = e => {
      e.preventDefault();
      run(e.target.querySelector('button'), async () => {
        await api.update('shop', 1, Object.fromEntries(new FormData(e.target)));
        await loadMaster();
        toast('Tersimpan');
      });
    };
    return;
  }

  const table = section, f = FORMS[table];
  header(f.title, () => open(null));
  view.innerHTML = db[table].length ? `<div class="panel">${db[table].map(x => `<button class="line${x.active ? '' : ' void'}" data-edit="${x.id}">
    <span>${esc(x.name)}<small class="${table === 'products' && x.stock <= 3 ? 'warn' : ''}">${f.info(x)}${x.active ? '' : ', nonaktif'}</small></span><i>›</i></button>`).join('')}</div>`
    : empty('Belum ada data.');
  dock(`<button class="primary big" id="new">Tambah ${f.title.split(' ')[0].toLowerCase()}</button>`);
  view.querySelectorAll('[data-edit]').forEach(b => (b.onclick = () => editForm(table, b.dataset.edit)));
  $('#new').onclick = () => editForm(table);
}

function editForm(table, id) {
  const f = FORMS[table];
  const item = db[table].find(x => x.id === id);
  openSheet(`
    <form id="ef" class="stack">
      <h2>${item ? 'Ubah' : 'Tambah'} ${f.title.toLowerCase()}</h2>
      ${f.fields.map(([key, label, type, def = '']) => {
        const value = item ? item[key] : def;
        const attrs = type === 'pct' ? 'type="number" min="0" max="100" step="0.01" inputmode="decimal"' : type === 'money' ? 'inputmode="numeric" data-money' : '';
        return `<label>${label}<input name="${key}" ${attrs} value="${esc(type === 'money' ? grouped(value) : value)}" required></label>`;
      }).join('')}
      <label class="check"><input type="checkbox" name="active" ${!item || item.active ? 'checked' : ''}> Aktif</label>
      <button class="primary">Simpan</button>
      <button type="button" data-close>Tutup</button>
    </form>`);
  sheet.querySelectorAll('[data-money]').forEach(el => bindMoney(el));
  $('#ef').onsubmit = e => {
    e.preventDefault();
    const form = e.target;
    const row = { active: form.elements.active.checked };
    for (const [key, , type] of f.fields) {
      const v = form.elements[key].value.trim();
      row[key] = type === 'money' ? digits(v) : type === 'pct' ? Number(v) : v;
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
