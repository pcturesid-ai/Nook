export const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
export const digits = v => Number(String(v).replace(/\D/g, '')) || 0;
export const grouped = v => String(v).replace(/\D/g, '') ? digits(v).toLocaleString('id-ID') : '';
export const time = d => new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
export const dateTime = d => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
export const PAY = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' };
