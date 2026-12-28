// Lo que va encima del video: el logo, fotos y otros videos, cada uno con su momento. Y los arreglos del logo: quitarle el fondo, color, contorno.
const AR0 = { fondo: null, tol: 20, borde: true, fino: 0, b: 100, c: 100, s: 100, pinta: null, con: null, gro: 4, som: false };
const capaNueva = (que, mas) => ({ ...que, tam: 22, x: .84, y: .16, op: 100, giro: 0, rec: 'no', zoom: 1, cx: 0, cy: 0, tr: null, a: 0, b: null, anim: 'no', suave: false, ar: { ...AR0 }, ...mas });
const finCapa = (c, d) => Math.min(d, c.b == null ? d : c.b);
const videosEncima = pr => pr.capas.filter(c => c.m).length;
const MAXV = 2; // los teléfonos tienen pocos decodificadores de video

// ---------- quitar el fondo ----------
const mascaras = {}; // nombre de la imagen: {m: Uint8Array de 320x320, ov: el óvalo que mejor le queda, si es redondo}
function pedirMascara(n) { // el modelo mira la imagen y dice qué es dibujo y qué es fondo
  if (mascaras[n]) return Promise.resolve(mascaras[n]); if (pedirMascara[n]) return pedirMascara[n];
  return pedirMascara[n] = (async () => {
    const im = E && E.logos[n]; if (!im) return null; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 320; x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, 320, 320); x.drawImage(im, 0, 0, 320, 320);
    const d = x.getImageData(0, 0, 320, 320).data; let s = ''; const u = new Uint8Array(320 * 320 * 3); for (let i = 0; i < 102400; i++) { u[i * 3] = d[i * 4]; u[i * 3 + 1] = d[i * 4 + 1]; u[i * 3 + 2] = d[i * 4 + 2]; } for (let i = 0; i < u.length; i += 30000) s += String.fromCharCode(...u.subarray(i, i + 30000));
    const a = 'rec' + Date.now() + '.rgb', b = a.replace('.rgb', '.gris'); A.escribirB64(a, btoa(s)); const r = await consultar({ prog: 'leer', args: ['recortar', trabajo(a), trabajo(b)] }), t = r.codigo ? '' : atob(A.leerB64(b)); A.borrar(a); A.borrar(b); delete pedirMascara[n]; if (t.length !== 102400) return null;
    const m = new Uint8Array(102400); for (let i = 0; i < 102400; i++) m[i] = t.charCodeAt(i); return mascaras[n] = { m, ov: ovaloDe(m) };
  })();
}
// ¿El dibujo es un emblema redondo? Entonces conviene cortarlo con un óvalo perfecto
function ovaloDe(m) {
  const X = new Float64Array(320), Y = new Float64Array(320); let n = 0; for (let i = 0; i < 102400; i++) if (m[i] > 127) { X[i % 320]++; Y[i / 320 | 0]++; n++; } if (n < 2500) return null;
  const punta = (h, p) => { let s = 0; for (let i = 0; i < 320; i++) { s += h[i]; if (s >= n * p) return i; } return 319; }, x0 = punta(X, .004), x1 = punta(X, .996), y0 = punta(Y, .004), y1 = punta(Y, .996); let mejor = null;
  for (let e = -2; e <= 6; e++) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + e, ry = (y1 - y0) / 2 + e; let los = 0, uno = 0; for (let y = 0; y < 320; y++) for (let x = 0; x < 320; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, k = m[y * 320 + x] > 127; if (d && k) los++; if (d || k) uno++; } if (!mejor || los / uno > mejor.v) mejor = { v: los / uno, cx: (cx + .5) / 320, cy: (cy + .5) / 320, rx: rx / 320, ry: ry / 320 }; }
  return mejor.v > .93 ? mejor : null;
}
// El borde grueso del modelo se acomoda al dibujo de verdad, mirando los colores (filtro guiado)
function afinar(g, p, w, h, r, eps) {
  const n = w * h, caja = a => { const t = new Float32Array(n), o = new Float32Array(n); for (let y = 0; y < h; y++) { let s = 0; const k = y * w; for (let x = -r; x < w; x++) { if (x + r < w) s += a[k + x + r]; if (x - r - 1 >= 0) s -= a[k + x - r - 1]; if (x >= 0) t[k + x] = s / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1); } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += t[(y + r) * w + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]; if (y >= 0) o[y * w + x] = s / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1); } } return o; };
  const gg = new Float32Array(n), gp = new Float32Array(n); for (let i = 0; i < n; i++) { gg[i] = g[i] * g[i]; gp[i] = g[i] * p[i]; } const mg = caja(g), mp = caja(p), cg = caja(gg), cp = caja(gp), a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = (cp[i] - mg[i] * mp[i]) / (cg[i] - mg[i] * mg[i] + eps); b[i] = mp[i] - a[i] * mg[i]; } const ma = caja(a), mb = caja(b); for (let i = 0; i < n; i++) a[i] = ma[i] * g[i] + mb[i]; return a;
}
function sacarAuto(c, x, ar, ms) {
  const w = c.width, h = c.height, D = x.getImageData(0, 0, w, h), d = D.data, n = w * h, o = ms.ov && !ar.libre ? ms.ov : null;
  if (o) { const cx = o.cx * w, cy = o.cy * h, k = 1 - .012 + ar.fino / 250, rx = o.rx * w * k, ry = o.ry * h * k, m = Math.min(rx, ry); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const q = Math.hypot((i + .5 - cx) / rx, (y + .5 - cy) / ry); d[(y * w + i) * 4 + 3] *= tope((1 - q) * m + .5); } return x.putImageData(D, 0, 0); }
  const t = document.createElement('canvas'), y = t.getContext('2d'), e = document.createElement('canvas'), z = e.getContext('2d'), G = new ImageData(320, 320); for (let i = 0; i < 102400; i++) { G.data[i * 4] = ms.m[i]; G.data[i * 4 + 3] = 255; } e.width = e.height = 320; z.putImageData(G, 0, 0); t.width = w; t.height = h; y.imageSmoothingQuality = 'high'; y.drawImage(e, 0, 0, w, h);
  const M = y.getImageData(0, 0, w, h).data, g = new Float32Array(n), p = new Float32Array(n); for (let i = 0; i < n; i++) { g[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; p[i] = M[i * 4] / 255; }
  const a = afinar(g, p, w, h, Math.max(2, Math.round(Math.max(w, h) / 110)), 2e-4), c0 = .5 - ar.fino / 40, s = .16; for (let i = 0; i < n; i++) { const v = tope((a[i] - c0 + s) / (2 * s)); d[i * 4 + 3] *= v * v * (3 - 2 * v); } x.putImageData(D, 0, 0);
}
const hexa = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, aHexa = l => '#' + l.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
function sacarColor(c, x, ar) { // todo lo que se parece a un color; con "borde", solo lo que se toca con la orilla
  const w = c.width, h = c.height, D = x.getImageData(0, 0, w, h), d = D.data, n = w * h, [r, g, b] = hexa(ar.fondo.c), t = ar.tol * 2.1 + 3, su = 18 + ar.tol * .5, dis = new Float32Array(n); // su: el ancho del borde suave
  for (let i = 0; i < n; i++) { const j = i * 4, u = d[j] - r, v = d[j + 1] - g, z = d[j + 2] - b; dis[i] = Math.sqrt(u * u * .8 + v * v * 1.3 + z * z * .9); }
  let van = null; if (ar.borde) { van = new Uint8Array(n); const pila = new Int32Array(n); let k = 0; const pon = i => { if (!van[i] && (dis[i] < t + su || d[i * 4 + 3] < 8)) { van[i] = 1; pila[k++] = i; } }; for (let i = 0; i < w; i++) { pon(i); pon(n - 1 - i); } for (let y = 0; y < h; y++) { pon(y * w); pon(y * w + w - 1); }
    while (k) { const i = pila[--k]; if (dis[i] >= t && d[i * 4 + 3] >= 8) continue; const X = i % w; if (X) pon(i - 1); if (X < w - 1) pon(i + 1); if (i >= w) pon(i - w); if (i < n - w) pon(i + w); } }
  for (let i = 0; i < n; i++) if (!van || van[i]) { const a = tope((dis[i] - t) / su); if (a < 1) { const j = i * 4; if (a > .02) { d[j] = tope((d[j] - (1 - a) * r) / a, 0, 255); d[j + 1] = tope((d[j + 1] - (1 - a) * g) / a, 0, 255); d[j + 2] = tope((d[j + 2] - (1 - a) * b) / a, 0, 255); } d[j + 3] *= a; } } // de lo que queda a medias se resta el fondo, para que no deje un halo
  x.putImageData(D, 0, 0);
}
// El color que domina la orilla, y si es parejo; o si la imagen ya viene transparente
function orillaDe(im) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), k = 96 / Math.max(im.width, im.height), w = c.width = Math.max(4, Math.round(im.width * k)), h = c.height = Math.max(4, Math.round(im.height * k)); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, l = []; let nada = 0;
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (y < 2 || i < 2 || y >= h - 2 || i >= w - 2) { const j = (y * w + i) * 4; if (d[j + 3] < 40) nada++; else l.push([d[j], d[j + 1], d[j + 2]]); } if (nada > l.length * .3) return { hueca: true, c: '#ffffff', pareja: false };
  const m = [0, 1, 2].map(q => l.map(p => p[q]).sort((a, b) => a - b)[l.length >> 1]), lejos = l.filter(p => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) > 34).length / l.length; return { hueca: false, c: aHexa(m), pareja: lejos < .12 };
}

