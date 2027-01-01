// Lo que comparten todas las pantallas: avisos del teléfono, navegación, colores, fondo y archivos.
// Lo que les falta a los navegadores internos más viejos
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
const $ = i => document.getElementById(i);
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const A = window.Android;
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const guardado = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const REPO = 'atanaciokarinnahuel-maker/convertidor-';
const svg = (d, t = 22) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24">${d}</svg>`;
const IC = {
  tijera: svg('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>', 17),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>', 20), comp: svg('<path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>', 20),
  audio: svg('<path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/>', 30), video: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10.5 9.5 4.5 2.5-4.5 2.5z"/>', 28),
  tocar: svg('<path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/>', 28), pausa: svg('<rect x="6" y="5" width="4.4" height="14" rx="1.4"/><rect x="13.6" y="5" width="4.4" height="14" rx="1.4"/>', 28),
  borrar: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 20)
};
let vista = 'inicio', arranque = {}, avance = 0, pedidos = {}, turno = 0;

// ---------- utilidades ----------
const peso = b => b < 0 || b == null ? '' : b < 1e6 ? Math.max(1, Math.round(b / 1e3)) + ' KB' : b < 1e9 ? (b / 1e6).toFixed(b < 1e7 ? 1 : 0).replace('.', ',') + ' MB' : (b / 1e9).toFixed(2).replace('.', ',') + ' GB';
const horaFina = s => { s = Math.max(0, s); const c = Math.floor(s * 100 + .5), m = Math.floor(c / 6000), h = Math.floor(m / 60), r = c % 6000; return (h ? h + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(Math.floor(r / 100)).padStart(2, '0') + ',' + String(r % 100).padStart(2, '0'); };
function hora(s, dec) {
  s = Math.max(0, s); if (!dec) s = Math.round(s); else s = Math.round(s * 10) / 10;
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s - h * 3600 - m * 60;
  const ss = (dec && Math.abs(r % 1) > .01 ? r.toFixed(1).replace('.', ',') : String(Math.round(r)));
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + (r < 9.95 ? '0' : '') + ss;
}
function deHora(t) {
  const p = t.trim().replace(',', '.').split(':').map(Number);
  return p.length && p.every(x => isFinite(x) && x >= 0) ? p.reduce((a, b) => a * 60 + b, 0) : null;
}
const sinExt = n => n.replace(/\.[^.\/]{1,5}$/, '');
const limpio = n => (sinExt(n).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() || 'archivo').slice(0, 110);
let cartelT; function cartel(t) { const c = $('cartel'); c.textContent = t; c.classList.add('ver'); clearTimeout(cartelT); cartelT = setTimeout(() => c.classList.remove('ver'), 2800); }
// args: lista para ffmpeg o {prog, args}. atar recibe la ficha, para poder cortarlo con A.dejarConsulta
function consultar(args, atar) { return new Promise(ok => { const k = 'q' + (++turno); if (atar) atar(k); pedidos[k] = ok; A.consultar(k, JSON.stringify(args)); }); }
const trabajo = n => arranque.trabajo + '/' + n;
const enWeb = n => '/trabajo/' + n;
function b64(n) { const t = A.leerB64(n); return t ? 'data:image/' + (n.endsWith('png') ? 'png' : 'jpeg') + ';base64,' + t : ''; }
function verError(t) { $('det-t').textContent = (arranque.telefono || '') + ', Convertidor ' + (arranque.version || '') + '\n\n' + t; $('detalle').hidden = false; }
const marcar = (id, v) => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v)));
const grupo = (id, lista, v) => `<div class="dos" id="${id}">${lista.map(([k, n]) => `<button data-v="${k}" aria-pressed="${k === String(v)}">${n}</button>`).join('')}</div>`;
const llave = (id, t, n, si) => `<button class="op" id="${id}" role="switch" aria-checked="${!!si}"><span><b>${t}</b>${n ? `<span class="nota">${n}</span>` : ''}</span><i class="llave"></i></button>`;
function relleno(r) { r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); }
// Las barras se mueven corriendo el dedo de costado, desde donde lo apoyes. Si va para arriba o para abajo se desliza la pantalla y la barra ni se entera. Un toque al costado la mueve de a un paso.
{
  let d = null, rollo = 0; addEventListener('scroll', () => { rollo = performance.now(); }, true);
  const pone = (r, v) => { const de = r.value; r.value = v; if (r.value !== de) r.dispatchEvent(new Event('input', { bubbles: true })); };
  addEventListener('pointerdown', e => { const w = e.target.closest && e.target.closest('.desl'), r = w && w.querySelector('input'); d = null; if (!r || r.disabled || !e.isPrimary) return; d = { w, r, id: e.pointerId, x: e.clientX, y: e.clientY, v: +r.value, v0: r.value, va: false, t: performance.now(), quieta: performance.now() - rollo > 250 }; });
  const sigue = e => { // lleva la barra hasta donde está el dedo
    if (!d || e.pointerId !== d.id) return; const { r, w } = d, dx = e.clientX - d.x, dy = e.clientY - d.y, a = +r.min, b = +r.max;
    if (!d.va) { if (Math.abs(dy) > 9 && Math.abs(dy) * 1.4 > Math.abs(dx)) { d = null; return; } if (Math.abs(dx) < 11) return; d.va = true; d.x += Math.sign(dx) * 11; try { w.setPointerCapture(e.pointerId); } catch (x) { } w.classList.add('va'); }
    let v = d.v + (e.clientX - d.x) / Math.max(60, w.clientWidth - 28) * (b - a); if (v < a || v > b) { d.v = v = Math.max(a, Math.min(b, v)); d.x = e.clientX; } pone(r, v);
  };
  addEventListener('pointermove', sigue);
  const fin = (e, corta) => {
    if (!d || e.pointerId !== d.id) return; if (d.va && !corta) sigue(e); const { r, w, va, v0, t, quieta } = d, lejos = Math.hypot(e.clientX - d.x, e.clientY - d.y); d = null; w.classList.remove('va'); if (va) { if (corta) pone(r, v0); r.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (corta || !quieta || lejos > 9 || performance.now() - t > 400) return; const c = r.getBoundingClientRect(), k = (r.value - r.min) / (r.max - r.min), x = e.clientX - (c.left + 14 + k * (c.width - 28)); if (Math.abs(x) < 24) return; pone(r, +r.value + Math.sign(x) * (+r.step || 1)); r.dispatchEvent(new Event('change', { bubbles: true }));
  };
  addEventListener('pointerup', e => fin(e)); addEventListener('pointercancel', e => fin(e, true));
}
const toque = () => { try { A.toque(); } catch (e) { } };
const letras = () => document.fonts.load('800 40px Titulos');

// Hoja que sube desde abajo
function abrirHoja(html, alTocar) {
  $('cartel').classList.remove('ver'); $('hoja-c').innerHTML = html; $('hoja').hidden = false;
  $('hoja-c').onclick = e => { const b = e.target.closest('button'); if (b) alTocar(b, e); };
}
function cerrarHoja() { $('hoja').hidden = true; $('hoja-c').innerHTML = ''; }
document.addEventListener('focusout', () => setTimeout(() => scrollTo(0, 0), 80)); // el teclado puede dejar la pantalla corrida
$('hoja').addEventListener('click', e => { if (e.target.id === 'hoja') cerrarHoja(); });

// ---------- avisos del teléfono ----------
const oidos = {};
function oir(tipo, fn) { (oidos[tipo] = oidos[tipo] || []).push(fn); }
function nativo(tipo, datos) { for (const f of oidos[tipo] || []) f(datos); }
const van = {}; // avance de los pedidos largos
oir('va', d => { if (van[d.ficha]) van[d.ficha](d.us); });
oir('consulta', d => { const p = pedidos[d.ficha]; delete pedidos[d.ficha]; delete van[d.ficha]; if (p) p(d); });
oir('problema', d => cartel({ imagen: 'No se pudo abrir esa imagen', compartir: 'No se pudo compartir', abrir: 'No hay una app para abrirlo', mezcla: 'No se pudo reproducir la mezcla', consulta: 'El motor no respondió' }[d.donde] || 'Algo falló: ' + d.detalle));

// ---------- cielo ----------
const cielo = $('cielo'), pintar = crearAurora(cielo);
const PORTE = {
  inicio: { alto: .74, fuerza: 1, suelo: 0 }, armar: { alto: .62, fuerza: .8, suelo: 0 }, comparar: { alto: .8, fuerza: .55, suelo: 0 }, separar: { alto: .66, fuerza: 1, suelo: .34 },
  proceso: { alto: .52, fuerza: .55, suelo: .30 }, fin: { alto: .74, fuerza: 1.15, suelo: 0 }, mezcla: { alto: .66, fuerza: .7, suelo: 0 }, editor: { alto: .9, fuerza: .3, suelo: 0 }, letra: { alto: .84, fuerza: .4, suelo: 0 }, proyectos: { alto: .84, fuerza: .62, suelo: 0 }, guardados: { alto: .84, fuerza: .62, suelo: 0 }, ajustes: { alto: .84, fuerza: .62, suelo: 0 }, saludo: { alto: .84, fuerza: .4, suelo: 0 }, fotos: { alto: .84, fuerza: .5, suelo: 0 }
};
const aire = { ...PORTE.inicio };
let activo = false, ultimo = 0, reloj = 40, pulso = 0, tema = 'boreal';
function medir() { cielo.width = Math.round(innerWidth * .5); cielo.height = Math.round(innerHeight * .5); }
function cuadroCielo(ms) {
  if (!activo) return;
  requestAnimationFrame(cuadroCielo);
  if (ms - ultimo < 32 || vista === 'editor' || vista === 'saludo') return;
  const dt = Math.min(.1, (ms - ultimo) / 1000); ultimo = ms;
  const q = { ...PORTE[vista] };
  if (vista === 'proceso') { q.fuerza = .5 + avance * .95; q.alto = .50 + (1 - avance) * .22; }
  if (vista === 'mezcla') q.fuerza = .5 + pulso * 1.1;
  const s = 1 - Math.exp(-dt * (vista === 'mezcla' ? 9 : 2.2));
  for (const k in aire) aire[k] += (q[k] - aire[k]) * s;
  reloj += dt * (vista === 'proceso' ? 1.7 : 1);
  pintar({ t: reloj, paleta: tema, ...aire, suelo: aire.suelo < .02 ? 0 : aire.suelo });
  cuadroNoche(ms);
}
function cieloFijo() { if (pintar) pintar({ t: 40, paleta: tema, ...PORTE[vista] }); nocheFija(); }
function alFrente() { nativo('frente', {}); } // se cerró lo que hubiera encima, aunque la app no se haya dejado de ver
function enPantalla(si) {
  if (!si) nativo('oculta', {}); else { nativo('visible', {}); if (vista === 'proceso') vigilar(); }
  const iba = activo; activo = si && !quieto && !!pintar;
  if (activo && !iba) { ultimo = performance.now(); requestAnimationFrame(cuadroCielo); }
}
if (!pintar) cielo.style.cssText = 'background:radial-gradient(120% 50% at 20% 22%,#1d8f78,transparent),radial-gradient(110% 45% at 85% 12%,#7a2f78,transparent)';
medir(); addEventListener('resize', () => { medir(); if (quieto) cieloFijo(); });
function margenes(a, b) { const s = document.documentElement.style; s.setProperty('--arriba', a + 'px'); s.setProperty('--abajo', b + 'px'); }

function ponerTema(t) {
  if (!TEMAS[t]) t = 'boreal'; tema = t; guardar('tema', t);
  const s = document.documentElement.style; for (const k in TEMAS[t]) s.setProperty('--' + k, TEMAS[t][k]); verAnio();
  if (quieto) cieloFijo();
}

// ---------- navegación ----------
const PESTANAS = ['inicio', 'proyectos', 'guardados', 'ajustes'], VISTAS = [...PESTANAS, 'armar', 'comparar', 'separar', 'proceso', 'fin', 'mezcla', 'editor', 'letra', 'saludo', 'fotos'];
const alEntrar = {}, alSalir = {}, volverDe = {};
function mostrar(v) { for (const id of VISTAS) $(id).hidden = id !== v; $(v).scrollTop = 0; $('pestanas').hidden = !PESTANAS.includes(v); $('pestanas').querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.v === v ? 'page' : 'false')); }
function ir(v) {
  const antes = vista;
  if (antes !== v && alSalir[antes]) alSalir[antes](v);
  vista = v;
  mostrar(v);
  if (antes !== v && !(PESTANAS.includes(v) && PESTANAS.includes(antes))) { const c = $(v).classList; c.remove('entra'); void $(v).offsetWidth; c.add('entra'); setTimeout(() => c.remove('entra'), 420); }
  if (alEntrar[v]) alEntrar[v](antes);
  if (antes !== v) nativo('vista', v);
  if (quieto) cieloFijo();
}
function atras() {
  if (cerrarGuia()) return true;
  if (!$('detalle').hidden) { $('detalle').hidden = true; return true; }
  if (!$('hoja').hidden) { cerrarHoja(); return true; }
  if (!$('recorte').hidden) { cerrarCorte(); return true; }
  if (!$('repro').hidden) { cerrarRepro(); return true; }
  if (vista === 'inicio' || vista === 'proceso') return false;
  if (volverDe[vista]) volverDe[vista](); else ir('inicio');
  return true;
}
document.addEventListener('click', e => { if (e.target.closest('[data-atras]')) atras(); });
$('det-x').onclick = () => $('detalle').hidden = true;
$('det-c').onclick = () => { A.copiarTexto($('det-t').textContent); cartel('Copiado'); };

