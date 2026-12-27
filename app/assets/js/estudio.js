// Reproductor de estudio: forma de onda, tiempo exacto y velocidad. Lo usan el recorte, el reproductor,
// las comparaciones y la mezcladora; cada una le pasa de dónde sale el sonido.
const VELOCIDADES = [.25, .5, .75, 1, 1.25, 1.5, 2];
const nVel = v => String(v).replace('.', ',') + '×';
const icoSalto = n => svg(`<path d="${n < 0 ? 'M4.6 9.2A8.6 8.6 0 1 1 3.4 13M4 4.2v5.2h5.2' : 'M19.4 9.2A8.6 8.6 0 1 0 20.6 13M20 4.2v5.2h-5.2'}"/><text x="12" y="16.1" text-anchor="middle" fill="currentColor" stroke="none" style="font:800 8.6px Titulos,sans-serif">5</text>`, 28);

/* o: {onda, va, p, a, b, v0, v1}: alturas, hasta dónde se conocen, posición, tramo útil y ventana visible (de 0 a 1) */
function dibujarOnda(c, o) {
  const k = Math.min(2.5, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (!W || !H) return;
  if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
  const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H);
  const paso = o.paso || 4.2, an = paso * .62, n = Math.floor(W / paso), L = o.onda ? o.onda.length : 0, sale = [[], [], []];
  let tope = 70; if (L) { if (o.onda.topeVa !== o.va) { let m = 0; for (let i = 0; i < o.va; i++) if (o.onda[i] > m) m = o.onda[i]; o.onda.tope = m; o.onda.topeVa = o.va; } tope = Math.max(40, o.onda.tope); }
  for (let i = 0; i < n; i++) {
    const p0 = o.v0 + (o.v1 - o.v0) * i / n, p1 = o.v0 + (o.v1 - o.v0) * (i + 1) / n, m = (p0 + p1) / 2; let h = 2.6;
    if (L) { const a = Math.floor(p0 * L), b = Math.max(a + 1, Math.ceil(p1 * L)); let v = 0; for (let j = a; j < b && j < o.va; j++) if (o.onda[j] > v) v = o.onda[j]; h = Math.max(2.6, Math.pow(v / tope, 1.25) * H * .94); }
    sale[m < o.a || m > o.b ? 2 : m <= o.p ? 0 : 1].push([i * paso + (paso - an) / 2, h]);
  }
  const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, o.color || TEMAS[tema].a1); g.addColorStop(1, o.color || TEMAS[tema].a2);
  [g, 'rgba(214,238,255,.40)', 'rgba(214,238,255,.13)'].forEach((color, q) => { if (!sale[q].length) return; x.fillStyle = color; x.beginPath(); for (const [px, h] of sale[q]) x.roundRect(px, (H - h) / 2, an, h, an / 2); x.fill(); });
}

// Para manejar un <video> o <audio>: junta los pedidos de salto y no deja que se amontonen
function fuenteDe(v) {
  let sig = null, va = false; const salta = t => { if (va) { sig = t; return; } va = true; v.currentTime = t; };
  v.addEventListener('seeked', () => { va = false; if (sig != null) { const t = sig; sig = null; salta(t); } }); v.addEventListener('emptied', () => { va = false; sig = null; });
  return { t: () => sig != null ? sig : v.currentTime || 0, suena: () => !v.paused && !v.ended, tocar: () => { A.foco(); v.play().catch(() => { }); }, pausar: () => v.pause(), ir: salta, vel: x => { v.playbackRate = v.defaultPlaybackRate = x; v.preservesPitch = true; } };
}

