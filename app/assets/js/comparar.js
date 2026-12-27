// Ver cómo queda antes de convertir: hace de verdad un pedacito con cada opción y los pone lado a lado.
let C = null, cx = null, cmpE = null;
const LARGO_VISTA = 1080; // lado corto máximo para mirar; alcanza para acercar sin trabar el teléfono
/* q: {titulo, archivo, dur, desde, hasta, largo, pos, video:[ancho,alto]|null, onda, fuentes:[{k,n,peso?,hacer(t0,L,id,atar)}], sel, base:'src'|'',
       antes(t0,L,id,atar), nota(k), accion(k), alUsar(k), volver, otro}
   hacer devuelve {wavs:[nombre o [nombre, volumen]...], video:'...', peso, igual, archivos:[...]} con nombres de la carpeta de trabajo */
function abrirComparar(q) {
  C = Object.assign({ gen: 0, listas: {}, t: 0, suena: false, junto: false, z: 1, x: 0, y: 0, fichas: [], borrar: [], reloj: 0 }, q); C.L = Math.min(q.largo, q.hasta - q.desde); C.pos = Math.max(q.desde, Math.min(q.hasta - C.L, q.pos));
  if (!cmpE) cmpE = new Estudio($('cmp-est'), { t: () => tC(), suena: () => !!C && C.suena, tocar: tocarC, pausar: pausarC, ir: t => irC(t) }, { fijo: 1, sinVel: true, ayuda: 'Arrastrá el recuadro para probar otra parte', sinSaltos: true, alMover: t => { C.pos = t; rehacer(); } });
  cmpE.op.fijo = C.L; $('cmp-t').textContent = q.titulo; $('cmp-otro').hidden = !q.otro; $('cmp-junto').hidden = !q.video || q.fuentes.length < 3;
  ir('comparar'); escenaC(); cmpE.abrir(q.onda, q.dur, { a: C.pos, b: C.pos + C.L }); cmpE.tt.textContent = ''; rehacer();
}
const fuenteC = k => C.fuentes.find(f => f.k === k);
function escenaC() {
  const v = C.video, e = $('cmp-esc'); e.classList.toggle('sonido', !v); e.classList.toggle('alto', !!v && v[1] > v[0]);
  e.innerHTML = v ? C.fuentes.map(f => `<div class="cel" data-k="${f.k}"><video muted playsinline loop poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></video><span class="cmp-et">${esc(f.n)}</span></div>`).join('') : '<canvas id="cmp-esp"></canvas>';
  $('cmp-nota2').hidden = !v; opsC(); verSelC(); acomodar();
}
function opsC() {
  $('cmp-ops').innerHTML = C.fuentes.map(f => { const l = C.listas[f.k], p = f.peso != null ? f.peso : l && l.peso; return `<button data-k="${f.k}" aria-pressed="${f.k === C.sel}" class="${l ? l.mal ? 'mal' : 'lista' : 'espera'}"><b>${esc(f.n)}</b><span>${l && l.mal ? 'Falló' : p != null ? (f.k === 'src' || (l && l.igual) ? '' : 'unos ') + peso(p) : l ? '' : 'Haciendo'}</span></button>`; }).join('');
}
function acomodar() { // en "todas juntas" cada una va en su cuadro; si no, todas en el mismo lugar
  const e = $('cmp-esc'); e.classList.toggle('juntas', C.junto); $('cmp-junto').setAttribute('aria-pressed', C.junto); $('cmp-junto').querySelector('span').textContent = C.junto ? 'De a una' : 'Todas juntas';
  if (!C.video) return; e.style.height = '100px'; const [w, h] = C.video, W = e.parentElement.clientWidth, n = C.fuentes.length, est = $('cmp-est'), resto = est.offsetTop + est.offsetHeight - 100, alto = Math.max(170, Math.min(innerHeight - resto - $('cmp-ya').parentElement.offsetHeight + 6, 620)); // lo que queda libre entre la barra de arriba y el botón
  if (C.junto) { // la cantidad de columnas que deja cada cuadro lo más grande posible
    const [k, col] = [2, 3, 4].map(c => { const f = Math.ceil(n / c); return [Math.min((W - 6 * (c - 1)) / c / w, (alto - 6 * (f - 1)) / f / h), c]; }).sort((a, b) => b[0] - a[0])[0], fil = Math.ceil(n / col);
    e.style.gridTemplateColumns = `repeat(${col},1fr)`; e.style.width = w * k * col + 6 * (col - 1) + 'px'; e.style.height = h * k * fil + 6 * (fil - 1) + 'px';
  } else { const k = Math.min(W / w, alto / h); e.style.width = w * k + 'px'; e.style.height = h * k + 'px'; }
}
function verSelC() {
  const s = C.mira || C.sel, cs = [...$('cmp-esc').querySelectorAll('.cel')], k = s === 'src' && C.sinImagenSrc ? C.fuentes[1].k : s, obj = cs.find(c => c.dataset.k === k), v = C.listas[k] && C.listas[k].v, c0 = C;
  cs.forEach(c => c.classList.toggle('sel', c.dataset.k === C.sel)); const ya = () => cs.forEach(c => c.classList.toggle('ve', c === obj)); C.pide = k;
  if (!v || !C.suena || C.junto || !v.paused) ya(); // si estaba quieto, primero se pone en su lugar y recién ahí reemplaza al anterior
  else { v.onseeked = () => { v.onseeked = null; if (C !== c0 || C.pide !== k) return; v.play().catch(() => { }); ya(); }; v.currentTime = (tC() + .09) % C.L; }
  $('cmp-ops').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === C.sel)); $('cmp-cual').textContent = fuenteC(s).n; $('cmp-cual').hidden = !C.mira;
  $('cmp-nota').textContent = C.nota ? C.nota(C.sel, C.listas[C.sel]) : ''; const b = $('cmp-ya'), t = C.accion && C.accion(C.sel); b.hidden = !C.accion; b.disabled = !t; b.textContent = t || 'Elegí una opción'; volumenC();
}
function volumenC() { if (!cx) return; const s = C.mira || C.sel; for (const k in C.listas) { const g = C.listas[k].gan; if (g) g.gain.setTargetAtTime(k === s ? 1 : 0, cx.currentTime, .006); } }

