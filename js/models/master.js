// Data induk: toko, barber, layanan, produk.
import { api } from './api.js';

export const master = { shop: {}, barbers: [], services: [], products: [], customers: [] };

export async function loadMaster() {
  const [shop, barbers, services, products, customers] = await Promise.all([
    api.list('shops', '', 'id,name,address,footer,status'), api.list('barbers', 'order=name'),
    api.list('services', 'order=name'), api.list('products', 'order=name'),
    api.list('customers', 'order=name'),
  ]);
  Object.assign(master, { shop: shop[0], barbers, services, products, customers });
}

export const active = table => master[table].filter(x => x.active);
export const find = (table, id) => master[table].find(x => x.id === id);

export const saveItem = (table, id, row) => (id ? api.update(table, id, row) : api.insert(table, row));
export const saveShop = data => api.update('shops', master.shop.id, data);
