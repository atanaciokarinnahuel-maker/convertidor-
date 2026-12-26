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
function consultar(args, atar) { return new Promise(ok => { const k = 'q' + (++turno); if (atar) atar(k); pedidos[k] = ok; A.consultar(k, JSON.stringify(args)); }); }
const trabajo = n => arranque.trabajo + '/' + n;
const enWeb = n => '/trabajo/' + n;
function b64(n) { const t = A.leerB64(n); return t ? 'data:image/' + (n.endsWith('png') ? 'png' : 'jpeg') + ';base64,' + t : ''; }
function verError(t) { $('det-t').textContent = (arranque.telefono || '') + ', Convertidor ' + (arranque.version || '') + '\n\n' + t; $('detalle').hidden = false; }
const marcar = (id, v) => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v)));
const grupo = (id, lista, v) => `<div class="dos" id="${id}">${lista.map(([k, n]) => `<button data-v="${k}" aria-pressed="${k === String(v)}">${n}</button>`).join('')}</div>`;
const llave = (id, t, n, si) => `<button class="op" id="${id}" role="switch" aria-checked="${!!si}"><span><b>${t}</b>${n ? `<span class="nota">${n}</span>` : ''}</span><i class="llave"></i></button>`;
function relleno(r) { r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); }
const toque = () => { try { A.toque(); } catch (e) { } };
const letras = () => document.fonts.load('800 40px Titulos');

// Hoja que sube desde abajo
function abrirHoja(html, alTocar) {
  $('hoja-c').innerHTML = html; $('hoja').hidden = false;
  $('hoja-c').onclick = e => { const b = e.target.closest('button'); if (b) alTocar(b, e); };
}
function cerrarHoja() { $('hoja').hidden = true; $('hoja-c').innerHTML = ''; }
$('hoja').addEventListener('click', e => { if (e.target.id === 'hoja') cerrarHoja(); });

// ---------- avisos del teléfono ----------
const oidos = {};
function oir(tipo, fn) { (oidos[tipo] = oidos[tipo] || []).push(fn); }
function nativo(tipo, datos) { for (const f of oidos[tipo] || []) f(datos); }
oir('consulta', d => { const p = pedidos[d.ficha]; delete pedidos[d.ficha]; if (p) p(d); });
oir('problema', d => cartel({ imagen: 'No se pudo abrir esa imagen', compartir: 'No se pudo compartir', abrir: 'No hay una app para abrirlo', mezcla: 'No se pudo reproducir la mezcla' }[d.donde] || 'Algo falló: ' + d.detalle));

// ---------- cielo ----------
const cielo = $('cielo'), pintar = crearAurora(cielo);
const PORTE = {
  inicio: { alto: .74, fuerza: 1, suelo: 0 }, armar: { alto: .62, fuerza: .8, suelo: 0 }, separar: { alto: .66, fuerza: 1, suelo: .34 },
  proceso: { alto: .52, fuerza: .55, suelo: .30 }, fin: { alto: .74, fuerza: 1.15, suelo: 0 }, mezcla: { alto: .66, fuerza: .7, suelo: 0 }, editor: { alto: .9, fuerza: .3, suelo: 0 }
};
const aire = { ...PORTE.inicio };
let activo = false, ultimo = 0, reloj = 40, pulso = 0, tema = 'boreal';
function medir() { cielo.width = Math.round(innerWidth * .5); cielo.height = Math.round(innerHeight * .5); }
function cuadroCielo(ms) {
  if (!activo) return;
  requestAnimationFrame(cuadroCielo);
  if (ms - ultimo < 32 || vista === 'editor') return;
  const dt = Math.min(.1, (ms - ultimo) / 1000); ultimo = ms;
  const q = { ...PORTE[vista] };
  if (vista === 'proceso') { q.fuerza = .5 + avance * .95; q.alto = .50 + (1 - avance) * .22; }
  if (vista === 'mezcla') q.fuerza = .5 + pulso * 1.1;
  const s = 1 - Math.exp(-dt * (vista === 'mezcla' ? 9 : 2.2));
  for (const k in aire) aire[k] += (q[k] - aire[k]) * s;
  reloj += dt * (vista === 'proceso' ? 1.7 : 1);
  pintar({ t: reloj, paleta: tema, ...aire, suelo: aire.suelo < .02 ? 0 : aire.suelo });
}
function cieloFijo() { if (pintar) pintar({ t: 40, paleta: tema, ...PORTE[vista] }); }
function enPantalla(si) {
  if (!si) nativo('oculta', {}); else if (vista === 'proceso') vigilar();
  const iba = activo; activo = si && !quieto && !!pintar;
  if (activo && !iba) { ultimo = performance.now(); requestAnimationFrame(cuadroCielo); }
}
if (!pintar) cielo.style.cssText = 'background:radial-gradient(120% 50% at 20% 22%,#1d8f78,transparent),radial-gradient(110% 45% at 85% 12%,#7a2f78,transparent)';
medir(); addEventListener('resize', () => { medir(); if (quieto) cieloFijo(); });
function margenes(a, b) { const s = document.documentElement.style; s.setProperty('--arriba', a + 'px'); s.setProperty('--abajo', b + 'px'); }