// ---------- hacer los pedacitos ----------
function limpiarC() { pausarC(); for (const k of C.fichas) A.dejarConsulta(k); for (const n of C.borrar) A.borrar(n); C.fichas = []; C.borrar = []; $('cmp-esc').querySelectorAll('video').forEach(v => { v.removeAttribute('src'); v.load(); }); }
async function rehacer() {
  limpiarC(); const yo = ++C.gen, c = C, id = 'm' + Date.now() + 'x' + yo, sigue = () => C === c && c.gen === yo, atar = k => c.fichas.push(k); c.listas = {}; c.t = 0; opsC(); verSelC(); $('cmp-esc').classList.add('cargando');
  if (!cx) try { cx = new (window.AudioContext || window.webkitAudioContext)(); cx.an = cx.createAnalyser(); cx.an.fftSize = 4096; cx.an.smoothingTimeConstant = .78; cx.an.connect(cx.destination); } catch (e) { cx = null; }
  if (c.antes) { const mal = await c.antes(c.pos, c.L, id, atar); if (!sigue()) return; if (mal) { $('cmp-esc').classList.remove('cargando'); $('cmp-nota').textContent = 'No se pudo preparar la muestra.'; return verError(mal); } }
  const orden = [...c.fuentes].sort((a, b) => (b.k === 'src') - (a.k === 'src') || (b.k === c.sel) - (a.k === c.sel));
  for (const f of orden) {
    let r; try { r = await f.hacer(c.pos, c.L, id + f.k, atar); } catch (e) { r = { mal: String(e) }; }
    if (!sigue()) { for (const n of (r && r.archivos) || []) A.borrar(n); return; }
    r = r || { mal: 'sin datos' }; c.borrar.push(...(r.archivos || [])); await cargarC(f, r); if (!sigue()) return;
    c.listas[f.k] = r; if (r.mal && !cartelMal) { cartelMal = true; setTimeout(() => cartelMal = false, 4000); } opsC(); verSelC(); if (f.k === c.sel || c.fuentes.length === 1 || f.k === 'src') $('cmp-esc').classList.remove('cargando');
    if (c.suena) sumarC(r, f.k); // se suma sin cortar lo que ya está sonando
  }
}
let cartelMal = false;
async function cargarC(f, r) {
  if (r.mal) return; r.buf = [];
  if (cx) { r.gan = cx.createGain(); r.gan.gain.value = f.k === (C.mira || C.sel) ? 1 : 0; r.gan.connect(cx.an); for (const w of r.wavs || []) try { const [n, g] = [].concat(w), b = await cx.decodeAudioData(await (await fetch(enWeb(n))).arrayBuffer()); b.nivel = g ?? 1; r.buf.push(b); } catch (e) { } }
  if (r.video && C && C.video) {
    const v = $('cmp-esc').querySelector(`[data-k="${f.k}"] video`); if (!v) return; r.v = v;
    await new Promise(ok => { let rehice = false; const t = setTimeout(ok, 9000); v.onloadeddata = () => { clearTimeout(t); try { const q = document.createElement('canvas'); q.width = 360; q.height = Math.round(360 * v.videoHeight / v.videoWidth); q.getContext('2d').drawImage(v, 0, 0, q.width, q.height); v.parentElement.style.backgroundImage = `url(${q.toDataURL('image/jpeg', .7)})`; } catch (e) { } if (C && !C.suena) v.currentTime = Math.min(C.t, C.L - .05); ok(); };
      v.onerror = async () => { if (!v.error) return; if (rehice || !C) { clearTimeout(t); return ok(); } rehice = true; const n = r.video.replace(/\.\w+$/, '_ver.mp4'), q = await consultar(paraVer(trabajo(r.video), trabajo(n))); if (!C || q.codigo) { clearTimeout(t); return ok(); } C.borrar.push(n); v.src = enWeb(n); };
      v.src = enWeb(r.video); });
  }
}
// Copia casi perfecta y fácil de reproducir, solo para mirar
const paraVer = (de, a) => ['-i', de, '-map', '0:v:0', '-an', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '9', '-g', '15', a];