// Sin el fondo queda aire alrededor: se recorta a lo que se ve, sin que se mueva de lugar en la pantalla. c.tr: el pedazo que se usa, de 0 a 1
const TODA = { x: 0, y: 0, w: 1, h: 1 }, medidaIm = c => { const im = E.logos[c.archivo], t = c.tr || TODA; return im ? [im.width * t.w, im.height * t.h] : null; };
function ajustarCorte(c) {
  const im = E.logos[c.archivo]; if (!im) return; let n = TODA; if (c.ar.fondo) { const q = arreglar(im, { archivo: c.archivo, ar: { ...AR0, fondo: c.ar.fondo, tol: c.ar.tol, borde: c.ar.borde, fino: c.ar.fino, libre: c.ar.libre }, rec: 'no' }, 420).c, w = q.width, h = q.height, d = q.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 - x0 > 5 && y1 - y0 > 5) { x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w, x1 + 3); y1 = Math.min(h, y1 + 3); n = { x: x0 / w, y: y0 / h, w: (x1 - x0) / w, h: (y1 - y0) / h }; } }
  const v = c.tr || TODA, A1 = c.tam / 100 * SW / v.w, B1 = A1 * im.height / im.width, dx = (n.x + n.w / 2 - v.x - v.w / 2) * A1, dy = (n.y + n.h / 2 - v.y - v.h / 2) * B1, g = c.giro * Math.PI / 180; c.x += (dx * Math.cos(g) - dy * Math.sin(g)) / SW; c.y += (dx * Math.sin(g) + dy * Math.cos(g)) / SH; c.tam = tope(+(A1 * n.w / SW * 100).toFixed(2), 3, 100); c.tr = n === TODA ? null : n;
}