const vivos = new Set();
/* m: fuente. op: {marcas: con manijas para recortar, fijo: segundos del tramo que se arrastra entero, alMarcar(cual,t,final), alMover(t), sinVel, sinSaltos} */
class Estudio {
  constructor(caja, m, op = {}) {
    this.m = m; this.op = op; this.dur = 1; this.a = 0; this.b = 1; this.v0 = 0; this.v1 = 1; this.o = null; this.vel = 1; this.visto = ''; this.arr = null;
    caja.classList.add('est');
    caja.innerHTML = `<div class="est-pista"><div class="est-cuadros" hidden></div><canvas class="est-onda" role="img" aria-label="Forma de onda"></canvas>
      ${op.marcas || op.fijo ? `<div class="est-marco ${op.fijo ? 'fijo' : ''}"></div>` : ''}<div class="est-aguja"></div>${op.marcas ? '<div class="est-asa" data-m="0" role="slider" aria-label="Comienzo" tabindex="0"></div><div class="est-asa" data-m="1" role="slider" aria-label="Final" tabindex="0"></div>' : ''}<output class="est-globo num" hidden></output></div>
      <div class="est-mando"><div class="est-t num"><span></span><small></small></div><div class="est-bot">${op.sinSaltos ? '' : `<button data-s="-5" aria-label="Cinco segundos atrás">${icoSalto(-5)}</button>`}<button class="tocar" aria-label="Reproducir"></button>${op.sinSaltos ? '' : `<button data-s="5" aria-label="Cinco segundos adelante">${icoSalto(5)}</button>`}</div>
      <div class="est-der">${op.sinVel ? `<small>${op.ayuda || ''}</small>` : '<button class="est-vel num" aria-label="Velocidad" aria-expanded="false">1×</button>'}</div></div>
      <div class="est-vels" hidden>${VELOCIDADES.map(v => `<button data-v="${v}" class="num" aria-pressed="${v === 1}">${nVel(v)}</button>`).join('')}</div>`;
    const q = s => caja.querySelector(s); this.caja = caja; this.pista = q('.est-pista'); this.cv = q('.est-onda'); this.cu = q('.est-cuadros'); this.ag = q('.est-aguja'); this.mar = q('.est-marco'); this.asas = [...caja.querySelectorAll('.est-asa')];
    this.gl = q('.est-globo'); this.tx = q('.est-t span'); this.tt = q('.est-t small'); this.bt = q('.tocar'); this.bv = q('.est-vel'); this.vs = q('.est-vels'); this.der = q('.est-der');
    this.bt.onclick = () => this.tocar();
    caja.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { toque(); this.ir(this.m.t() + +b.dataset.s); });
    if (this.bv) this.bv.onclick = () => { this.vs.hidden = !this.vs.hidden; this.bv.setAttribute('aria-expanded', !this.vs.hidden); };
    this.vs.onclick = e => { const b = e.target.closest('button'); if (b) { toque(); this.ponerVel(+b.dataset.v); this.bv.click(); } };
    this.gestos();
  }
  // o: donde está la onda (un archivo o una pista); da: {a, b, cuadros}
  abrir(o, dur, da = {}) { this.o = o; this.dur = Math.max(.05, dur); this.a = da.a || 0; this.b = da.b == null ? this.dur : da.b; this.v0 = 0; this.v1 = this.dur; this.visto = ''; this.ponerVel(1); this.tira(da.cuadros); this.tt.textContent = 'de ' + hora(this.dur, this.dur < 60); vivos.add(this); this.caja.classList.toggle('con-cuadros', !!da.conCuadros); this.cu.hidden = !da.conCuadros; pulsoEst(); }
  cerrar() { vivos.delete(this); this.o = null; clearTimeout(this.lupaT); }
  tira(u) { this.cu.style.backgroundImage = u ? `url(${u})` : ''; }
  tramo(a, b) { this.a = a; this.b = b; this.visto = ''; }
  ponerVel(v) { this.vel = v; if (this.m.vel) this.m.vel(v); if (this.bv) { this.bv.textContent = nVel(v); this.bv.classList.toggle('si', v !== 1); } [...this.vs.children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === v)); }
  tocar() {
    if (this.bloqueado) return; if (this.m.suena()) return this.m.pausar(); toque(); if (this.op.fijo) return this.m.tocar(); const t = this.m.t();
    if (t < this.a - .01 || t >= this.b - .06) this.m.ir(this.a); this.m.tocar();
  }
  ir(t) { this.m.ir(Math.max(this.a, Math.min(this.b - .02, t))); }
  aX(t) { return (t - this.v0) / (this.v1 - this.v0); }
  pintar() {
    if (!this.o) return; const m = this.m; let t = m.t(); const s = m.suena(), W = this.pista.clientWidth; if (!W) return;
    if (s && this.op.marcas && t >= this.b - .01) { m.pausar(); m.ir(this.a); t = this.a; }
    if (this.meta) { const [a, b] = this.meta, k = quieto ? 1 : .22; this.v0 += (a - this.v0) * k; this.v1 += (b - this.v1) * k; if (Math.abs(a - this.v0) + Math.abs(b - this.v1) < (this.v1 - this.v0) * .002) { [this.v0, this.v1] = this.meta; this.meta = null; } }
    if (s !== this.sonaba) { this.sonaba = s; this.bt.innerHTML = s ? IC.pausa : IC.tocar; this.bt.setAttribute('aria-label', s ? 'Pausar' : 'Reproducir'); this.caja.classList.toggle('suena', s); if (this.op.alSonar) this.op.alSonar(s); }
    this.tx.textContent = horaFina(this.op.fijo ? this.a + t : t);
    const tp = this.op.fijo ? this.a + t : t, clave = [Math.round(this.aX(tp) * W * 2), this.a, this.b, this.v0, this.v1, this.o.ondaVa, W, tema].join(); if (clave === this.visto) return; this.visto = clave;
    const D = this.dur; dibujarOnda(this.cv, { onda: this.o.onda, va: this.o.ondaVa || 0, p: tp / D, a: this.a / D - 1e-6, b: this.b / D + 1e-6, v0: this.v0 / D, v1: this.v1 / D });
    const xg = this.aX(tp) * W; this.ag.style.transform = `translateX(${xg}px)`; this.ag.style.visibility = xg < -2 || xg > W + 2 ? 'hidden' : ''; const xa = this.aX(this.a) * W, xb = this.aX(this.b) * W;
    if (this.mar) { const l = Math.max(-1, xa), r = Math.min(W + 1, xb); this.mar.style.left = l + 'px'; this.mar.style.width = Math.max(0, r - l) + 'px'; }
    if (this.asas.length) { this.asas[0].style.visibility = xa < -3 || xa > W + 3 ? 'hidden' : ''; this.asas[1].style.visibility = xb < -3 || xb > W + 3 ? 'hidden' : ''; this.asas[0].style.transform = `translateX(${xa}px)`; this.asas[1].style.transform = `translateX(${xb}px)`; }
    if (!this.cu.hidden) { const an = W * D / (this.v1 - this.v0); this.cu.style.backgroundSize = an + 'px 100%'; this.cu.style.backgroundPosition = -this.v0 / (this.v1 - this.v0) * W + 'px 0'; }
  }
  globo(t) { const g = this.gl; g.hidden = t == null; if (t == null) return; g.textContent = horaFina(t); const W = this.pista.clientWidth; g.style.left = Math.max(38, Math.min(W - 38, this.aX(t) * W)) + 'px'; }
  // Dejar el dedo quieto en una manija acerca la onda, para cortar justo donde va
  lupa(t) { const an = Math.max(6, this.dur / 16); if (this.dur < an * 1.8) return; const a = Math.max(0, Math.min(this.dur - an, t - an * this.aX(t))); this.meta = [a, a + an]; this.arr.lupa = true; toque(); }
  gestos() {
    const p = this.pista, tiempo = e => { const c = p.getBoundingClientRect(); return this.v0 + (e.clientX - this.arr.corr - c.left) / c.width * (this.v1 - this.v0); };
    p.onpointerdown = e => {
      if (!this.o || this.arr) return; p.setPointerCapture(e.pointerId); const c = p.getBoundingClientRect(), t = this.v0 + (e.clientX - c.left) / c.width * (this.v1 - this.v0), m = e.target.closest('.est-asa');
      const g = this.arr = { id: e.pointerId, corr: 0, que: m ? +m.dataset.m : this.op.fijo ? 'tramo' : 'aguja', sonaba: this.m.suena(), x: e.clientX };
      if (m) { g.corr = e.clientX - (c.left + this.aX(g.que ? this.b : this.a) * c.width); if (g.sonaba) this.m.pausar(); this.lupaT = setTimeout(() => this.arr === g && this.lupa(g.que ? this.b : this.a), 380); this.globo(g.que ? this.b : this.a); m.classList.add('agarra'); }
      else if (this.op.fijo) { const dentro = t >= this.a && t <= this.b; g.corr = dentro ? e.clientX - (c.left + this.aX(this.a) * c.width) : this.aX(this.a + this.op.fijo / 2) * c.width - this.aX(this.a) * c.width; if (!dentro) this.mover(tiempo(e)); }
      else { this.ir(t); this.globo(Math.max(this.a, Math.min(this.b, t))); }
    };
    p.onpointermove = e => {
      const g = this.arr; if (!g || g.id !== e.pointerId) return; if (Math.abs(e.clientX - g.x) > 3) { g.movio = true; if (!g.lupa) clearTimeout(this.lupaT); } if (!g.movio && g.que !== 'aguja') return; const t = tiempo(e);
      if (g.que === 'aguja') { this.ir(t); this.globo(Math.max(this.a, Math.min(this.b, t))); } else if (g.que === 'tramo') this.mover(t);
      else {
        this.op.alMarcar(g.que, t, false); this.globo(g.que ? this.b : this.a);
        if (g.lupa) { const c = p.getBoundingClientRect(), r = (e.clientX - c.left) / c.width, an = this.v1 - this.v0; if (r < .06 || r > .94) { const a = Math.max(0, Math.min(this.dur - an, this.v0 + (r < .5 ? -1 : 1) * an * .03)); this.v0 = a; this.v1 = a + an; } }
      }
    };
    const fin = e => { const g = this.arr; if (!g || g.id !== e.pointerId) return; this.arr = null; clearTimeout(this.lupaT); this.globo(null); this.asas.forEach(a => a.classList.remove('agarra')); if (g.lupa) this.meta = [0, this.dur]; if (typeof g.que === 'number') { if (g.movio) this.op.alMarcar(g.que, g.que ? this.b : this.a, true); } else if (g.que === 'tramo' && this.op.alMover) this.op.alMover(this.a); };
    p.onpointerup = fin; p.onpointercancel = fin;
    this.asas.forEach((h, i) => h.onkeydown = e => { const d = { ArrowLeft: -.1, ArrowRight: .1 }[e.key]; if (d) { e.preventDefault(); this.op.alMarcar(i, (i ? this.b : this.a) + d, true); } });
  }
  mover(t) { const L = this.b - this.a; this.a = Math.max(0, Math.min(this.dur - L, t)); this.b = this.a + L; this.globo(this.a); }
}
let pulsando = false;
function pulsoEst() { if (pulsando) return; pulsando = true; requestAnimationFrame(function paso() { if (!vivos.size) { pulsando = false; return; } requestAnimationFrame(paso); for (const e of vivos) e.pintar(); }); }