// ---------- tocar todo a la par ----------
const tC = () => !C ? 0 : C.suena && cx ? Math.max(0, cx.currentTime - C.reloj - (cx.outputLatency || cx.baseLatency || 0)) % C.L : C.t;
// Para no exigirle al teléfono cuatro videos a la vez, se mueven solo las versiones que se están mirando
const enVista = k => C.junto || k === (C.mira || C.sel) || (k === 'src' && !C.sinImagenSrc) || (C.sinImagenSrc && k !== 'src');
function sumarC(r, k) { if (!r.buf) return; r.src = r.buf.map(b => { const s = cx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = Math.min(C.L, b.duration); if (b.nivel === 1) s.connect(r.gan); else { const g = cx.createGain(); g.gain.value = b.nivel; s.connect(g); g.connect(r.gan); } const t = cx.currentTime + .03; s.start(t, (t - C.reloj) % C.L); return s; }); if (r.v && enVista(k)) { r.v.currentTime = tC(); r.v.play().catch(() => { }); } }
function tocarC() { if (!C || C.suena || !cx || !Object.keys(C.listas).length) return; A.foco(); cx.resume(); C.reloj = cx.currentTime - C.t; C.suena = true; for (const k in C.listas) sumarC(C.listas[k], k); pasoC(); }
function pausarC() { if (!C || !C.suena) return; C.t = tC(); C.suena = false; for (const k in C.listas) { const r = C.listas[k]; for (const s of r.src || []) try { s.stop(); } catch (e) { } r.src = null; if (r.v) { r.v.pause(); r.v.playbackRate = 1; r.v.currentTime = Math.min(C.t, C.L - .04); } } }
function irC(t) { const s = C.suena; if (s) pausarC(); C.t = Math.max(0, Math.min(C.L - .05, t)); if (s) tocarC(); }
function pasoC() {
  if (!C || !C.suena) return; requestAnimationFrame(pasoC); const t = tC();
  for (const k in C.listas) { const v = C.listas[k].v; if (!v || v.seeking || v.readyState < 2) continue; if (!enVista(k)) { if (!v.paused) v.pause(); continue; } let d = v.currentTime - t; if (Math.abs(d) > C.L * .6) continue; if (Math.abs(d) > .22) v.currentTime = (t + (v.demora = Math.min(.5, v.paused ? .08 : (v.demora || .03) + Math.max(-.05, Math.min(.1, -d * .25))))) % C.L; else v.playbackRate = Math.abs(d) < .025 ? 1 : d > 0 ? .92 : 1.09; if (v.paused) v.play().catch(() => { }); }
}
let espV = [];
(function espectroVivo() { // para los audios: qué frecuencias quedan en cada versión
  requestAnimationFrame(espectroVivo); if (!C || C.video || vista !== 'comparar') return; const c = $('cmp-esp'); if (!c) return; const W = c.clientWidth, H = c.clientHeight, k = 2; if (!W) return; if (c.width !== W * k) { c.width = W * k; c.height = H * k; }
  const x = c.getContext('2d'), n = 48, w = c.width / n; let d = null; if (cx && C.suena) { d = new Uint8Array(cx.an.frequencyBinCount); cx.an.getByteFrequencyData(d); } x.clearRect(0, 0, c.width, c.height);
  const g = x.createLinearGradient(0, 0, c.width, 0); g.addColorStop(0, TEMAS[tema].a1); g.addColorStop(1, TEMAS[tema].a2); x.fillStyle = g; x.beginPath(); const hz = cx ? cx.sampleRate / 2 : 24000;
  for (let i = 0; i < n; i++) { let o = 0; if (d) { const a = Math.floor(40 * Math.pow(500, i / n) / hz * d.length), b = Math.max(a + 1, Math.floor(40 * Math.pow(500, (i + 1) / n) / hz * d.length)); for (let j = a; j < b; j++) o = Math.max(o, d[j] || 0); } espV[i] = Math.max(o / 255, (espV[i] || 0) * .9); const h = Math.max(5 * k, espV[i] * c.height * .96); x.roundRect(i * w + w * .2, c.height - h, w * .6, h, w * .3); } x.fill();
})();