function ponerTema(t) {
  if (!TEMAS[t]) t = 'boreal'; tema = t; guardar('tema', t);
  const s = document.documentElement.style; for (const k in TEMAS[t]) s.setProperty('--' + k, TEMAS[t][k]);
  if (quieto) cieloFijo();
}

// ---------- navegación ----------
const VISTAS = ['inicio', 'armar', 'separar', 'proceso', 'fin', 'mezcla', 'editor'];
const alEntrar = {}, alSalir = {}, volverDe = {};
function mostrar(v) { for (const id of VISTAS) $(id).hidden = id !== v; $(v).scrollTop = 0; }
function ir(v) {
  const antes = vista;
  if (antes !== v && alSalir[antes]) alSalir[antes](v);
  vista = v;
  mostrar(v);
  if (antes !== v) { const c = $(v).classList; c.remove('entra'); void $(v).offsetWidth; c.add('entra'); setTimeout(() => c.remove('entra'), 420); }
  if (alEntrar[v]) alEntrar[v](antes);
  if (quieto) cieloFijo();
}
function atras() {
  if (!$('detalle').hidden) { $('detalle').hidden = true; return true; }
  if (!$('hoja').hidden) { cerrarHoja(); return true; }
  if (!$('recorte').hidden) { cerrarCorte(); return true; }
  if (vista === 'inicio' || vista === 'proceso') return false;
  if (volverDe[vista]) volverDe[vista](); else ir('inicio');
  return true;
}
document.addEventListener('click', e => { if (e.target.closest('[data-atras]')) atras(); });
$('det-x').onclick = () => $('detalle').hidden = true;
$('det-c').onclick = () => { A.copiarTexto($('det-t').textContent); cartel('Copiado'); };

