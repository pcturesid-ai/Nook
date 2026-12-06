import { getKas, openDay, setOpening, reopenDay, addExpense, voidExpense, closeDay } from '../models/kas.js';
import { renderKas, renderOpenForm, renderExpenseForm, renderCloseForm } from '../views/kas.js';
import { isOwner } from '../models/role.js';
import { ask, sheet, toast } from '../views/ui.js';
import { router, run } from './base.js';

export async function kas(seq) {
  const data = await getKas();
  if (seq !== router.seq) return;
  renderKas({ ...data, canVoid: isOwner() }, {
    reopen: async (_, btn) => (await ask('Buka kembali kasir hari ini? Catatan tutup kasir akan dihapus dan harus ditutup ulang.', { ok: 'Buka kembali' })) &&
      run(btn, async () => { await reopenDay(data.date); toast('Kasir dibuka kembali'); await router.go('kas'); }),
    fixOpen: () => renderOpenForm((amount, btn) => run(btn, async () => {
      await setOpening(data.date, amount);
      sheet.close();
      toast('Modal awal diubah');
      await router.go('kas');
    }), data.opening),
    open: () => renderOpenForm((amount, btn) => run(btn, async () => {
      await openDay(data.date, amount);
      sheet.close();
      toast('Kasir dibuka');
      await router.go('kas');
    })),
    add: () => renderExpenseForm((e, btn) => run(btn, async () => {
      await addExpense(e);
      sheet.close();
      await router.go('kas');
    })),
    void: async (id, btn) => (await ask('Batalkan pengeluaran ini?', { ok: 'Batalkan', danger: true })) && run(btn, async () => { await voidExpense(id); await router.go('kas'); }),
    close: () => renderCloseForm({ cashSales: data.summary.cash_sales, drawerExpenses: data.summary.drawer_expenses, opening: data.opening },
      (counted, note, btn) => run(btn, async () => {
        await closeDay(data.date, data.opening, counted, note);
        sheet.close();
        toast('Kasir ditutup');
        await router.go('kas');
      })),
  });
}