// ---------- traer archivos ----------
// Cada archivo es {id, nombre, bytes, ruta, web, archivo, datos, mini, tira, onda, error, parte}
// ruta: lo que lee el motor ("arch:ID" es el original, sin copiar); web: lo que muestra la pantalla
const mediosTodos = {}, esperan = {};
function pedir(que, para, fn) { esperan[para] = fn; A.elegir(que, para); }
function soltar(f) {
  if (!f || f.fuera) return; f.fuera = true; delete mediosTodos[f.id];
  for (const k of f.fichas || []) { A.dejarConsulta(k); A.dejarCuadros(k); }
  for (const x of [f.archivo, f.proxy, f.conSonido]) if (x) A.borrar(x);
  if (f.ruta && f.ruta.startsWith('arch:')) A.soltarOriginal(f.id);
}
const avisarArchivo = (f, q) => { if (f.fn) f.fn(f, q); };
oir('trae', d => { const f = mediosTodos[d.id] = { id: d.id, nombre: d.nombre, bytes: d.bytes, parte: 0 }; const fn = esperan[d.para] || esperan.compartido; if (fn) fn(f, 'nuevo'); f.fn = fn; });
oir('copiando', d => { const f = mediosTodos[d.id]; if (f) { f.parte = d.parte; avisarArchivo(f, 'cambio'); } });
oir('noTrajo', d => { let f = mediosTodos[d.id]; if (!f) { f = mediosTodos[d.id] = { id: d.id, nombre: d.nombre, bytes: -1 }; f.fn = esperan[d.para] || esperan.compartido; avisarArchivo(f, 'nuevo'); } f.error = d.error; avisarArchivo(f, 'listo'); });
oir('trajo', async d => {
  const f = mediosTodos[d.id]; if (!f) { if (d.archivo) A.borrar(d.archivo); return A.soltarOriginal(d.id); }
  Object.assign(f, { archivo: d.archivo, ruta: d.ruta, web: d.web, ext: d.ext, bytes: d.bytes, parte: 1 });
  const q = await consultar(['-i', f.ruta]); if (f.fuera) return;
  const x = leerDatos(q.registro);
  if (!x.video && !x.audio) { f.error = 'No es un audio ni un video que se pueda leer.'; if (q.codigo === -1) { f.error = 'El motor de conversión no pudo arrancar.'; verError(q.registro); } return avisarArchivo(f, 'listo'); }
  if (!x.dur) { // algunas grabaciones no dicen cuánto duran: se cuenta recorriéndolas
    const r = await consultar(['-i', f.ruta, '-c', 'copy', '-f', 'null', '-']), m = [...r.registro.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop();
    x.dur = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 1;
  }
  f.t0 = 0; f.t1 = x.dur; f.datos = x; avisarArchivo(f, 'listo');
  if (x.video) cuadrosDe(f, [Math.min(3, x.dur / 4)], 192, 192, (i, u) => { f.mini = u; if (!f.fuera) avisarArchivo(f, 'cambio'); });
  else if (x.tapa) {
    const n = f.id + '_mini.jpg';
    await consultar(['-i', f.ruta, '-map', '0:v:0', '-frames:v', '1', '-vf', 'scale=192:192:force_original_aspect_ratio=increase,crop=192:192', '-q:v', '4', trabajo(n)]);
    f.mini = b64(n); A.borrar(n); if (!f.fuera) avisarArchivo(f, 'cambio');
  }
});
let imagenPara = {};
function pedirImagen(para, fn) { imagenPara[para] = fn; A.elegir('imagen', para); }
oir('imagen', d => { const im = new Image(); im.onload = () => { const fn = imagenPara[d.para]; if (fn) fn(im, d); }; im.onerror = () => cartel('No se pudo abrir esa imagen'); im.src = enWeb(d.archivo); });

// ---------- miniaturas: las saca el decodificador del teléfono; si no conoce el formato, ffmpeg ----------
const pidenCuadros = {};
oir('cuadro', d => { const p = pidenCuadros[d.ficha]; if (p) { p.van.add(d.i); p.fn(d.i, 'data:image/jpeg;base64,' + d.b64); } });
oir('cuadros', async d => {
  const p = pidenCuadros[d.ficha]; delete pidenCuadros[d.ficha]; if (!p) return;
  const f = p.f, faltan = p.t.map((_, i) => i).filter(i => !p.van.has(i));
  if (faltan.length && !f.fuera && (!p.van.size || p.t.length === 1)) for (const i of faltan) {
    if (f.fuera) break; const n = `${d.ficha}_${i}.jpg`;
    await consultar(['-ss', N(p.t[i]), '-i', f.ruta, '-map', '0:v:0', '-frames:v', '1', '-vf', `scale=${p.w}:${p.h}:force_original_aspect_ratio=increase,crop=${p.w}:${p.h}`, '-q:v', '4', trabajo(n)]);
    const u = b64(n); A.borrar(n); if (u) p.fn(i, u);
  }
  p.ok();
});
function cuadrosDe(f, t, w, h, fn) {
  return new Promise(ok => { const k = 'c' + (++turno); (f.fichas = f.fichas || []).push(k); pidenCuadros[k] = { f, t, w, h, fn, ok, van: new Set() }; A.cuadros(k, f.archivo || f.ruta, JSON.stringify(t), w, h); });
}
const imagenDe = u => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = u; });

