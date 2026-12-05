// Keranjang transaksi yang sedang berjalan.
import { api } from './api.js';
import { digits, rp } from './format.js';

const blank = () => ({ id: crypto.randomUUID(), items: {}, barber: '', name: '', phone: '', pay: 'tunai', queueId: null,
  disc: '', discType: 'rp', cash: '', showDisc: false, showCust: false });

export let cart = blank();
export const resetCart = () => (cart = blank());

export const lines = () => Object.values(cart.items);
export const count = () => lines().reduce((n, l) => n + l.qty, 0);
export const subtotal = () => lines().reduce((t, l) => t + l.price * l.qty, 0);
export function discount() {
  const sub = subtotal(), v = digits(cart.disc);
  return Math.min(sub, cart.discType === 'pct' ? Math.round(sub * Math.min(v, 100) / 100) : v);
}
export const total = () => subtotal() - discount();
export const needsBarber = () => !cart.barber && lines().some(l => l.kind === 'service');

export function add(kind, item) {
  const line = cart.items[item.id] || { kind, id: item.id, name: item.name, price: item.price, qty: 0 };
  if (kind === 'product' && line.qty >= item.stock) throw new Error('Stok tidak cukup');
  line.qty++;
  cart.items[item.id] = line;
}

export function remove(id) {
  const line = cart.items[id];
  if (line && --line.qty < 1) delete cart.items[id];
}

// Pilihan uang diterima: uang pas dan pembulatan ke atas.
export function quickCash() {
  const t = total();
  return [...new Set([t, ...[10000, 50000, 100000].map(n => Math.ceil(t / n) * n)])].filter(n => n > 0);
}

export async function checkout() {
  const cash = cart.pay === 'tunai' && cart.cash ? digits(cart.cash) : null;
  if (cash !== null && cash < total()) throw new Error('Uang diterima kurang ' + rp(total() - cash));
  const id = cart.id;
  await api.rpc('create_sale', {
    p_id: id, p_barber_id: cart.barber || null, p_customer_name: cart.name.trim(),
    p_customer_phone: cart.phone.trim(), p_payment_method: cart.pay,
    p_items: lines().map(({ kind, id, qty }) => ({ kind, id, qty })), p_queue_id: cart.queueId,
    p_discount: discount(), p_cash_received: cash,
  });
  resetCart();
  return id;
}
