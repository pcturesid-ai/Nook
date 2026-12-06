import { api } from '../models/api.js';
import * as Cart from '../models/cart.js';
import { master, active, find, loadMaster } from '../models/master.js';
import { grouped } from '../models/format.js';
import { findByPhone, findByName, showPhone } from '../models/pelanggan.js';
import { getDayStatus } from '../models/kas.js';
import { renderKasir, renderKasirKosong, renderKasirTerkunci } from '../views/kasir.js';
import * as BayarView from '../views/bayar.js';
import { toast } from '../views/ui.js';
import { router } from './base.js';
import { showStruk } from './struk.js';

let step = 'pilih';
let kind = 'service';
let status = 'belum';

export async function kasir(seq) {
  step = 'pilih';
  status = await getDayStatus();
  if (seq !== router.seq) return;
  pilih();
}

function pilih() {
  if (step === 'bayar' && Cart.lines().length) return bayar();
  step = 'pilih';
  if (status !== 'buka') return renderKasirTerkunci(master.shop.name, status, () => router.go('kas'));
  const barbers = active('barbers'), services = active('services'), products = active('products');
  if (!services.length && !products.length) return renderKasirKosong(master.shop.name, () => router.go('atur'));
  if (!products.length) kind = 'service';
  if (barbers.length === 1) Cart.cart.barber = barbers[0].id;
  const list = kind === 'service' ? services : products;

  renderKasir({ title: master.shop.name, barbers, list, kind, hasProducts: products.length > 0,
    cart: Cart.cart, count: Cart.count(), total: Cart.total() }, {
    barber: id => { Cart.cart.barber = id; pilih(); },
    kind: next => { kind = next; pilih(); },
    add: id => {
      try { Cart.add(kind, list.find(x => x.id === id)); } catch (e) { return toast(e.message); }
      pilih();
    },
    less: id => { Cart.remove(id); pilih(); },
    next: () => {
      if (Cart.needsBarber()) return toast('Pilih barber dulu');
      step = 'bayar';
      scrollTo(0, 0);
      bayar();
    },
  });
}

function bayar() {
  const cart = Cart.cart;
  const refresh = () => BayarView.updateTotals(
    { total: Cart.total(), subtotal: Cart.subtotal(), discount: Cart.discount(), cash: cart.cash, quick: Cart.quickCash() },
    value => { cart.cash = grouped(value); BayarView.setCashInput(cart.cash); refresh(); });

  BayarView.renderBayar({ cart, lines: Cart.lines(), barber: find('barbers', cart.barber), customers: master.customers }, {
    back: () => { step = 'pilih'; pilih(); },
    open: (flag, field) => { cart[flag] = true; bayar(); BayarView.focus(field); },
    discType: type => { cart.discType = type; cart.disc = ''; bayar(); },
    method: pay => { cart.pay = pay; bayar(); },
    input: (key, value) => {
      cart[key] = value;
      if (key === 'phone') {
        const c = findByPhone(master.customers, value);
        if (c && !cart.name) cart.name = c.name;
        BayarView.setCustomerFields({ name: c ? cart.name : undefined, hint: c ? 'Pelanggan lama' : '' });
      }
      if (key === 'name' && !cart.phone) {
        const c = findByName(master.customers, value);
        if (c) { cart.phone = showPhone(c.phone); BayarView.setCustomerFields({ phone: cart.phone, hint: 'Pelanggan lama' }); }
      }
      refresh();
    },
    pay,
  });
  refresh();
}

async function pay(btn) {
  btn.disabled = true;
  try {
    const id = await Cart.checkout();
    step = 'pilih';
    await loadMaster();
    pilih();
    await showStruk(id, true);
  } catch (e) {
    if (!api.loggedIn()) return router.login();
    if (/Kasir (belum|hari ini)/.test(e.message)) { status = e.message.includes('belum') ? 'belum' : 'tutup'; step = 'pilih'; return pilih(); }
    if (!BayarView.showError(e.message)) toast(e.message);
  } finally {
    btn.disabled = false;
  }
}