// ---------- la imagen con sus arreglos puestos ----------
const hechas = new Map();
function arreglar(im, c, lado) { // -> {c: lienzo, w, h: lo que mide la imagen, m: margen que se agregó alrededor para el contorno y la sombra}
  const ar = c.ar, k = Math.min(1, lado / Math.max(im.width, im.height)); let w = Math.max(2, Math.round(im.width * k)), h = Math.max(2, Math.round(im.height * k)), a = document.createElement('canvas'), x = a.getContext('2d', { willReadFrequently: true }); a.width = w; a.height = h; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
  if (ar.fondo && ar.fondo.k === 'auto' && mascaras[c.archivo]) sacarAuto(a, x, ar, mascaras[c.archivo]); else if (ar.fondo && ar.fondo.k === 'color') sacarColor(a, x, ar);
  let z = a; if (c.tr) { const t = c.tr, X = Math.round(t.x * w), Y = Math.round(t.y * h), f = document.createElement('canvas'); f.width = Math.max(2, Math.min(w - X, Math.round(t.w * w))); f.height = Math.max(2, Math.min(h - Y, Math.round(t.h * h))); f.getContext('2d').drawImage(a, -X, -Y); z = f; w = f.width; h = f.height; }
  if (ar.b !== 100 || ar.c !== 100 || ar.s !== 100) { const f = document.createElement('canvas'), y = f.getContext('2d'); f.width = w; f.height = h; y.filter = cssColor(ar); y.drawImage(z, 0, 0); z = f; }
  if (ar.pinta) { const y = z.getContext('2d'); y.filter = 'none'; y.globalCompositeOperation = 'source-in'; y.fillStyle = ar.pinta; y.fillRect(0, 0, w, h); y.globalCompositeOperation = 'source-over'; }
  let W = w, H = h; if (c.rec !== 'no') { const f = document.createElement('canvas'), y = f.getContext('2d'); if (c.rec === 'circulo') W = H = Math.max(2, Math.round(Math.min(w, h) / c.zoom)); else { W = Math.max(2, Math.round(w / c.zoom)); H = Math.max(2, Math.round(h / c.zoom)); } f.width = W; f.height = H; formaCapa(y, c.rec, W, H); y.clip(); const p = corteCapa(c, w, h, W, H); y.drawImage(z, -p.x, -p.y); z = f; }
  const g = ar.con ? Math.max(1, Math.max(W, H) * ar.gro / 200) : 0, som = ar.som ? Math.max(W, H) * .045 : 0, m = Math.ceil(g + som * 2.2 + (g || som ? 2 : 0)); if (!m) return { c: z, w: W, h: H, m: 0 };
  const f = document.createElement('canvas'), y = f.getContext('2d'); f.width = W + m * 2; f.height = H + m * 2; let base = z;
  if (g) { const s = document.createElement('canvas'), q = s.getContext('2d'); s.width = W; s.height = H; q.drawImage(z, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = ar.con; q.fillRect(0, 0, W, H); const j = document.createElement('canvas'), r = j.getContext('2d'); j.width = f.width; j.height = f.height; for (const e of g > 6 ? [1, .62, .3] : [1, .5]) for (let i = 0; i < 28; i++) r.drawImage(s, m + Math.cos(i / 28 * 6.2832) * g * e, m + Math.sin(i / 28 * 6.2832) * g * e); r.drawImage(z, m, m); base = j; }
  if (som) { y.shadowColor = 'rgba(0,0,0,.62)'; y.shadowBlur = som; y.shadowOffsetY = som * .35; } if (base === z) y.drawImage(z, m, m); else y.drawImage(base, 0, 0); return { c: f, w: W, h: H, m };
}
function formaCapa(x, rec, w, h) { x.beginPath(); if (rec === 'circulo') x.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 6.2832); else x.roundRect(0, 0, w, h, rec === 'redonda' ? Math.min(w, h) * .14 : 0); }
const corteCapa = (c, w, h, W, H) => ({ x: (w - W) / 2 * (1 + tope(c.cx, -1, 1)), y: (h - H) / 2 * (1 + tope(c.cy, -1, 1)) }); // qué pedazo queda adentro de la forma
function hecha(c, lado) {
  const im = E.logos[c.archivo]; if (!im) return null; const k = JSON.stringify([c.archivo, lado, c.ar, c.tr, c.rec, c.rec === 'no' ? 0 : [c.zoom, c.cx, c.cy], mascaras[c.archivo] ? 1 : 0]); let r = hechas.get(k);
  if (!r) { r = arreglar(im, c, lado); hechas.set(k, r); if (hechas.size > 14) hechas.delete(hechas.keys().next().value); } return r;
}
const faltaMascara = pr => pr.capas.filter(c => c.archivo && c.ar.fondo && c.ar.fondo.k === 'auto' && !mascaras[c.archivo]);
async function cargarMascaras(pr) { for (const c of faltaMascara(pr)) await pedirMascara(c.archivo); }

