// Titik masuk: menghubungkan menu bawah dengan controller.
import { master } from './models/master.js';
import { isOwner } from './models/role.js';
import { nav, header, dock, loading } from './views/ui.js';
import { router, run } from './controllers/base.js';
import { login, start } from './controllers/auth.js';
import { kasir } from './controllers/kasir.js';
import { antrian } from './controllers/antrian.js';
import { laporan } from './controllers/laporan.js';
import { atur } from './controllers/atur.js';
import { kas } from './controllers/kas.js';

const pages = { kasir, antrian, kas, laporan, atur };
let tab = 'kasir';

router.login = login;
router.current = () => tab;
router.go = async next => {
  tab = next;
  for (const b of nav.querySelectorAll('button')) b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
  nav.hidden = false;
  nav.querySelector('[data-tab=laporan]').hidden = !isOwner();
  dock('');
  header({ kasir: master.shop.name, antrian: 'Antrian', kas: 'Kas', laporan: 'Laporan', atur: 'Atur' }[tab]);
  loading();
  const seq = ++router.seq;
  await run(null, () => pages[tab](seq));
};

nav.querySelectorAll('button').forEach(b => (b.onclick = () => router.go(b.dataset.tab)));
run(null, start);
