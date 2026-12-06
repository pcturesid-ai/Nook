import { api } from '../models/api.js';
import { master, active, find, loadMaster, saveItem, saveShop } from '../models/master.js';
import { isOwner } from '../models/role.js';
import { resetCart } from '../models/cart.js';
import { rp, digits } from '../models/format.js';
import { renderMenu, renderShopForm, renderList, renderItemForm } from '../views/atur.js';
import { ask, sheet, toast } from '../views/ui.js';
import { router, run } from './base.js';
import { pelanggan } from './pelanggan.js';
import { tim } from './tim.js';

const TABLES = {
  barbers: { title: 'Barber', noun: 'barber', fields: [['name', 'Nama'], ['commission_pct', 'Komisi layanan (%)', 'pct', 40]], info: x => `Komisi ${Number(x.commission_pct)}%` },
  services: { title: 'Layanan', noun: 'layanan', fields: [['name', 'Nama layanan'], ['price', 'Harga (Rp)', 'money']], info: x => rp(x.price) },
  products: { title: 'Produk dan stok', noun: 'produk', fields: [['name', 'Nama produk'], ['price', 'Harga (Rp)', 'money'], ['stock', 'Stok', 'money', 0]], info: x => `${rp(x.price)}, stok ${x.stock}` },
};

let section = null;

export function atur() {
  section = null;
  show();
}

function open(next) {
  section = next;
  scrollTo(0, 0);
  show();
}

function show() {
  const back = () => open(null);
  if (!isOwner()) section = null;
  if (!section) {
    const items = !isOwner() ? [] : Object.entries(TABLES).map(([key, t]) => [key, t.title, `${active(key).length} aktif`]);
    return renderMenu(isOwner() ? [['pelanggan', 'Pelanggan', `${master.customers.length} tersimpan`], ...items, ['tim', 'Kasir', 'Kode undangan'], ['shop', 'Info toko', 'Tampil di struk']] : [], { open, logout }, isOwner() ? 'Owner' : 'Kasir');
  }
  if (section === 'pelanggan') return run(null, () => pelanggan(back));
  if (section === 'tim') return run(null, () => tim(back));
  if (section === 'shop') {
    return renderShopForm(master.shop, {
      back,
      save: (data, btn) => run(btn, async () => { await saveShop(data); await loadMaster(); toast('Tersimpan'); }),
    });
  }
  const table = section, t = TABLES[table];
  renderList({
    title: t.title,
    addLabel: 'Tambah ' + t.noun,
    rows: master[table].map(x => ({ id: x.id, name: x.name, active: x.active, info: t.info(x), warn: table === 'products' && x.stock <= 3 })),
  }, { back, edit: id => edit(table, id) });
}

function edit(table, id) {
  const t = TABLES[table], item = find(table, id);
  renderItemForm({ title: `${item ? 'Ubah' : 'Tambah'} ${t.noun}`, fields: t.fields, item }, (data, btn) => {
    const row = { active: 'active' in data };
    for (const [key, , type] of t.fields) {
      const v = data[key].trim();
      row[key] = type === 'money' ? digits(v) : type === 'pct' ? Number(v) : v;
    }
    run(btn, async () => {
      await saveItem(table, item?.id, row);
      await loadMaster();
      resetCart(); // harga atau status bisa berubah
      sheet.close();
      show();
    });
  });
}

async function logout() {
  if (!(await ask('Keluar dari akun kasir?', { ok: 'Keluar', danger: true }))) return;
  api.logout();
  resetCart();
  router.login();
}