// ---------- forma de onda ----------
// f.onda es un Uint8Array que se va llenando; f.ondaVa dice hasta dónde llegó
const pidenOndas = {}, alOir = new Set();
oir('onda', d => {
  const p = pidenOndas[d.ficha]; if (!p) return; const b = atob(d.b64);
  for (let i = 0; i < b.length; i++) p.o.onda[d.de + i] = b.charCodeAt(i);
  p.o.ondaVa = Math.max(p.o.ondaVa, d.de + b.length); if (d.fin) { delete pidenOndas[d.ficha]; p.o.ondaVa = p.o.onda.length; p.ok(d.bien); }
  for (const fn of alOir) fn(p.o);
});
function ondaDe(o, ruta, dur, n) { // o: donde se guarda (un archivo o una pista)
  if (o.ondaP) return o.ondaP; o.onda = new Uint8Array(n); o.ondaVa = 0;
  return o.ondaP = new Promise(ok => { const k = 'o' + (++turno); (o.fichas = o.fichas || []).push(k); pidenOndas[k] = { o, ok }; A.onda(k, ruta, 0, dur, n); });
}
const verOnda = f => f.datos.audio ? ondaDe(f, f.ruta, f.datos.dur, Math.min(3000, Math.max(700, Math.round(f.datos.dur * 12)))) : Promise.resolve(false);

