// Pelanggan: dikenali dari nomor WhatsApp, riwayat dari transaksi.
import { api } from './api.js';

export const normPhone = p => {
  const d = String(p || '').replace(/\D/g, '');
  return !d ? '' : d.startsWith('0') ? '62' + d.slice(1) : d.startsWith('8') ? '62' + d : d;
};
export const showPhone = p => (p.startsWith('62') ? '0' + p.slice(2) : p);

export const findByPhone = (list, phone) => {
  const n = normPhone(phone);
  return n.length >= 9 ? list.find(c => c.phone === n) : undefined;
};
export const findByName = (list, name) => {
  const hits = list.filter(c => c.name && c.name.toLowerCase() === name.trim().toLowerCase());
  return hits.length === 1 ? hits[0] : undefined;
};

export async function getCustomers() {
  const [customers, stats] = await Promise.all([api.list('customers', 'order=name'), api.list('customer_stats')]);
  const byId = Object.fromEntries(stats.map(s => [s.customer_id, s]));
  return customers.map(c => ({ ...c, visits: byId[c.id]?.visits || 0, spent: byId[c.id]?.spent || 0, last_visit: byId[c.id]?.last_visit || null }))
    .sort((a, b) => (b.last_visit || '').localeCompare(a.last_visit || '') || a.name.localeCompare(b.name));
}

export const getHistory = id => api.list('sales', `customer_id=eq.${id}&order=created_at.desc`);
export const saveCustomer = (id, data) => api.update('customers', id, { name: data.name.trim(), notes: data.notes.trim() });
