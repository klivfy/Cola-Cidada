// Retrato 96×134: ImageMagick (`convert`) se existir; senão Pillow (`scripts/lib/portrait.py`).
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const py = join(dirname(fileURLToPath(import.meta.url)), 'portrait.py');

function run(cmd, args, input) {
  const r = spawnSync(cmd, args, { input, maxBuffer: 32 << 20, encoding: 'buffer' });
  if (r.error) return { ok: false, error: r.error };
  if (r.status !== 0) return { ok: false, error: new Error(`${cmd} falhou: ${r.stderr}`) };
  return { ok: true, out: r.stdout };
}

/** JPEG de entrada → JPEG 96×134. `recorte` no formato ImageMagick `WxH+X+Y` (opcional). */
export function toPortrait(jpeg, recorte) {
  const magick = run('convert', ['-', ...(recorte ? ['-crop', recorte, '+repage'] : []), '-resize', '96x134^', '-gravity', 'north', '-extent', '96x134', '-strip', '-interlace', 'Plane', '-sampling-factor', '4:2:0', '-quality', '60', 'jpg:-'], jpeg);
  if (magick.ok) return magick.out;

  const pillow = run('python3', [py, ...(recorte ? [recorte] : [])], jpeg);
  if (pillow.ok) return pillow.out;

  const why = [magick.error?.message, pillow.error?.message].filter(Boolean).join('; ');
  throw new Error(`sem conversor de imagem (ImageMagick ou Pillow): ${why}`);
}
