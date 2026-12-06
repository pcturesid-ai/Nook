import { getReport, salesCsv, RANGES } from '../models/report.js';
import { renderLaporan } from '../views/laporan.js';
import { download, toast } from '../views/ui.js';
import { router, run } from './base.js';
import { showStruk } from './struk.js';

let range = 'hari';

export async function laporan(seq) {
  const report = await getReport(range);
  if (seq !== router.seq) return;
  renderLaporan(report, RANGES, {
    csv: () => !report.sales.length ? toast('Belum ada transaksi di rentang ini') : download(`transaksi-nook-${range}.csv`, salesCsv(report.sales)),
    range: next => { range = next; router.go('laporan'); },
    open: (id, btn) => run(btn, () => showStruk(id)),
  });
}
