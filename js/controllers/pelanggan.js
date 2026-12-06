import { getCustomers, getHistory, saveCustomer } from '../models/pelanggan.js';
import { loadMaster } from '../models/master.js';
import { renderPelangganList, renderPelangganDetail } from '../views/pelanggan.js';
import { sheet, toast } from '../views/ui.js';
import { run } from './base.js';

export async function pelanggan(back) {
  const rows = await getCustomers();
  const open = async id => {
    const c = rows.find(x => x.id === id);
    const history = await getHistory(id);
    renderPelangganDetail(c, history, (data, btn) => run(btn, async () => {
      await saveCustomer(id, data);
      await loadMaster();
      sheet.close();
      toast('Tersimpan');
      await pelanggan(back);
    }));
  };
  renderPelangganList(rows, { back, open: (id, btn) => run(btn, () => open(id)) });
}