// ---------- tocar, acercar y elegir ----------
$('cmp-ops').onclick = e => { const b = e.target.closest('button'); if (!b) return; C.sel = b.dataset.k; toque(); verSelC(); };
$('cmp-junto').onclick = () => { C.junto = !C.junto; toque(); acomodar(); verSelC(); acercar(C.z, C.x, C.y); };
$('cmp-lupa').onclick = () => { toque(); acercar(C.z < 1.5 ? 2 : C.z < 3 ? 4 : 1, C.x, C.y); };
$('cmp-otro').onclick = () => C.otro(); $('cmp-ya').onclick = () => { const k = C.sel, f = C.alUsar; if (f) f(k); };
function acercar(z, x, y) { C.z = Math.max(1, Math.min(8, z)); const l = (C.z - 1) * 50; C.x = Math.max(-l, Math.min(l, C.z === 1 ? 0 : x)); C.y = Math.max(-l, Math.min(l, C.z === 1 ? 0 : y)); const s = $('cmp-esc').style; s.setProperty('--z', C.z); s.setProperty('--x', C.x + '%'); s.setProperty('--y', C.y + '%'); $('cmp-lupa').querySelector('span').textContent = C.z === 1 ? 'Acercar' : String(Math.round(C.z * 10) / 10).replace('.', ',') + '×'; }
{
  const e = $('cmp-esc'), D = new Map(); let g = null, mant = 0, ultimo = 0;
  const cel = p => { const c = C.junto && D.size ? (document.elementFromPoint(p.x, p.y) || e).closest('.cel') || e : e; return c.getBoundingClientRect(); };
  const suelta = () => { clearTimeout(mant); if (C && C.mira) { C.mira = ''; verSelC(); } };
  e.onpointerdown = ev => {
    if (!C || !C.video) return; e.setPointerCapture(ev.pointerId); D.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); suelta(); const [a, b] = [...D.values()], q = cel(a);
    g = { z: C.z, x: C.x, y: C.y, d: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0, cx: b ? (a.x + b.x) / 2 : a.x, cy: b ? (a.y + b.y) / 2 : a.y, q, t: Date.now(), movio: !!b, el: ev.target.closest('.cel') };
    if (!b && !C.junto && C.sel !== 'src' && fuenteC('src') && C.listas.src) mant = setTimeout(() => { C.mira = 'src'; g.movio = true; toque(); verSelC(); }, 320);
  };
  e.onpointermove = ev => {
    if (!g || !D.has(ev.pointerId)) return; D.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); const [a, b] = [...D.values()], mx = b ? (a.x + b.x) / 2 : a.x, my = b ? (a.y + b.y) / 2 : a.y; if (Math.hypot(mx - g.cx, my - g.cy) > 8) { g.movio = true; if (!C.mira) clearTimeout(mant); } if (C.mira || !g.movio) return;
    const z = b && g.d ? Math.max(1, Math.min(8, g.z * Math.hypot(a.x - b.x, a.y - b.y) / g.d)) : g.z, px = (g.cx - g.q.left) / g.q.width * 100 - 50, py = (g.cy - g.q.top) / g.q.height * 100 - 50; // el punto entre los dedos queda fijo
    acercar(z, px - (px - g.x) * z / g.z + (mx - g.cx) / g.q.width * 100, py - (py - g.y) * z / g.z + (my - g.cy) / g.q.height * 100);
  };
  e.onpointerup = e.onpointercancel = ev => {
    if (!D.delete(ev.pointerId) || !g || !C) return; const h = g; suelta(); if (D.size) { const [a] = [...D.values()]; g = { ...h, z: C.z, x: C.x, y: C.y, d: 0, cx: a.x, cy: a.y, movio: true }; return; } g = null; if (h.movio || ev.type === 'pointercancel') return;
    if (Date.now() - ultimo < 300) { ultimo = 0; const px = (h.cx - h.q.left) / h.q.width * 100 - 50, py = (h.cy - h.q.top) / h.q.height * 100 - 50; return C.z > 1 ? acercar(1) : acercar(3, -px * 2, -py * 2); }
    ultimo = Date.now(); if (C.junto && h.el) { C.sel = h.el.dataset.k; toque(); return verSelC(); } setTimeout(() => { if (ultimo && C) cmpE.tocar(); }, 310);
  };
}
alSalir.comparar = () => { if (!C) return; limpiarC(); C.gen++; C = null; cmpE.cerrar(); acercarFuera(); };
function acercarFuera() { const s = $('cmp-esc').style; s.setProperty('--z', 1); s.setProperty('--x', '0%'); s.setProperty('--y', '0%'); $('cmp-lupa').querySelector('span').textContent = 'Acercar'; }
volverDe.comparar = () => { const f = C && C.volver; f ? f() : ir('inicio'); };
addEventListener('resize', () => { if (C) acomodar(); });

