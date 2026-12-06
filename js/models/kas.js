// Pengeluaran dan tutup kasir. Hari dihitung menurut WIB, sama seperti di database.
import { api } from './api.js';

export const CATEGORIES = { listrik: 'Listrik dan air', sewa: 'Sewa', perlengkapan: 'Perlengkapan', gaji: 'Gaji / bonus', lainnya: 'Lainnya' };

export const todayWIB = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const nextDay = d => new Date(new Date(d + 'T00:00:00Z').getTime() + 864e5).toISOString().slice(0, 10);

export async function getKas() {
  const date = todayWIB();
  const [[summary], expenses, [closing]] = await Promise.all([
    api.rpc('cash_summary', { p_date: date }),
    api.list('expenses', `created_at=gte.${date}T00:00:00%2B07:00&created_at=lt.${nextDay(date)}T00:00:00%2B07:00&order=created_at.desc`),
    api.list('cash_closings', `business_date=eq.${date}`),
  ]);
  return { date, summary, expenses, closing, spent: expenses.filter(e => !e.voided_at).reduce((t, e) => t + e.amount, 0) };
}

export const addExpense = e => api.insert('expenses', { ...e, note: e.note.trim() });
export const voidExpense = id => api.update('expenses', id, { voided_at: new Date().toISOString() });
export const closeDay = (date, opening, counted, note) =>
  api.rpc('close_day', { p_date: date, p_opening: opening, p_counted: counted, p_note: note.trim() });