// ¿El teléfono puede mostrar este archivo tal cual? Si no, se prepara una copia liviana para la vista previa
function seVe(f) {
  const d = f.datos;
  if (!/^(mov|matroska|mp3|ogg|flac|wav|aac)/.test(d.cont || '')) return false;
  if (d.video && !['h264', 'hevc', 'vp8', 'vp9', 'av1'].includes(d.video.codec)) return false;
  return !d.audio || /^(aac|mp3|opus|vorbis|flac|pcm_s16le|pcm_s24le|pcm_f32le|pcm_u8)$/.test(d.audio.codec);
}
async function hacerVisible(f) {
  if (f.vista) return f.vista;
  if (f.web && seVe(f) && !f.noAnda) return f.vista = f.web;
  if (f.haciendo) return f.haciendo;
  return f.haciendo = (async () => {
    const v = f.datos.video, n = f.id + '_vista.' + (v ? 'mp4' : 'm4a');
    const r = await consultar({ avisa: true, args: ['-i', f.ruta, ...(v ? ['-map', '0:v:0'] : []), ...(f.datos.audio ? ['-map', '0:a:0'] : []), '-sn', '-dn',
      ...(v ? ['-vf', (Math.min(v.w, v.h) > 432 ? (v.w <= v.h ? 'scale=432:-2:flags=fast_bilinear' : 'scale=-2:432:flags=fast_bilinear') : 'scale=trunc(iw/2)*2:trunc(ih/2)*2') + (v.fps > 31 ? ',fps=30' : '') + ',format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'fastdecode', '-crf', '25', '-g', '30'] : []),
      '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', trabajo(n)] }, k => { (f.fichas = f.fichas || []).push(k); van[k] = us => { f.vaVista = Math.min(1, us / 1e6 / f.datos.dur); if (f.alVista) f.alVista(); }; });
    f.haciendo = null; if (r.codigo) return null;
    f.proxy = n; return f.vista = enWeb(n);
  })();
}
/* Pone un archivo en un reproductor. Si el teléfono no puede con él (o solo se escucha y no se ve), pasa a la copia liviana.
   alListo(url) cuando ya se puede tocar; alEsperar() si hay que prepararlo antes */
function mostrarEn(v, f, t, alListo, alEsperar) {
  const mio = v.turno = (v.turno || 0) + 1, sigue = () => v.turno === mio && !f.fuera;
  const cargar = async () => {
    if (!seVe(f) || f.noAnda) if (!f.vista && alEsperar) alEsperar();
    const u = await hacerVisible(f); if (!sigue()) return; if (!u) return alListo(null);
    v.onerror = () => { if (v.error && sigue() && !f.noAnda) { f.noAnda = true; f.vista = null; cargar(); } };
    v.onloadeddata = () => { if (!sigue()) return; if (f.datos.video && !v.videoWidth && !f.noAnda) { f.noAnda = true; f.vista = null; return cargar(); } if (!v.currentTime) v.currentTime = .001; alListo(u); }; // el salto mínimo hace aparecer el primer cuadro
    v.src = u; if (t) v.currentTime = t;
  };
  cargar();
}
// Tira de cuadros (o forma de onda dibujada) para las líneas de tiempo. Se completa de a poco: avisa con f.alTira
async function hacerTira(f) {
  if (f.tira && !f.haciendoTira) return f.tira; if (f.haciendoTira) return f.haciendoTira;
  return f.haciendoTira = (async () => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), d = f.datos.dur; let ult = 0;
    const listo = ya => { if (!ya && performance.now() - ult < 220) return; ult = performance.now(); f.tira = c.toDataURL(f.datos.video ? 'image/jpeg' : 'image/png', .82); if (f.alTira && !f.fuera) f.alTira(f); };
    if (f.datos.video) {
      const k = Math.max(4, Math.min(12, Math.round(d / 4))); c.width = k * 100; c.height = 140; x.fillStyle = '#10243c'; x.fillRect(0, 0, c.width, 140);
      // Primero salteados, así la tira se arma pareja desde el arranque
      const orden = [...Array(k).keys()].sort((a, b) => (a % 2) - (b % 2) || a - b), pinta = [];
      await cuadrosDe(f, orden.map(i => d * (i + .5) / k * .985), 100, 140, (j, u) => { pinta.push(imagenDe(u).then(im => { if (!im) return; const q = Math.max(100 / im.width, 140 / im.height); x.save(); x.beginPath(); x.rect(orden[j] * 100, 0, 100, 140); x.clip(); x.drawImage(im, orden[j] * 100 + (100 - im.width * q) / 2, (140 - im.height * q) / 2, im.width * q, im.height * q); x.restore(); listo(); })); });
      await Promise.all(pinta);
    } else {
      await verOnda(f); c.width = f.onda.length; c.height = 140; x.fillStyle = TEMAS[tema].a1;
      for (let i = 0; i < c.width; i++) { const h = Math.max(2, f.onda[i] / 255 * 132); x.fillRect(i, 70 - h / 2, 1, h); }
    }
    listo(true); f.haciendoTira = null; return f.tira;
  })();
}