// ---------- dibujar ----------
function medidaCapa(c, W) { // ancho y alto finales
  let w, h; if (c.m) { const v = E.medios[c.m].datos.video; w = v.w; h = v.h; if (c.rec === 'circulo') w = h = 1; } else { const q = medidaIm(c); if (!q) return null; [w, h] = q; if (c.rec === 'circulo') w = h = 1; } const a = W * c.tam / 100; return [a, a * h / w];
}
function cajaCapa(c, W, H) { const q = medidaCapa(c, W); if (!q) return null; const g = c.giro * Math.PI / 180, s = Math.abs(Math.sin(g)), k = Math.abs(Math.cos(g)), w = q[0] * k + q[1] * s, h = q[0] * s + q[1] * k; return { x: c.x * W - w / 2, y: c.y * H - h / 2, w, h }; }
function dibujarCapa(x, c, W, H, mov, al = 1, lado = 900) {
  const q = medidaCapa(c, W); if (!q) return null; const [w, h] = q, cx = c.x * W, cy = c.y * H; x.save(); x.globalAlpha *= c.op / 100 * al; if (mov) moverPincel(x, mov, cx, cy, h * .5, w * .8); x.translate(cx, cy); x.rotate(c.giro * Math.PI / 180);
  if (c.m) { const v = capasV[c.m]; if (v && v.readyState >= 2 && v.videoWidth) { x.translate(-w / 2, -h / 2); if (c.rec !== 'no') { formaCapa(x, c.rec, w, h); x.clip(); } const k = (c.rec === 'circulo' ? Math.max(w / v.videoWidth, h / v.videoHeight) : w / v.videoWidth) * c.zoom, A1 = v.videoWidth * k, B1 = v.videoHeight * k, p = corteCapa(c, A1, B1, w, h); if (colorLut(c.ar)) x.filter = cssColor(c.ar); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.drawImage(v, -p.x, -p.y, A1, B1); } }
  else { const r = hecha(c, lado); if (r) { const k = w / r.w; x.imageSmoothingQuality = 'high'; x.drawImage(r.c, -w / 2 - r.m * k, -h / 2 - r.m * k, r.c.width * k, r.c.height * k); } }
  x.restore(); return cajaCapa(c, W, H);
}
function verImagenes(x, W, H, k, marco) { // las que se ven ahora, en la vista del editor
  const d = durProyecto(E.pr); E.pr.capas.forEach((c, i) => {
    const b = finCapa(c, d), abierta = E.panel === 'capa:' + i; if ((E.t < c.a - .01 || E.t > b) && !(abierta && !E.suena)) return; const q = E.suena ? momentoDe(c, '', c.a, b, E.t) : { al: 1, mov: null }, m = medidaCapa(c, W), r = dibujarCapa(x, c, W, H, q.mov, q.al, m ? tope(Math.ceil(Math.max(...m) * (c.rec === 'no' ? 1.15 : c.zoom * 1.5) / 160) * 160, 320, 1000) : 320); if (r) { cajas.push({ r, k, que: c, tipo: 'capa', i }); if (abierta && !E.suena) marco(r); }
  });
}
// Los videos de encima se reproducen aparte y se dibujan en el mismo lienzo
const capasV = {};
function videoDe(c) { const f = E.medios[c.m]; let v = capasV[c.m]; if (!v) { v = capasV[c.m] = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.onseeked = v.onloadeddata = () => { const ve = () => { if (E && !E.suena && capasV[c.m] === v) verCapas(); }; ve(); for (const ms of [90, 260, 700]) setTimeout(ve, ms); }; } /* Android avisa antes de tener el cuadro pintado: se mira de nuevo un ratito después */ if (f.vista && v.de !== f.vista) { v.de = f.vista; v.src = f.vista; } return v; }
function moverVideos() { // los lleva al instante E.t; devuelve si hay alguno en pantalla
  let hay = false; const usan = new Set(), d = durProyecto(E.pr); for (const c of E.pr.capas) { if (!c.m || !E.medios[c.m]) continue; usan.add(c.m); const v = videoDe(c), si = E.t >= c.a && E.t < finCapa(c, d), t = Math.min(E.medios[c.m].datos.dur - .05, (c.desde || 0) + Math.max(0, E.t - c.a)); if (!v.de) continue; hay = hay || si; v.volume = tope(c.vol / 100); v.muted = !c.vol;
    if (E.suena && si) { const ya = performance.now(); if (v.paused && t < E.medios[c.m].datos.dur - .1) v.play().catch(() => { }); if (Math.abs(v.currentTime - t) > .3 && !v.seeking && ya - (v.corrio || -1e5) > 2200) { v.corrio = ya; v.currentTime = t + .12; } } /* si el teléfono viene lento, corregirlo a cada rato lo atrasa más */ else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - t) > .06 && !v.seeking) v.currentTime = t; } }
  for (const m in capasV) if (!usan.has(m)) soltarCapaV(m); return hay;
}
function soltarCapaV(m) { const v = capasV[m]; delete capasV[m]; if (v) { v.onseeked = v.onloadeddata = null; v.pause(); v.removeAttribute('src'); v.load(); } }
const soltarCapasV = () => { for (const m in capasV) soltarCapaV(m); };

