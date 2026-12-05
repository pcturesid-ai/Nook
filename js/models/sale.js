// Transaksi tersimpan dan teks struk.
import { api } from './api.js';
import { rp, dateTime, PAY } from './format.js';

export async function getSale(id) {
  const [[sale], items] = await Promise.all([
    api.list('sales', 'id=eq.' + id), api.list('sale_items', `sale_id=eq.${id}&order=id`),
  ]);
  return { sale, items };
}

export const voidSale = id => api.rpc('void_sale', { p_id: id });
export const changeOf = sale => (sale.cash_received === null ? 0 : sale.cash_received - sale.total);

export function receiptText(shop, sale, items) {
  return [
    `*${shop.name}*`, shop.address, dateTime(sale.created_at),
    sale.barber_name && 'Barber: ' + sale.barber_name,
    sale.customer_name && 'Pelanggan: ' + sale.customer_name,
    '',
    ...items.map(i => `${i.name} × ${i.qty} = ${rp(i.price * i.qty)}`),
    '',
    sale.discount > 0 && `Subtotal: ${rp(sale.total + sale.discount)}`,
    sale.discount > 0 && `Diskon: −${rp(sale.discount)}`,
    `*Total: ${rp(sale.total)}* (${PAY[sale.payment_method]})`,
    sale.cash_received !== null && `Diterima: ${rp(sale.cash_received)}`,
    sale.cash_received !== null && `Kembalian: ${rp(changeOf(sale))}`,
    sale.voided_at && 'TRANSAKSI DIBATALKAN',
    shop.footer,
  ].filter(x => typeof x === 'string').join('\n').replace(/\n{3,}/g, '\n\n');
}

export function waLink(phone, text) {
  const d = phone.replace(/\D/g, '');
  const number = d.startsWith('0') ? '62' + d.slice(1) : d.startsWith('8') ? '62' + d : d;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
