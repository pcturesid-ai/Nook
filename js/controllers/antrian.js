import { getQueue, setStatus, addQueue } from '../models/queue.js';
import { resetCart, add } from '../models/cart.js';
import * as Cart from '../models/cart.js';
import { active, find } from '../models/master.js';
import { renderAntrian, renderQueueForm } from '../views/antrian.js';
import { ask, sheet } from '../views/ui.js';
import { router, run } from './base.js';

export async function antrian(seq) {
  const data = await getQueue();
  if (seq !== router.seq) return;
  const change = (btn, id, status) => run(btn, async () => { await setStatus(id, status); await router.go('antrian'); });

  renderAntrian(data, (table, id) => find(table, id)?.name, {
    add: form,
    reload: () => router.go('antrian'),
    serve: (id, btn) => change(btn, id, 'serving'),
    cancel: async (id, btn) => (await ask('Hapus dari antrian?', { ok: 'Hapus', danger: true })) && change(btn, id, 'cancelled'),
    bill: id => bill(data.rows.find(q => q.id === id)),
  });
}

function bill(q) {
  resetCart();
  Object.assign(Cart.cart, { barber: q.barber_id || '', name: q.customer_name, phone: q.phone, queueId: q.id });
  const service = active('services').find(x => x.id === q.service_id);
  if (service) add('service', service);
  router.go('kasir');
}

function form() {
  renderQueueForm({ services: active('services'), barbers: active('barbers') }, (data, btn) => run(btn, async () => {
    await addQueue(data);
    sheet.close();
    await router.go('antrian');
  }));
}
