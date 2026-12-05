// Antrian dan booking.
import { api } from './api.js';

export const whenOf = q => new Date(q.scheduled_at || q.created_at);

export async function getQueue() {
  const rows = await api.list('queue', 'status=in.(waiting,serving)&order=created_at');
  rows.sort((a, b) => whenOf(a) - whenOf(b));
  const end = new Date(); end.setHours(23, 59, 59, 999);
  return { rows, today: rows.filter(q => whenOf(q) <= end), later: rows.filter(q => whenOf(q) > end) };
}

export const setStatus = (id, status) => api.update('queue', id, { status });

export const addQueue = form => api.insert('queue', {
  ...form,
  customer_name: form.customer_name.trim(),
  service_id: form.service_id || null,
  barber_id: form.barber_id || null,
  scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : null,
});