// ---------- agregar ----------
function hojaCapas() {
  const l = E.pr.capas, fila = (k, t, n, i) => `<button class="op" data-q="${k}">${svg(i, 26)}<span style="flex:1"><b>${t}</b><span class="nota">${n}</span></span></button>`;
  abrirHoja(`<h2>Encima del video</h2>${l.length ? `<div class="puestas">${l.map((c, i) => `<button data-c="${i}" aria-label="${esc(nombreCapa(c))}"><span class="tapa" style="${tapaCapa(c)}"></span><b>${esc(nombreCapa(c))}</b></button>`).join('')}</div>` : ''}<div style="margin-top:8px">${fila('img', 'Un logo o una foto', 'Le podés borrar el fondo, cambiar el color y recortarla.', HERR.capas[1])}${fila('vid', 'Otro video', 'Chiquito, en una esquina o donde quieras.', '<rect x="3" y="5" width="18" height="14" rx="3"/><rect x="12" y="11.5" width="6.5" height="5" rx="1"/>')}</div>`, b => {
    if (b.dataset.c) { cerrarHoja(); const c = E.pr.capas[+b.dataset.c]; if (E.t < c.a || E.t > finCapa(c, durProyecto(E.pr))) irA(c.a + .01); return abrirPanel('capa:' + b.dataset.c); } if (!b.dataset.q) return; cerrarHoja(); toque(); if (b.dataset.q === 'img') pedirLogo(); else pedirVideoEncima();
  });
}
const nombreCapa = c => c.m ? E.medios[c.m].nombre : c.nombre || 'Imagen', tapaCapa = c => `background-size:contain;background-image:url(${c.m ? E.medios[c.m].mini || '' : imagenProy(c.archivo)})`;
let solapa = 'tam';
const llegaLogo = (im, d) => {
  if (!E) return; tomarImagen(im, d); const o = orillaDe(im), alta = im.height > im.width * 1.15; cambiar(pr => pr.capas.push(capaNueva({ archivo: d.archivo }, { tam: alta ? 18 : 24, ...(alta ? { y: .24 } : {}) }))); solapa = o.hueca ? 'tam' : 'fondo'; abrirPanel('capa:' + (E.pr.capas.length - 1));
}, pedirLogo = () => pedirImagen('logo', llegaLogo);
const pedirVideoEncima = () => { if (videosEncima(E.pr) >= MAXV) return cartel('Se pueden poner hasta dos videos encima'); pedir('uno', 'capav', (f, q) => {
  if (!E || q === 'cambio') return; if (q === 'nuevo') return preparando('Cargando el video'); if (!f.datos || !f.datos.video) { preparando(''); return cartel(f.error || 'Ese archivo no tiene imagen'); } adoptar(f); E.medios[f.id] = f; const d = durProyecto(E.pr), a = Math.min(E.t, Math.max(0, d - 1));
  cambiar(pr => pr.capas.push(capaNueva({ m: f.id }, { tam: f.datos.video.h > f.datos.video.w ? 16 : 34, x: .8, y: f.datos.video.h > f.datos.video.w ? .3 : .22, a, b: Math.min(d, a + f.datos.dur), desde: 0, vol: 0, rec: 'redonda', anim: 'suave', suave: true }))); solapa = 'tam'; abrirPanel('capa:' + (E.pr.capas.length - 1)); hacerVisible(f).then(() => { preparando(''); if (E) { moverVideos(); verCapas(); } }); }); };