// Pantalla del video: muestra enseguida un cuadro real mientras carga, y un cartel si hay que preparar una copia
const pantallaHTML = (id, extra = '') => `<div class="pantalla" id="${id}-pant"><video id="${id}-video" poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" crossorigin="anonymous" playsinline></video><button class="est-gran" aria-label="Reproducir">${IC.tocar}</button><p class="est-carga" hidden></p>${extra}</div>`;
function ponerPantalla(id, f, t, est, alListo) {
  const p = $(id + '-pant'), v = $(id + '-video'), cg = p.querySelector('.est-carga'), hay = !!f.datos.video; p.hidden = !hay; p.classList.remove('listo'); p.style.backgroundImage = f.cartel ? `url(${f.cartel})` : f.mini ? `url(${f.mini})` : ''; cg.hidden = true; est.bloqueado = true; est.caja.classList.add('espera');
  if (hay && !f.cartel) { const q = f.datos.video, k = Math.min(1, 720 / Math.max(q.w, q.h)); cuadrosDe(f, [Math.max(t, Math.min(1, f.datos.dur / 4))], Math.round(q.w * k), Math.round(q.h * k), (_, u) => { f.cartel = u; if (!p.classList.contains('listo') && est.o === f) p.style.backgroundImage = `url(${u})`; }); }
  mostrarEn(v, f, t, u => { cg.hidden = true; if (!u) { cg.hidden = false; cg.textContent = 'No se puede mostrar acá, pero sí se convierte.'; return; } p.classList.add('listo'); est.bloqueado = false; est.caja.classList.remove('espera'); if (alListo) alListo(); },
    () => { const pon = () => { cg.textContent = 'Preparando una copia para verlo' + (f.vaVista ? ', ' + Math.round(f.vaVista * 100) + ' %' : ''); }; cg.hidden = false; pon(); f.alVista = pon; });
}
function sacarPantalla(id) { const v = $(id + '-video'); v.turno = (v.turno || 0) + 1; v.pause(); v.onerror = v.onloadeddata = null; v.removeAttribute('src'); v.load(); }