// ---------- trabajos en el motor ----------
// Todo lo que tarda pasa por acá: la pantalla de avance es la misma para convertir, separar y exportar
let tarea = null, inicioMs = 0, cual = 0, parte = 0, vigia = 0;
const alTerminar = {};
async function trabajar(t, trabajos) { // t: {tipo, verbo, cola:[{id,nombre,ext,clase,antes}], ...}
  trabajos[0].verbo = t.verbo;
  t.cola.forEach(x => x.est = 'espera'); t.resultados = [];
  guardar('tarea', t);
  if (!A.convertir(JSON.stringify(trabajos))) { cartel('Ya hay un trabajo en curso'); return false; }
  tarea = t; empezarProceso(); return true;
}
function empezarProceso() { avance = 0; cual = 0; parte = 0; inicioMs = Date.now(); $('cancelar').disabled = false; $('cancelar').textContent = 'Cancelar'; ir('proceso'); verProceso(); verCola(); clearInterval(vigia); vigia = setInterval(vigilar, 4000); }
// Por si algún aviso se pierde mientras la app está en segundo plano
function vigilar() {
  let e; try { e = JSON.parse(A.estado()); } catch (x) { return; }
  if (vista !== 'proceso' || !tarea || e.activa) return;
  tarea.resultados = e.resultados; avance = 1; terminar();
}
let pctVisto = -1;
function verProceso() {
  avance = Math.min(1, (cual + parte) / tarea.cola.length);
  const n = Math.min(99, Math.floor(avance * 100)); if (n !== pctVisto) { pctVisto = n; $('pct').innerHTML = n + '<small>%</small>'; }
  const t = tarea.cola[Math.min(cual, tarea.cola.length - 1)];
  $('ahora').textContent = tarea.verbo + ' ' + t.nombre + (t.ext ? '.' + t.ext : '');
  const s = (Date.now() - inicioMs) / 1000, r = s / avance * (1 - avance);
  $('resta').textContent = avance > .02 && s > 2.5 ? (r < 8 ? 'Falta muy poco' : r < 55 ? 'Faltan unos ' + Math.ceil(r / 5) * 5 + ' segundos' : r < 90 ? 'Falta un minuto' : 'Faltan unos ' + Math.round(r / 60) + ' minutos') : 'Empezando';
}
function verCola() {
  $('cola').hidden = tarea.cola.length < 2;
  const N = { espera: 'En espera', va: tarea.verbo, ok: 'Listo', mal: 'Falló', no: 'Cancelado' };
  $('cola').innerHTML = tarea.cola.map(t => `<div class="fila ${t.est}"><div class="txt"><b>${esc(t.nombre)}</b></div><span>${N[t.est]}</span></div>`).join('');
  const v = $('cola').querySelector('.va'); if (v) $('cola').scrollTop = v.offsetTop - $('cola').offsetTop - 60;
}
$('cancelar').onclick = () => { $('cancelar').disabled = true; $('cancelar').textContent = 'Cancelando'; A.cancelar(); };
oir('empieza', d => { if (!tarea) return; cual = d.indice; parte = 0; const t = tarea.cola.find(x => x.id === d.id); if (t) t.est = 'va'; if (vista === 'proceso') { verProceso(); verCola(); } });
oir('avance', d => { if (!tarea) return; parte = d.parte; if (vista === 'proceso') verProceso(); });
oir('resultado', d => {
  if (!tarea || tarea.resultados.some(r => r.id === d.id)) return; tarea.resultados.push(d);
  const t = tarea.cola.find(x => x.id === d.id); if (t) t.est = d.ok ? 'ok' : d.cancelado ? 'no' : 'mal'; if (vista === 'proceso') verCola();
});
oir('fin', () => { avance = 1; if (vista === 'proceso') terminar(); });
function terminar() { clearInterval(vigia); guardar('tarea', null); const t = tarea; for (const x of t.limpiar || []) A.borrar(x); for (const x of t.soltar || []) A.soltarOriginal(x); alTerminar[t.tipo](t); }
// Resultado común: archivos guardados en el teléfono
let volverA = 'inicio';
function verResultados(t, volverTexto, volverVista) {
  const bien = t.resultados.filter(r => r.ok), mal = t.resultados.filter(r => !r.ok && !r.cancelado);
  volverA = volverVista;
  if (!bien.length && !mal.length) { cartel('Cancelado'); return ir(volverVista); }
    $('fin-t').textContent = !bien.length ? 'No se pudo terminar' : mal.length ? bien.length + ' de ' + (bien.length + mal.length) + ' salieron bien' : bien.length === 1 ? 'Tu archivo está listo' : 'Tus ' + bien.length + ' archivos están listos';
  const d = [...new Set(bien.map(r => r.donde))];
  $('fin-d').textContent = bien.length ? 'Guardado en tu teléfono, carpeta ' + d.map(x => x + '/Convertidor').join(' y ') + '.' : 'Abrí el detalle para ver qué pasó.';
  $('resultados').innerHTML = t.resultados.filter(r => !r.cancelado).map(r => {
    const c = t.cola.find(x => x.id === r.id) || {};
    return `<div class="res" data-r="${r.id}"><div class="fila"><span class="sello ${c.clase === 'audio' ? '' : 'v'}">${esc((c.ext || '').toUpperCase())}</span><div class="txt"><b>${esc(r.ok ? r.nombre : c.nombre)}</b>
      <span class="${r.ok ? 'nota' : 'aviso'}">${r.ok ? (c.antes ? 'De ' + peso(c.antes) + ' a ' + peso(r.bytes) : peso(r.bytes)) : 'No se pudo terminar'}</span></div></div>
      <div class="acc">${r.ok ? `<button class="chico" data-ab>${c.clase === 'audio' ? 'Escuchar' : 'Ver'}</button><button class="chico" data-co>Compartir</button>` : '<button class="chico" data-de style="grid-column:1/-1">Ver detalle</button>'}</div></div>`;
  }).join('');
  $('compartir-todo').hidden = bien.length < 2; $('volver').hidden = PESTANAS.includes(volverVista); $('volver').textContent = volverTexto;
  ir('fin');
}
$('resultados').onclick = e => {
  const c = e.target.closest('[data-r]'), b = e.target.closest('button'); if (!c || !b) return; const r = tarea.resultados.find(x => x.id === c.dataset.r);
  if ('ab' in b.dataset) { const t = tarea.cola.find(x => x.id === r.id) || {}; verGuardado({ ...r, clase: t.clase, ext: t.ext }); } else if ('co' in b.dataset) A.compartir(JSON.stringify([r.uri]), r.mime); else verError(r.error || '');
};
$('compartir-todo').onclick = () => { const b = tarea.resultados.filter(r => r.ok), m = [...new Set(b.map(r => r.mime.split('/')[0]))]; A.compartir(JSON.stringify(b.map(r => r.uri)), m.length === 1 ? m[0] + '/*' : '*/*'); };
$('otros').onclick = () => ir('inicio');
$('volver').onclick = () => ir(volverA);
volverDe.fin = () => ir(volverA);