// ---------- el panel ----------
const SOLAPAS = c => ['tam', 'fondo', 'color', 'borde', 'cuando'].filter(k => !c.m || k !== 'fondo' && k !== 'borde').map(k => [k, ...SOLAPA[k]]), SOLAPA = {
  tam: ['Tamaño', '<path d="M4 9V4h5M20 15v5h-5M4 4l6.5 6.5M20 20l-6.5-6.5"/>'], fondo: ['Borrar fondo', '<path d="m9 19-5-5a1.8 1.8 0 0 1 0-2.6L11.4 4a1.8 1.8 0 0 1 2.6 0l5 5a1.8 1.8 0 0 1 0 2.6L11.6 19zM7.6 7.8l7.6 7.6M9 19.5h11"/>'],
  color: ['Brillo y color', '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>'], borde: ['Borde', '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><rect x="8" y="8" width="8" height="8" rx="2"/>'], cuando: ['Tiempo', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>']
};
const tonosCon = (id, v, n) => `<div class="tonos" id="${id}"><button data-v="" class="nada" aria-pressed="${!v}" aria-label="${n}"></button>${TONOS.map(c => `<button data-v="${c}" aria-pressed="${v === c}" aria-label="Color ${c}" style="background:${c}"></button>`).join('')}</div>`;
const LISTOS_AR = [['asi', 'Original', { b: 100, c: 100, s: 100, pinta: null, con: null, som: false }], ['osc', 'Para fondo oscuro', { b: 112, c: 104, s: 105, pinta: null, con: '#ffffff', gro: 3, som: false }], ['cla', 'Para fondo claro', { b: 96, c: 114, s: 108, pinta: null, con: null, som: true }], ['bla', 'Todo blanco', { b: 100, c: 100, s: 100, pinta: '#ffffff', con: null, som: false }], ['neg', 'Todo negro', { b: 100, c: 100, s: 100, pinta: '#0b0f16', con: null, som: false }]];
const esListo = (ar, l) => Object.keys(l).every(k => k === 'gro' || ar[k] === l[k]), signo = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), grados = v => signo(v) + '°';
function panelCapa(i) {
  const c = E.pr.capas[i], ar = c.ar, d = durProyecto(E.pr), u = v => hora(v, true), S = SOLAPAS(c); if (!S.some(s => s[0] === solapa)) solapa = 'tam'; let h = cabezaP(c.m ? 'Video encima' : 'Logo o foto', true) + `<div class="solapas" id="c-sol">${S.map(([k, n, i]) => `<button data-v="${k}" aria-pressed="${k === solapa}">${svg(i, 21)}${n}</button>`).join('')}</div>`;
  if (solapa === 'tam') h += barra('c-tam', 'Tamaño', 4, 100, 1, c.tam, v => pc(Math.round(v))) + barra('c-gi', 'Girar', -180, 180, 1, c.giro, grados) + (c.m ? barra('c-vol', 'Volumen', 0, 100, 5, c.vol, pc) : '') + '<p class="rot">Forma</p>' + grupo('c-rec', [['no', 'Normal'], ['redonda', 'Puntas redondas'], ['circulo', 'Círculo']], c.rec) + (c.rec !== 'no' ? barra('c-zo', 'Acercar', 100, 300, 2, Math.round(c.zoom * 100), pc) + barra('c-cx', 'Mover a los costados', -100, 100, 2, Math.round(c.cx * 100), signo) + barra('c-cy', 'Mover arriba o abajo', -100, 100, 2, Math.round(c.cy * 100), signo) : '') + '<p class="nota">Arrastralo sobre el video para ubicarlo.</p>';
  else if (solapa === 'fondo') {
    const f = ar.fondo, ms = mascaras[c.archivo]; h += `<div class="fmts tres dobles" id="c-fon">${[['no', 'Original', 'Sin borrar nada'], ['auto', 'Borrar fondo', 'Lo hace solo'], ['color', 'Borrar un color', 'El que elijas']].map(([k, n, q]) => `<button data-v="${k}" aria-pressed="${(f ? f.k : 'no') === k}"><b>${n}</b><span>${q}</span></button>`).join('')}</div>`;
    if (f && f.k === 'auto') h += (ms && ms.ov ? llave('c-ov', 'Dejarlo bien redondo', 'Para logos en forma de círculo.', !ar.libre) : '') + barra('c-fi', 'Retocar la orilla', -15, 15, 1, ar.fino, signo, ['Borrar más', 'Borrar menos']) + '<p class="nota">¿Quedó fondo? Llevala a la izquierda. ¿Le falta un pedazo? A la derecha.</p>';
    else if (f) h += `<div class="quita"><i style="background:${f.c}"></i><span class="nota">${E.gotero ? 'Tocá en la imagen el color que querés borrar.' : 'Se borra este color.'}</span><button class="chico" id="c-got">${E.gotero ? 'Cancelar' : 'Elegir otro'}</button></div><div class="dos" id="c-bn"><button data-v="#ffffff" aria-pressed="${f.c === '#ffffff'}">Blanco</button><button data-v="#000000" aria-pressed="${f.c === '#000000'}">Negro</button></div>` + barra('c-to', 'Cuánto borrar', 1, 100, 1, ar.tol, pc, ['Poco', 'Mucho']) + llave('c-bo', 'No tocar lo de adentro', 'Borra solo por afuera del dibujo.', ar.borde);
  } else if (solapa === 'color') h += (c.m ? '' : `<div class="fuentes" id="c-lis">${LISTOS_AR.map(([k, n, l]) => `<button data-v="${k}" aria-pressed="${esListo(ar, l)}">${n}</button>`).join('')}</div>`) + barra('c-b', 'Brillo', 40, 200, 1, ar.b, pc, OSCURO) + barra('c-c', 'Contraste', 40, 200, 1, ar.c, pc, SUAVE) + barra('c-s', 'Color', 0, 220, 1, ar.s, pc, GRIS) + barra('c-op', 'Opacidad', 10, 100, 5, c.op, pc, TRANSP) + (c.m ? '' : '<p class="rot">Pintar todo de un color</p>' + tonosCon('c-pin', ar.pinta, 'Sin pintar') + (ar.pinta && !ar.fondo && !orillaDe(E.logos[c.archivo]).hueca ? '<p class="aviso" style="margin-top:8px">Primero borrale el fondo: si no, se pinta todo el rectángulo.</p>' : ''));
  else if (solapa === 'borde') h += '<p class="rot">Borde de color</p>' + tonosCon('c-con', ar.con, 'Sin borde') + (ar.con ? barra('c-gro', 'Grosor', 1, 16, 1, ar.gro, v => String(v), ['Fino', 'Grueso']) : '') + llave('c-som', 'Sombra', 'Lo despega del fondo.', ar.som);
  else h += llave('c-todo', 'Durante todo el video', '', !c.a && c.b == null) + (!c.a && c.b == null ? '' : barra('c-a', 'Aparece', 0, Math.max(.5, d - .5), .1, Math.min(c.a, d - .5), u) + barra('c-z', 'Se va', .5, d, .1, finCapa(c, d), u)) + '<p class="rot">Cómo entra</p>' + tiraAnima('c-ani', c.anim, c.m ? ANIMA_IMG.slice(0, 2) : ANIMA_IMG) + llave('c-sua', 'Se va de a poco', '', c.suave);
  return h;
}
function alPanelCapa(i) {
  const c = E.pr.capas[i], d = durProyecto(E.pr), u = v => hora(v, true), si = (id, f, fn) => { if ($(id)) deslizar(id, f, fn); }; let t = 0; const ya = () => { if (!t) t = requestAnimationFrame(() => { t = 0; if (E) verCapas(); }); };
  si('c-tam', pc, v => { c.tam = v; ya(); }); si('c-op', pc, v => { c.op = v; ya(); }); si('c-gi', grados, v => { c.giro = Math.abs(v) < 4 ? 0 : v; ya(); }); si('c-vol', pc, v => { c.vol = v; moverVideos(); }); si('c-zo', pc, v => { c.zoom = v / 100; ya(); }); si('c-cx', signo, v => { c.cx = v / 100; ya(); }); si('c-cy', signo, v => { c.cy = v / 100; ya(); });
  si('c-fi', signo, v => { c.ar.fino = v; ya(); }); si('c-to', pc, v => { c.ar.tol = v; ya(); }); for (const id of ['c-fi', 'c-to']) if ($(id)) { const f = $(id).onchange; $(id).onchange = () => { f(); ajustarCorte(c); verCapas(); }; } si('c-b', pc, v => { c.ar.b = v; ya(); }); si('c-c', pc, v => { c.ar.c = v; ya(); }); si('c-s', pc, v => { c.ar.s = v; ya(); }); si('c-gro', v => String(v), v => { c.ar.gro = v; ya(); });
  si('c-a', u, v => { const b = finCapa(c, d); c.a = Math.min(v, d - .5); if (c.b == null) c.b = d; if (b < c.a + .5) c.b = Math.min(d, c.a + .5); irA(c.a + .01); }); si('c-z', u, v => { c.b = Math.max(v, c.a + .5); irA(c.b - .05); });
}
async function tocarCapa(i, b, g, v) { // los botones del panel; devuelve si hay que redibujarlo
  const c = E.pr.capas[i], pon = fn => cambiar(pr => fn(pr.capas[i], pr.capas[i].ar)); if (g === 'c-sol') { solapa = v; E.gotero = false; $('panel-ed').scrollTop = 0; return true; } if (g === 'c-rec') { pon(q => { q.rec = v; }); return true; }
  if (g === 'c-fon') {
    E.gotero = false; if (v === 'color') { pon((q, ar) => { const o = orillaDe(E.logos[q.archivo]); ar.fondo = { k: 'color', c: o.hueca ? '#ffffff' : o.c }; ajustarCorte(q); }); return true; } if (v === 'no') { pon((q, ar) => { ar.fondo = null; ajustarCorte(q); }); return true; }
    preparando('Borrando el fondo'); const m = await pedirMascara(c.archivo); preparando(''); if (!E || E.pr.capas[i] !== c) return false; if (!m) { cartel('No se pudo borrar el fondo. Probá Borrar un color'); return false; } pon((q, ar) => { ar.fondo = { k: 'auto' }; ar.fino = 0; ajustarCorte(q); }); return true;
  }
  if (b.id === 'c-got') { E.gotero = !E.gotero; return true; } if (g === 'c-bn') { E.gotero = false; pon((q, ar) => { ar.fondo.c = v; ajustarCorte(q); }); return true; } if (b.id === 'c-bo') { pon((q, ar) => { ar.borde = !ar.borde; ajustarCorte(q); }); return true; } if (b.id === 'c-ov') { pon((q, ar) => { ar.libre = !ar.libre; ajustarCorte(q); }); return true; }
  if (g === 'c-lis') { pon((q, ar) => Object.assign(ar, LISTOS_AR.find(l => l[0] === v)[2])); return true; } if (g === 'c-pin') { pon((q, ar) => { ar.pinta = v || null; }); return true; } if (g === 'c-con') { pon((q, ar) => { ar.con = v || null; }); return true; } if (b.id === 'c-som') { pon((q, ar) => { ar.som = !ar.som; }); return true; }
  if (b.id === 'c-todo') { const d = durProyecto(E.pr); pon(q => { if (!q.a && q.b == null) { q.a = Math.min(E.t, Math.max(0, d - 1)); q.b = Math.min(d, q.a + Math.max(4, d / 4)); } else { q.a = 0; q.b = null; } }); return true; } if (b.id === 'c-sua') { pon(q => { q.suave = !q.suave; }); return true; }
  if (g === 'c-ani') { pon(q => { q.anim = v; }); const q = E.pr.capas[i]; mostrarEntrada(q.a - .3, durEntrada(v, '', 9) + .3); return true; } return false;
}
function gotear(px, py) { // el color que se tocó en la escena, buscado en la imagen original
  const i = +E.panel.slice(5), c = E.pr.capas[i], im = c && E.logos[c.archivo]; E.gotero = false; if (!im) return; const W = SW, H = SH, [w, h] = medidaCapa(c, W), g = -c.giro * Math.PI / 180, dx = px - c.x * W, dy = py - c.y * H; let u = (dx * Math.cos(g) - dy * Math.sin(g)) / w + .5, v = (dx * Math.sin(g) + dy * Math.cos(g)) / h + .5;
  const [iw, ih] = medidaIm(c), t = c.tr || TODA; if (c.rec !== 'no') { const A1 = c.rec === 'circulo' ? Math.min(iw, ih) / c.zoom : iw / c.zoom, B1 = c.rec === 'circulo' ? A1 : ih / c.zoom, p = corteCapa(c, iw, ih, A1, B1); u = (p.x + u * A1) / iw; v = (p.y + v * B1) / ih; } u = t.x + u * t.w; v = t.y + v * t.h;
  if (u < 0 || v < 0 || u > 1 || v > 1) { cartel('Tocá adentro del logo'); E.gotero = true; return; } const q = document.createElement('canvas'), x = q.getContext('2d'); q.width = q.height = 5; x.drawImage(im, u * im.width - 2.5, v * im.height - 2.5, 5, 5, 0, 0, 5, 5); const d = x.getImageData(0, 0, 5, 5).data, s = [0, 0, 0]; for (let k = 0; k < 25; k++) for (let j = 0; j < 3; j++) s[j] += d[k * 4 + j] / 25;
  toque(); const o = orillaDe(im), q0 = hexa(o.c), adentro = !o.hueca && Math.hypot(q0[0] - s[0], q0[1] - s[1], q0[2] - s[2]) > 60; cambiar(pr => { const q = pr.capas[i]; q.ar.fondo = { k: 'color', c: aHexa(s) }; if (adentro) q.ar.borde = false; ajustarCorte(q); }); // si tocó un color de adentro, no tiene sentido buscarlo solo en la orilla abrirPanel('capa:' + i);
}

