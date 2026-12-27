// El chip de video del teléfono convierte varias veces más rápido, pero cada fabricante lo hace a su manera.
// Antes de confiarle un tamaño se le toma una prueba: codifica un dibujo conocido y se compara cuadro por cuadro.
const CHIP = guardado('chip', {});
const acelerar = () => guardado('acelerar', true);
const conLimite = (args, seg) => { let k, t; const p = consultar(args, q => { k = q; }); t = setTimeout(() => A.dejarConsulta(k), seg * 1000); return p.then(r => { clearTimeout(t); return r; }); };
const igualA = async (args, dibujo, archivo) => {
  const r = await conLimite([...args, '-i', trabajo(archivo), '-f', 'lavfi', '-i', dibujo, '-lavfi', '[0:v]setpts=N/30/TB,format=yuv420p[a];[1:v]setpts=N/30/TB,format=yuv420p[b];[a][b]ssim=shortest=1', '-f', 'null', '-'], 15);
  const m = /SSIM.*All:([\d.]+)/.exec(r.registro), n = [...r.registro.matchAll(/frame=\s*(\d+)/g)].pop(); return r.codigo || !m ? 0 : n && +n[1] < 10 ? 0 : +m[1];
};
const pruebas = {};
function anotado(clave, hacer) {
  if (CHIP.version !== arranque.version) { for (const k in CHIP) delete CHIP[k]; CHIP.version = arranque.version; }
  if (CHIP[clave] != null) return Promise.resolve(CHIP[clave]);
  return pruebas[clave] = pruebas[clave] || hacer().then(r => { CHIP[clave] = r; guardar('chip', CHIP); delete pruebas[clave]; return r; });
}
// Devuelve 'alto', 'simple' o '' (mejor sin el chip)
const probarChip = (c, w, h) => anotado(`${c} ${w}x${h}`, async () => {
  const dibujo = `testsrc2=s=${w}x${h}:r=30:d=0.7`, n = `chip_${c}_${w}.mp4`;
  for (const modo of ['alto', 'simple']) {
    const cod = codecChip(c === 'hevc' ? 'hevc' : 'mp4', 'original', { w, h, fps: 30, modo }), r = await conLimite(['-f', 'lavfi', '-i', dibujo, ...cod, trabajo(n)], 12);
    const s = r.codigo ? 0 : await igualA([], dibujo, n); A.borrar(n); if (s > .86) return modo;
  }
  return '';
});
// ¿También sirve para leer? Solo conviene con videos muy grandes
const probarLector = (c, w, h) => anotado(`leer ${c} ${w}x${h}`, async () => {
  const dibujo = `testsrc2=s=${w}x${h}:r=30:d=0.5`, n = `lee_${c}_${w}.mp4`;
  const r = await conLimite(['-f', 'lavfi', '-i', dibujo, '-c:v', c === 'hevc' ? 'libx265' : 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', ...(c === 'hevc' ? ['-x265-params', 'log-level=error', '-tag:v', 'hvc1'] : []), '-crf', '20', trabajo(n)], 30);
  const s = r.codigo ? 0 : await igualA(['-c:v', c + '_mediacodec'], dibujo, n); A.borrar(n); return s > .86 ? c + '_mediacodec' : '';
});
// Qué usar para un archivo con estas opciones: {chip, chipLee}
async function chipDe(f, o) {
  if (!acelerar() || o.clase !== 'video' || o.peso || !conChip(o.fmt)) return {};
  const v = f.datos.video; let w, h;
  if (v) { const lado = Math.min(v.w, v.h), obj = o.tam === 'igual' ? lado : +o.tam; [w, h] = [v.w, v.h].map(x => Math.floor(x * obj / lado / 2) * 2); } else [w, h] = TAM_FORMA[o.forma];
  const chip = await probarChip(conChip(o.fmt), w, h); if (!chip) return {};
  return { chip, chipLee: v && v.ocho && !v.hdr && ['h264', 'hevc'].includes(v.codec) && Math.min(v.w, v.h) > 1100 ? await probarLector(v.codec, v.giro % 180 ? v.h : v.w, v.giro % 180 ? v.w : v.h) : '' };
}
