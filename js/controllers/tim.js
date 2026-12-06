import { getCode, renewCode } from '../models/tim.js';
import { master } from '../models/master.js';
import { renderTim } from '../views/tim.js';
import { ask, toast } from '../views/ui.js';
import { run } from './base.js';

export async function tim(back) {
  const show = code => renderTim(code, master.shop.name, {
    back,
    renew: async btn => (await ask('Buat kode baru? Kode lama tidak berlaku lagi.', { ok: 'Buat kode baru' })) &&
      run(btn, async () => { show(await renewCode()); toast('Kode baru dibuat'); }),
  });
  show(await getCode());
}