// ---------- reproductor completo: para escuchar o ver cualquier archivo, también los ya guardados ----------
let repE = null, repF = null;
async function abrirRepro(f, op = {}) {
  if (!repE) { $('rep-esc').innerHTML = pantallaHTML('rep'); repE = new Estudio($('rep-est'), fuenteDe($('rep-video'))); $('rep-pant').onclick = () => repE.tocar(); repE.op.alSonar = s => $('rep-pant').classList.toggle('suena', s); }
  repF = f; $('rep-t').textContent = sinExt(f.nombre); $('repro').hidden = false; $('rep-n').textContent = op.nota || ''; $('rep-acc').hidden = !op.uri; $('rep-esc').hidden = false;
  if (!f.datos) { f.datos = leerDatos((await consultar(['-i', f.ruta])).registro); if (repF !== f) return; if (!f.datos.audio && !f.datos.video) { cerrarRepro(); return op.uri ? A.abrir(op.uri, op.mime) : cartel('No se pudo abrir'); } f.datos.dur = f.datos.dur || 1; }
  $('rep-esc').hidden = !f.datos.video; $('rep-est').classList.toggle('grande-o', !f.datos.video);
  repE.abrir(f, f.datos.dur, {}); ponerPantalla('rep', f, 0, repE, () => { if (op.solo) repE.tocar(); }); verOnda(f); repF.op = op;
}
function cerrarRepro() { if (repF && repF.op && repF.op.uri) soltar(repF); repF = null; repE.cerrar(); sacarPantalla('rep'); $('repro').hidden = true; }
function verGuardado(r) { // un archivo que la app ya guardó en el teléfono
  if (/^(imagen)$/.test(r.clase)) return A.abrir(r.uri, r.mime);
  const id = 'g' + Date.now(); if (!A.abrirGuardado(id, r.uri)) return A.abrir(r.uri, r.mime);
  abrirRepro({ id, nombre: r.nombre, bytes: r.bytes, ruta: 'arch:' + id, web: A.webDe(id, r.nombre.split('.').pop() || r.ext), archivo: '' }, { uri: r.uri, mime: r.mime, solo: true, nota: peso(r.bytes) });
}
$('rep-x').onclick = cerrarRepro; $('repro').addEventListener('click', e => { if (e.target.id === 'repro') cerrarRepro(); });
$('rep-ab').onclick = () => { repE.m.pausar(); A.abrir(repF.op.uri, repF.op.mime); }; $('rep-co').onclick = () => { repE.m.pausar(); A.compartir(JSON.stringify([repF.op.uri]), repF.op.mime); };
oir('oculta', () => { for (const e of vivos) if (e.m.suena()) e.m.pausar(); });
