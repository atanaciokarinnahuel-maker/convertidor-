// Cómo entran los textos, la letra y las imágenes. El mismo dibujo sirve para la vista y para el video final.
const ANIMA = [['no', 'Ninguna'], ['suave', 'Suave'], ['subir', 'Subiendo'], ['palabra', 'Por palabra'], ['escribe', 'Se escribe'], ['crecer', 'Agrandar'], ['brillo', 'Brillo']];
const ANIMA_IMG = [['no', 'Ninguna'], ['suave', 'Suave'], ['subir', 'Subiendo'], ['lado', 'De costado'], ['crecer', 'Agrandar'], ['vuelta', 'Girando']];
const tope = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const frena = p => 1 - Math.pow(1 - p, 3), rebota = p => { const q = p - 1; return 1 + 2.4 * q * q * q + 1.4 * q * q; };
const animaDe = o => o.anim || (o.suave ? 'suave' : 'no');
const SALIDA = .4;
// Cuánto dura la entrada, según lo que haya para mostrar y el tiempo que va a estar
function durEntrada(k, texto, L) {
  const w = texto ? texto.split(/\s+/).filter(Boolean).length : 1, d = { no: 0, suave: .4, subir: .55, crecer: .5, lado: .6, vuelta: .7, brillo: 1, palabra: .2 + .17 * w, escribe: .045 * (texto || '').length }[k] || 0; return Math.min(d, L * (k === 'suave' ? 1 / 3 : .6));
}
const salidaDe = (o, L) => o.suave ? Math.min(SALIDA, L / 3) : 0;
// En qué punto está algo que se ve desde a hasta b: {al: cuánto se ve, mov: la entrada, si todavía no terminó}
function momentoDe(o, texto, a, b, t) {
  const k = animaDe(o), L = b - a, s = t - a, d = durEntrada(k, texto, L), f = salidaDe(o, L); return { al: f ? tope((L - s) / f) : 1, mov: d && s < d ? { k, p: tope(s / d) } : null };
}
// Mueve el pincel para una entrada que no depende de las palabras. cx, cy: el centro; paso: cuánto se corre
function moverPincel(x, mov, cx, cy, paso, ancho) {
  const { k, p } = mov, e = frena(p); if (k === 'suave') x.globalAlpha *= p; else x.globalAlpha *= tope(p * 2.2);
  if (k === 'subir') x.translate(0, (1 - e) * paso); else if (k === 'lado') x.translate((e - 1) * ancho, 0);
  else if (k === 'crecer') { const z = .55 + .45 * rebota(p); x.translate(cx, cy); x.scale(z, z); x.translate(-cx, -cy); } else if (k === 'vuelta') { const z = .4 + .6 * e; x.translate(cx, cy); x.rotate((e - 1) * Math.PI); x.scale(z, z); x.translate(-cx, -cy); }
}

/* Para exportar: lo que se mueve al entrar se dibuja cuadro por cuadro, en imágenes recortadas a lo que ocupa.
   dib(x, s): dibuja el estado a los s segundos. c: {x, y, w, h}. Devuelve la capa que entiende armarVideo */
// Son muchas imágenes: cada tanto se le da aire a la pantalla, para que no parezca colgada
let ultAire = 0; const aireya = () => performance.now() - ultAire < 70 ? null : new Promise(ok => setTimeout(() => { ultAire = performance.now(); ok(); }));
async function capaMovida(k, dib, c, W, H, a, b, seg, sal, base, limpiar) {
  const fe = k === 'suave' ? seg : 0; if (fe) seg = 0;
  const x0 = Math.max(0, Math.floor(c.x / 2) * 2), y0 = Math.max(0, Math.floor(c.y / 2) * 2), w = Math.max(2, Math.min(W - x0, Math.ceil((c.x + c.w - x0) / 2) * 2)), h = Math.max(2, Math.min(H - y0, Math.ceil((c.y + c.h - y0) / 2) * 2)); if (x0 >= W || y0 >= H) return null;
  const d = document.createElement('canvas'), x = d.getContext('2d'); d.width = w; d.height = h; const hace = (n, s) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.setTransform(1, 0, 0, 1, -x0, -y0); x.save(); dib(x, s); x.restore(); limpiar.push(n); return A.escribirB64(n, d.toDataURL('image/png').split(',')[1]); };
  await aireya(); if (!seg) return { ruta: hace(base + '.png', 1e9), a, b, x: x0, y: y0, fe, fs: sal };
  const r = seg <= .75 ? 30 : Math.max(12, Math.min(30, Math.round(40 / seg))), n = Math.max(2, Math.ceil(seg * r)); for (let i = 0; i <= n; i++) { await aireya(); hace(`${base}_${String(i).padStart(3, '0')}.png`, i === n ? 1e9 : (i + .4) / r); }
  return { ruta: trabajo(base + '_%03d.png'), r, a, b, x: x0, y: y0, fe: 0, fs: sal };
}
const tiraAnima = (id, v, l = ANIMA) => `<div class="fuentes" id="${id}">${l.map(([k, n]) => `<button data-v="${k}" aria-pressed="${v === k}">${n}</button>`).join('')}</div>`;
// Al elegir una entrada se la muestra enseguida
function mostrarEntrada(a, seg) { if (!E) return; irA(Math.max(0, a)); E.hasta = Math.min(durProyecto(E.pr), a + Math.max(.9, seg + .7)); tocar(); }
