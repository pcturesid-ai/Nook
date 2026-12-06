import { getSale, voidSale, receiptText, changeOf, waLink } from '../models/sale.js';
import { master, loadMaster } from '../models/master.js';
import { isOwner } from '../models/role.js';
import { renderStruk } from '../views/struk.js';
import { ask, sheet, toast } from '../views/ui.js';
import { router, run } from './base.js';

export async function showStruk(id, fresh = false) {
  const { sale, items } = await getSale(id);
  const text = receiptText(master.shop, sale, items);
  renderStruk({ sale, text, change: changeOf(sale), fresh, canVoid: isOwner() }, {
    send: phone => window.open(waLink(phone, text), '_blank', 'noopener'),
    void: async btn => {
      if (!(await ask('Batalkan transaksi ini? Stok produk akan dikembalikan.', { ok: 'Batalkan transaksi', danger: true }))) return;
      run(btn, async () => {
        await voidSale(id);
        await loadMaster();
        sheet.close();
        toast('Transaksi dibatalkan');
        await router.go(router.current());
      });
    },
  });
}