// ---------- para el video final ----------
async function capasImagen(pr, W, H, dur, id, limpiar) {
  const hace = async (c, i) => {
    const a = Math.max(0, c.a), b = finCapa(c, dur); if (b - a < .05) return null; const q = medidaCapa(c, W); if (!q) return null; const lado = Math.min(2200, Math.max(700, Math.ceil(Math.max(...q) * 1.15 * (c.rec === 'no' ? 1 : c.zoom * 1.6)))), L = b - a, base = `capa${i}_${id}`;
    if (c.m) { // un video: la forma y la opacidad van en una máscara
      const v = E.medios[c.m].datos.video, w = par(q[0]), h = par(q[1]); let masc = null; if (c.rec !== 'no' || c.op < 100) { const m = document.createElement('canvas'), x = m.getContext('2d'); m.width = w; m.height = h; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); const g = Math.round(c.op * 2.55); x.fillStyle = `rgb(${g},${g},${g})`; formaCapa(x, c.rec, w, h); x.fill(); const n = base + '_m.png'; limpiar.push(n); masc = A.escribirB64(n, m.toDataURL('image/png').split(',')[1]); }
      const k = (c.rec === 'circulo' ? Math.max(w / v.w, h / v.h) : w / v.w) * c.zoom, A1 = Math.max(w, par(v.w * k)), B1 = Math.max(h, par(v.h * k)), p = corteCapa(c, A1, B1, w, h); return { vid: c.m, desde: c.desde || 0, a, b, w, h, A1, B1, px: Math.round(p.x), py: Math.round(p.y), cx: c.x * W, cy: c.y * H, giro: c.giro, masc, lut: colorLut(c.ar), vol: c.vol / 100, fe: c.anim === 'no' ? 0 : Math.min(.4, L / 3), fs: salidaDe(c, L) };
    }
    const r = cajaCapa(c, W, H), g = Math.max(r.w, r.h) * (c.anim === 'crecer' || c.anim === 'vuelta' ? .42 : c.anim === 'subir' ? .3 : c.anim === 'lado' ? .85 : 0) + Math.max(...q) * (c.ar.con || c.ar.som ? .16 : 0) + 4, seg = durEntrada(c.anim, '', L);
    return capaMovida(c.anim, (x, s) => dibujarCapa(x, c, W, H, s < seg ? { k: c.anim, p: tope(s / seg) } : null, 1, lado), { x: r.x - g, y: r.y - g, w: r.w + g * 2, h: r.h + g * 2 }, W, H, a, b, seg, salidaDe(c, L), base, limpiar);
  }, r = []; for (let i = 0; i < pr.capas.length; i++) { const q = await hace(pr.capas[i], i); if (q) r.push(q); } return r;
}
