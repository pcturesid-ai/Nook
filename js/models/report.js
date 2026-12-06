// Rentang tanggal dan ringkasan omzet.
import { api } from './api.js';

export const RANGES = { hari: 'Hari ini', kemarin: 'Kemarin', bulan: 'Bulan ini', lalu: 'Bulan lalu' };

function bounds(range) {
  const from = new Date(); from.setHours(0, 0, 0, 0);
  let to = new Date(from); to.setDate(to.getDate() + 1);
  if (range === 'kemarin') { to = new Date(from); from.setDate(from.getDate() - 1); }
  if (range === 'bulan') from.setDate(1);
  if (range === 'lalu') { from.setDate(1); to = new Date(from); from.setMonth(from.getMonth() - 1); }
  return [from, to];
}

export async function getReport(range) {
  const [from, to] = bounds(range);
  const expenses = (await api.list('expenses', `created_at=gte.${from.toISOString()}&created_at=lt.${to.toISOString()}&voided_at=is.null`)).reduce((t, e) => t + e.amount, 0);
  const sales = await api.list('sales', `created_at=gte.${from.toISOString()}&created_at=lt.${to.toISOString()}&order=created_at.desc`);
  const ok = sales.filter(s => !s.voided_at);
  const sum = key => ok.reduce((t, x) => t + x[key], 0);
  const group = key => ok.reduce((m, s) => {
    const k = s[key];
    if (k) { m[k] ||= { n: 0, total: 0, commission: 0 }; m[k].n++; m[k].total += s.total; m[k].commission += s.commission; }
    return m;
  }, {});
  return { range, from, sales, count: ok.length, total: sum('total'), commission: sum('commission'), expenses,
    byBarber: group('barber_name'), byPayment: group('payment_method') };
}