// ---------- traer archivos ----------
// Cada archivo es {id, nombre, bytes, archivo, ruta, datos, mini, error, parte}
const mediosTodos = {}, esperan = {};
function pedir(que, para, fn) { esperan[para] = fn; A.elegir(que, para); }
function soltar(f) { if (!f) return; f.fuera = true; delete mediosTodos[f.id]; for (const x of [f.archivo, f.proxy, f.conSonido]) if (x) A.borrar(x); }
oir('trae', d => { const f = mediosTodos[d.id] = { id: d.id, nombre: d.nombre, bytes: d.bytes, parte: 0 }; const fn = esperan[d.para] || esperan.compartido; if (fn) fn(f, 'nuevo'); f.fn = fn; });
oir('copiando', d => { const f = mediosTodos[d.id]; if (f) { f.parte = d.parte; if (f.fn) f.fn(f, 'cambio'); } });
oir('noTrajo', d => { let f = mediosTodos[d.id]; if (!f) { f = mediosTodos[d.id] = { id: d.id, nombre: d.nombre, bytes: -1 }; f.fn = esperan[d.para] || esperan.compartido; if (f.fn) f.fn(f, 'nuevo'); } f.error = d.error; if (f.fn) f.fn(f, 'listo'); });
oir('trajo', async d => {
  const f = mediosTodos[d.id]; if (!f) return A.borrar(d.archivo);
  Object.assign(f, { archivo: d.archivo, ruta: d.ruta, bytes: d.bytes, parte: 1 });
  const q = await consultar(['-i', f.ruta]); if (f.fuera) return;
  const x = leerDatos(q.registro);
  if (!x.video && !x.audio) { f.error = 'No es un audio ni un video que se pueda leer.'; if (q.codigo === -1) { f.error = 'El motor de conversión no pudo arrancar.'; verError(q.registro); } if (f.fn) f.fn(f, 'listo'); return; }
  if (!x.dur) { // algunas grabaciones no dicen cuánto duran: se cuenta recorriéndolas
    const r = await consultar(['-i', f.ruta, '-c', 'copy', '-f', 'null', '-']), m = [...r.registro.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop();
    x.dur = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 1;
  }
  f.t0 = 0; f.t1 = x.dur; f.datos = x; if (f.fn) f.fn(f, 'listo');
  if (x.video || x.tapa) {
    const n = f.id + '_mini.jpg';
    await consultar([...(x.video ? ['-ss', String(Math.min(3, x.dur / 4))] : []), '-i', f.ruta, '-map', '0:v:0', '-frames:v', '1', '-vf', 'scale=192:192:force_original_aspect_ratio=increase,crop=192:192', '-q:v', '4', trabajo(n)]);
    f.mini = b64(n); A.borrar(n); if (!f.fuera && f.fn) f.fn(f, 'cambio');
  }
});
let imagenPara = {};
function pedirImagen(para, fn) { imagenPara[para] = fn; A.elegir('imagen', para); }
oir('imagen', d => { const im = new Image(); im.onload = () => { const fn = imagenPara[d.para]; if (fn) fn(im, d); }; im.onerror = () => cartel('No se pudo abrir esa imagen'); im.src = enWeb(d.archivo); });

// ¿El teléfono puede mostrar este archivo tal cual? Si no, se prepara una copia liviana para la vista previa
function seVe(f) {
  const d = f.datos, e = (f.archivo.match(/\.(\w+)$/) || [])[1] || '';
  if (f.bytes > 2e9 || !['mp4', 'm4v', 'mov', 'mkv', 'webm', '3gp', 'mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg', 'opus'].includes(e)) return false;
  if (d.video && !['h264', 'hevc', 'vp8', 'vp9', 'av1'].includes(d.video.codec)) return false;
  return !d.audio || /^(aac|mp3|opus|vorbis|flac|pcm_s16le|pcm_s24le|pcm_f32le|pcm_u8)$/.test(d.audio.codec);
}
async function hacerVisible(f) {
  if (f.vista) return f.vista;
  if (seVe(f) && !f.noAnda) return f.vista = enWeb(f.archivo);
  if (f.haciendo) return f.haciendo;
  return f.haciendo = (async () => {
    const v = f.datos.video, n = f.id + '_vista.' + (v ? 'mp4' : 'm4a');
    const r = await consultar(['-i', f.ruta, ...(v ? ['-map', '0:v:0'] : []), ...(f.datos.audio ? ['-map', '0:a:0'] : []), '-sn', '-dn',
      ...(v ? ['-vf', (Math.min(v.w, v.h) > 540 ? (v.w <= v.h ? 'scale=540:-2' : 'scale=-2:540') : 'scale=trunc(iw/2)*2:trunc(ih/2)*2') + ',format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-g', '30'] : []),
      '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', trabajo(n)]);
    f.haciendo = null; if (r.codigo) return null;
    f.proxy = n; return f.vista = enWeb(n);
  })();
}
// Tira de cuadros (o forma de onda) para las líneas de tiempo
async function hacerTira(f) {
  if (f.tira || f.haciendoTira) return f.tira; f.haciendoTira = true;
  const v = f.datos.video, d = f.datos.dur, n = f.id + (v ? '_tira.jpg' : '_tira.png');
  if (v) {
    const k = f.tiraN = Math.max(4, Math.min(12, Math.round(d / 4))), args = [];
    for (let i = 0; i < k; i++) args.push('-ss', String(d * (i + .5) / k * .985), '-i', f.ruta);
    await consultar([...args, '-filter_complex', Array.from({ length: k }, (_, i) => `[${i}:v:0]trim=end_frame=1,scale=100:140:force_original_aspect_ratio=increase,crop=100:140,setsar=1,format=yuvj420p[v${i}]`).join(';') + ';' + Array.from({ length: k }, (_, i) => `[v${i}]`).join('') + `hstack=inputs=${k}`, '-frames:v', '1', '-q:v', '5', trabajo(n)]);
  } else await consultar(['-i', f.ruta, '-filter_complex', `[0:a:0]aformat=channel_layouts=mono,showwavespic=s=${Math.min(3000, Math.max(700, Math.round(d * 12)))}x140:colors=${TEMAS[tema].a1.replace('#', '0x')}:scale=sqrt`, '-frames:v', '1', trabajo(n)]);
  f.tira = b64(n); A.borrar(n); f.haciendoTira = false; return f.tira;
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
function terminar() { clearInterval(vigia); guardar('tarea', null); const t = tarea; for (const x of t.limpiar || []) A.borrar(x); alTerminar[t.tipo](t); }
// Resultado común: archivos guardados en el teléfono
let volverA = 'inicio';
function verResultados(t, volverTexto, volverVista) {
  const bien = t.resultados.filter(r => r.ok), mal = t.resultados.filter(r => !r.ok && !r.cancelado);
  volverA = volverVista;
  if (!bien.length && !mal.length) { cartel('Cancelado'); return ir(volverVista); }
  const nuevos = bien.map(r => { const c = t.cola.find(x => x.id === r.id) || {}; return { nombre: r.nombre, uri: r.uri, mime: r.mime, bytes: r.bytes, ext: c.ext || '', clase: c.clase || 'audio' }; });
  guardar('ultimos', [...nuevos.reverse(), ...guardado('ultimos', [])].slice(0, 12));
  $('fin-t').textContent = !bien.length ? 'No se pudo terminar' : mal.length ? bien.length + ' de ' + (bien.length + mal.length) + ' salieron bien' : bien.length === 1 ? 'Tu archivo está listo' : 'Tus ' + bien.length + ' archivos están listos';
  const d = [...new Set(bien.map(r => r.donde))];
  $('fin-d').textContent = bien.length ? 'Guardado en tu teléfono, carpeta ' + d.map(x => x + '/Convertidor').join(' y ') + '.' : 'Abrí el detalle para ver qué pasó.';
  $('resultados').innerHTML = t.resultados.filter(r => !r.cancelado).map(r => {
    const c = t.cola.find(x => x.id === r.id) || {};
    return `<div class="res" data-r="${r.id}"><div class="fila"><span class="sello ${c.clase === 'audio' ? '' : 'v'}">${esc((c.ext || '').toUpperCase())}</span><div class="txt"><b>${esc(r.ok ? r.nombre : c.nombre)}</b>
      <span class="${r.ok ? 'nota' : 'aviso'}">${r.ok ? (c.antes ? 'De ' + peso(c.antes) + ' a ' + peso(r.bytes) : peso(r.bytes)) : 'No se pudo terminar'}</span></div></div>
      <div class="acc">${r.ok ? '<button class="chico" data-ab>Abrir</button><button class="chico" data-co>Compartir</button>' : '<button class="chico" data-de style="grid-column:1/-1">Ver detalle</button>'}</div></div>`;
  }).join('');
  $('compartir-todo').hidden = bien.length < 2; $('volver').hidden = volverVista === 'inicio'; $('volver').textContent = volverTexto;
  ir('fin');
}
$('resultados').onclick = e => {
  const c = e.target.closest('[data-r]'), b = e.target.closest('button'); if (!c || !b) return; const r = tarea.resultados.find(x => x.id === c.dataset.r);
  if ('ab' in b.dataset) A.abrir(r.uri, r.mime); else if ('co' in b.dataset) A.compartir(JSON.stringify([r.uri]), r.mime); else verError(r.error || '');
};
$('compartir-todo').onclick = () => { const b = tarea.resultados.filter(r => r.ok), m = [...new Set(b.map(r => r.mime.split('/')[0]))]; A.compartir(JSON.stringify(b.map(r => r.uri)), m.length === 1 ? m[0] + '/*' : '*/*'); };
$('otros').onclick = () => ir('inicio');
$('volver').onclick = () => ir(volverA);
volverDe.fin = () => ir(volverA);
