import { getReport, RANGES } from '../models/report.js';
import { renderLaporan } from '../views/laporan.js';
import { router, run } from './base.js';
import { showStruk } from './struk.js';

let range = 'hari';

export async function laporan(seq) {
  const report = await getReport(range);
  if (seq !== router.seq) return;
  renderLaporan(report, RANGES, {
    range: next => { range = next; router.go('laporan'); },
    open: (id, btn) => run(btn, () => showStruk(id)),
  });
}