// ---------- de dónde salen los pedacitos ----------
const HDR = 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,';
// Tu archivo tal cual: imagen casi sin tocar y sonido sin comprimir
function fuenteOriginal(f, n, peso, conImagen = true) {
  return { k: 'src', n, peso, async hacer(t, L, id, atar) {
    const v = conImagen && f.datos.video, m = id + '.mp4', w = id + '.wav', args = ['-ss', N(t), '-t', N(L), '-i', f.ruta];
    if (v) { const lado = Math.min(v.w, v.h); args.push('-map', '0:v:0', '-vf', (lado > LARGO_VISTA ? (v.w <= v.h ? `scale=${LARGO_VISTA}:-2,` : `scale=-2:${LARGO_VISTA},`) : 'scale=trunc(iw/2)*2:trunc(ih/2)*2,') + (v.hdr ? HDR : '') + 'format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '10', '-g', '15', '-an', trabajo(m)); }
    if (f.datos.audio) args.push('-map', '0:a:0', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', trabajo(w));
    const r = await consultar(args, atar); if (r.codigo) return { mal: r.registro };
    return { video: v ? m : '', wavs: f.datos.audio ? [w] : [], archivos: [m, w] };
  } };
}
// El resultado de verdad: la misma receta que se usa al convertir, sobre un pedacito
async function hacerMuestra(intentos, s, L, largo, borrar, atar, conVideo) { // s: nombre del archivo que sale
  let r = null; for (const pasos of intentos) { let ok = true; for (const p of pasos) { r = await consultar(p, atar); if (r.codigo) { ok = false; break; } } if (ok) break; }
  const archivos = [s, ...borrar]; if (!r || r.codigo) return { mal: r ? r.registro : 'sin receta', archivos };
  const b = +A.bytes(s), w = s.replace(/\.\w+$/, '_o.wav'), q = /\.gif$/.test(s) ? { codigo: 1 } : await consultar(['-i', trabajo(s), '-map', '0:a:0', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', trabajo(w)], atar); archivos.push(w); let video = conVideo ? s : '';
  if (conVideo && !/\.(mp4|m4v|mov|mkv|webm|3gp)$/.test(s)) { video = s.replace(/\.\w+$/, '_ver.mp4'); archivos.push(video); const x = await consultar(paraVer(trabajo(s), trabajo(video)), atar); if (x.codigo) return { mal: x.registro, archivos }; }
  return { video, wavs: q.codigo ? [] : [w], peso: b > 0 ? b / L * largo : null, archivos };
}
