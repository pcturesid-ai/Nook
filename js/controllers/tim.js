import { getCode, renewCode } from '../models/tim.js';
import { master } from '../models/master.js';
import { renderTim } from '../views/tim.js';
import { toast } from '../views/ui.js';
import { run } from './base.js';

export async function tim(back) {
  const show = code => renderTim(code, master.shop.name, {
    back,
    renew: btn => confirm('Buat kode baru? Kode lama tidak berlaku lagi.') &&
      run(btn, async () => { show(await renewCode()); toast('Kode baru dibuat'); }),
  });
  show(await getCode());
}
