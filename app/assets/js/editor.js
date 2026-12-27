// Editor de video y audio: línea de tiempo, vista en vivo y exportación.
let E = null; // {pr, medios, sel, t, suena, pps, atras:[], adel:[], panel}
const V = [$('vid0'), $('vid1')], mus = $('musica');
const clon = o => JSON.parse(JSON.stringify(o));
const HERR = {
  dividir: ['Dividir', '<path d="M12 3v18M7 8l-4 4 4 4M17 8l4 4-4 4"/>'], borrar: ['Borrar', '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'],
  agregar: ['Agregar', '<path d="M12 5v14M5 12h14"/>'], velocidad: ['Velocidad', '<path d="M4 17a9 9 0 1 1 16 0M12 14l4-5"/><circle cx="12" cy="15" r="1.6"/>'],
  volumen: ['Volumen', '<path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>'], girar: ['Girar', '<path d="M4 12a8 8 0 1 1 3 6.2M4 19v-5h5"/>'],
  encuadre: ['Encuadre', '<path d="M7 2v15h15M2 7h15v15"/>'], color: ['Color', '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 8h7M12 13h8.5M12 18h5"/>'],
  texto: ['Texto', '<path d="M5 7V4h14v3M12 4v16M9 20h6"/>'], logo: ['Logo', '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5.5-5 3.5 3 3-2.5 4.5 4"/>'],
  musica: ['Música', '<path d="M9 18V5l11-2v12"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="17.5" cy="15" r="2.6"/>'], sonido: ['Sonido', '<path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/>'],
  fundidos: ['Fundidos', '<path d="M3 18 9 6h6l6 12z"/>'], duplicar: ['Duplicar', '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'],
  antes: ['Adelantar', '<path d="M19 12H5m0 0 6-6m-6 6 6 6"/>'], despues: ['Atrasar', '<path d="M5 12h14m0 0-6-6m6 6-6 6"/>']
};

// ---------- abrir y cerrar ----------
function empezarEditar() { let lote = null; pedir('medios', 'editor', (f, que) => { lote = lote || []; llegaEditor(f, que, lote); }); }
function llegaEditor(f, que, lote) {
  if (que === 'nuevo') lote.push(f);
  if (!E && vista !== 'editor') { E = null; ir('editor'); preparando('Cargando ' + f.nombre); }
  if (que === 'cambio' && !f.datos) return preparando(`Cargando ${f.nombre}, ${Math.round(f.parte * 100)} %`);
  if (que !== 'listo') return;
  clearTimeout(lote.t); lote.t = setTimeout(() => {
    if (lote.some(x => !x.datos && !x.error)) return;
    const bien = lote.filter(x => x.datos && !x.error), mal = lote.filter(x => x.error); lote.length = 0;
    if (mal.length) cartel(mal[0].nombre + ': ' + mal[0].error);
    if (!bien.length) { preparando(''); if (!E) ir('inicio'); return; }
    if (E) agregarPartes(bien); else abrirEditor(bien);
  }, 120);
}
const parteNueva = f => ({ m: f.id, a: 0, b: f.datos.dur, vel: 1, vol: 100, giro: 0, espejo: false, z: 1, x: 0, y: 0 });
function abrirEditor(fs) {
  const video = fs.some(f => f.datos.video), van = video ? fs.filter(f => f.datos.video) : fs;
  E = { medios: {}, sel: -1, t: 0, suena: false, atras: [], adel: [], panel: '', cur: 0, pps: 30, tipo: video ? 'video' : 'audio',
    pr: { partes: van.map(parteNueva), forma: 'igual', modo: 'ajustar', color: { b: 100, c: 100, s: 100 }, fundidos: { ini: false, fin: false, entre: false, seg: .8 }, textos: [], logo: null, musica: null, sonido: { ruido: false, voz: false, nivelar: false, tono: 0 } } };
  fs.forEach(f => E.medios[f.id] = f);
  const mu = video && fs.find(f => !f.datos.video); if (mu) E.pr.musica = { m: mu.id, vol: 60, orig: 100, desde: 0 };
  const d = durProyecto(E.pr); E.pps = Math.max(.6, Math.min(60, innerWidth * (d < 12 ? .9 : 1.7) / d));
  if (vista !== 'editor') ir('editor');
  preparando(''); fs.forEach(prepararMedio); refrescar(); irA(0);
}
function agregarPartes(fs) {
  fs.forEach(f => E.medios[f.id] = f);
  if (E.tipo === 'video') { const mu = fs.find(f => !f.datos.video); fs = fs.filter(f => f.datos.video); if (mu) { cambiar(pr => pr.musica = { m: mu.id, vol: 60, orig: 100, desde: 0 }); cartel('El audio quedó como música de fondo'); } }
  if (fs.length) { const i = E.sel >= 0 ? E.sel + 1 : E.pr.partes.length; cambiar(pr => pr.partes.splice(i, 0, ...fs.map(parteNueva))); irA(inicioDe(i) + .01); }
  fs.forEach(prepararMedio); preparando('');
}
function preparando(t) { $('prep').textContent = t; $('prep').hidden = !t; }
async function prepararMedio(f) {
  if (!f.vista) { if (!seVe(f)) { const pon = () => preparando('Preparando la vista previa' + (f.vaVista ? ', ' + Math.round(f.vaVista * 100) + ' %' : '')); f.alVista = pon; pon(); } await hacerVisible(f); f.alVista = null; preparando(''); if (E && !f.vista) cartel('No se puede mostrar ' + f.nombre + ', pero sí se exporta'); if (E) { cargarParte(); } }
  f.alTira = () => { if (E && E.medios[f.id] === f && !estira) lineaTiempo(); }; await hacerTira(f); if (E) lineaTiempo();
}
function cerrarEditor() {
  parar(); for (const v of V) { v.removeAttribute('src'); v.load(); v.de = null; } mus.removeAttribute('src'); mus.load(); mus.de = null;
  if (E) Object.values(E.medios).forEach(soltar); E = null; cerrarPanel(); ir('inicio');
}
volverDe.editor = () => {
  if (E && E.panel) return cerrarPanel();
  if (!E || !E.atras.length) return cerrarEditor();
  abrirHoja('<h2>¿Salir del editor?</h2><p class="nota" style="margin-top:8px">Se pierden los cambios que no exportaste. Tus archivos originales no se tocan.</p><div class="par"><button class="chico" data-s>Salir</button><button class="grande" data-n>Seguir editando</button></div>', b => { cerrarHoja(); if ('s' in b.dataset) cerrarEditor(); });
};
alSalir.editor = () => parar();
alEntrar.editor = () => { if (E) { refrescar(); irA(E.t); } };

// ---------- cambios, deshacer y rehacer ----------
function anotar() { E.atras.push(JSON.stringify(E.pr)); if (E.atras.length > 60) E.atras.shift(); E.adel = []; }
function cambiar(fn) { anotar(); fn(E.pr); refrescar(); }
function pasar(de, a) { if (!de.length) return; a.push(JSON.stringify(E.pr)); E.pr = JSON.parse(de.pop()); E.sel = -1; parar(); refrescar(); irA(Math.min(E.t, durProyecto(E.pr))); sonidoNuevo(); if (E.panel) abrirPanel(E.panel); }
$('deshacer').onclick = () => E && pasar(E.atras, E.adel); $('rehacer').onclick = () => E && pasar(E.adel, E.atras);
function refrescar() {
  if (!E) return; const d = durProyecto(E.pr); $('ed-d').textContent = '/ ' + hora(d);
  $('deshacer').disabled = !E.atras.length; $('rehacer').disabled = !E.adel.length;
  if (E.t > d) E.t = Math.max(0, d - .02);
  escena(); lineaTiempo(); herramientas(); cargarParte();
}

// ---------- escena ----------
let SW = 0, SH = 0;
function escena() {
  const [w, h] = lienzoDe(E.pr, E.medios), c = $('visor').getBoundingClientRect(), k = Math.min((c.width - 20) / w, c.height / h);
  if (E.tipo === 'audio') { SW = c.width - 28; SH = Math.min(c.height, 340); } else { SW = w * k; SH = h * k; }
  const s = $('escena').style; s.width = SW + 'px'; s.height = SH + 'px'; s.background = E.tipo === 'audio' ? 'transparent' : '#000';
  $('esc-ondas').hidden = E.tipo !== 'audio'; $('esc-fondo').hidden = E.tipo === 'audio'; V.forEach(v => v.style.visibility = E.tipo === 'audio' ? 'hidden' : '');
  $('esc-fondo').style.filter = `blur(${Math.round(SW / 16)}px) brightness(.62)`;
  for (const v of V) if (v.p != null) colocar(v); verCapas();
}
function colocar(v) { // misma cuenta que usa el video final
  const p = E.pr.partes[v.p]; if (!p || E.tipo === 'audio') return; const d = E.medios[p.m].datos.video; if (!d) return;
  const q = encuadre(p, d, E.pr.modo, SW, SH), acostado = p.giro % 180;
  v.style.width = (acostado ? q.sh : q.sw) + 'px'; v.style.height = (acostado ? q.sw : q.sh) + 'px';
  v.style.left = q.izq + q.sw / 2 + 'px'; v.style.top = q.arr + q.sh / 2 + 'px';
  v.style.transform = `translate(-50%,-50%) ${p.espejo ? 'scaleX(-1) ' : ''}rotate(${p.giro}deg)`; v.style.filter = colorLut(E.pr.color) ? cssColor(E.pr.color) : '';
  v.style.objectFit = 'fill';
}
// Textos y logo: el mismo dibujo sirve para la vista y para exportar
const TONOS = ['#ffffff', '#0b0f16', '#5cf2b8', '#ffc94d', '#ff5f8f', '#4fa8ff', '#b88bff'];
const claro = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 140; };
function dibujarTexto(x, o, W, H) {
  const tam = Math.min(W, H) * o.tam / 100, ren = o.t.split('\n'); x.save(); x.font = `800 ${tam}px Titulos,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const lin = []; for (const r of ren) { let l = ''; for (const p of r.split(' ')) { const y = l ? l + ' ' + p : p; if (x.measureText(y).width > W * .92 && l) { lin.push(l); l = p; } else l = y; } lin.push(l); }
  const an = Math.max(...lin.map(l => x.measureText(l).width)), al = tam * 1.16, cx = o.x * W, cy = o.y * H, h = al * lin.length;
  if (o.estilo === 'caja') { x.fillStyle = o.color; const r = tam * .28, pw = tam * .42; x.beginPath(); x.roundRect(cx - an / 2 - pw, cy - h / 2 - tam * .16, an + pw * 2, h + tam * .32, r); x.fill(); x.fillStyle = claro(o.color) ? '#0b0f16' : '#fff'; }
  else x.fillStyle = o.color;
  if (o.estilo === 'sombra') { x.shadowColor = claro(o.color) ? 'rgba(0,0,0,.72)' : 'rgba(255,255,255,.6)'; x.shadowBlur = tam * .32; x.shadowOffsetY = tam * .05; }
  lin.forEach((l, i) => { const y = cy - h / 2 + al * (i + .5); if (o.estilo === 'borde') { x.lineJoin = 'round'; x.lineWidth = tam * .17; x.strokeStyle = claro(o.color) ? '#0b0f16' : '#fff'; x.strokeText(l, cx, y); } x.fillText(l, cx, y); });
  x.restore(); return { x: cx - an / 2 - tam * .4, y: cy - h / 2 - tam * .3, w: an + tam * .8, h: h + tam * .6 };
}
function dibujarLogo(x, l, W, H) { const im = E.logos[l.archivo]; if (!im) return null; const w = W * l.tam / 100, h = w * im.height / im.width; x.save(); x.globalAlpha = l.op / 100; x.drawImage(im, l.x * W - w / 2, l.y * H - h / 2, w, h); x.restore(); return { x: l.x * W - w / 2, y: l.y * H - h / 2, w, h }; }
let cajas = [];
function verCapas() {
  const c = $('esc-textos'); if (!E || E.tipo === 'audio') { c.width = 1; return; }
  const k = Math.min(2, devicePixelRatio || 1); c.width = SW * k; c.height = SH * k; const x = c.getContext('2d'); cajas = [];
  const { textos, logo } = E.pr; if (logo) { const r = dibujarLogo(x, logo, c.width, c.height); if (r) cajas.push({ r, k, que: logo, tipo: 'logo' }); }
  textos.forEach((o, i) => { if (!o.t.trim() || (E.t < o.a - .01 || E.t > o.b) && E.panel !== 'texto:' + i) return; const r = dibujarTexto(x, o, c.width, c.height); cajas.push({ r, k, que: o, tipo: 'texto', i });
    if (E.panel === 'texto:' + i) { x.strokeStyle = 'rgba(255,255,255,.75)'; x.setLineDash([7 * k, 6 * k]); x.lineWidth = 1.5 * k; x.strokeRect(r.x, r.y, r.w, r.h); } });
}
// Arrastrar en la escena mueve el texto, el logo o la imagen
{
  let agarre = null; const s = $('escena');
  s.onpointerdown = e => {
    if (!E) return; const c = s.getBoundingClientRect(), px = e.clientX - c.left, py = e.clientY - c.top; s.setPointerCapture(e.pointerId);
    const b = [...cajas].reverse().find(b => px * b.k >= b.r.x && px * b.k <= b.r.x + b.r.w && py * b.k >= b.r.y && py * b.k <= b.r.y + b.r.h), p = E.pr.partes[parteEn(E.t)[0]];
    agarre = { px, py, movio: false, b, p, x0: b ? b.que.x : p ? p.x : 0, y0: b ? b.que.y : p ? p.y : 0, antes: JSON.stringify(E.pr) };
  };
  s.onpointermove = e => {
    if (!agarre || !E) return; const c = s.getBoundingClientRect(), dx = e.clientX - c.left - agarre.px, dy = e.clientY - c.top - agarre.py;
    if (!agarre.movio && Math.hypot(dx, dy) < 6) return; agarre.movio = true;
    if (agarre.b) { const q = agarre.b.que; q.x = Math.max(.02, Math.min(.98, agarre.x0 + dx / SW)); q.y = Math.max(.02, Math.min(.98, agarre.y0 + dy / SH)); if (Math.abs(q.x - .5) < .015) q.x = .5; if (Math.abs(q.y - .5) < .015) q.y = .5; verCapas(); }
    else if (E.panel === 'encuadre' && agarre.p) { agarre.p.x = agarre.x0 + dx / SW; agarre.p.y = agarre.y0 + dy / SH; const q = encuadre(agarre.p, E.medios[agarre.p.m].datos.video, E.pr.modo, SW, SH); agarre.p.x = q.x; agarre.p.y = q.y; V.forEach(v => v.p != null && colocar(v)); }
  };
  s.onpointerup = () => {
    const g = agarre; agarre = null; if (!g || !E) return;
    if (g.movio) { if (JSON.stringify(E.pr) !== g.antes) { E.atras.push(g.antes); E.adel = []; $('deshacer').disabled = false; $('rehacer').disabled = true; } return; }
    if (g.b) abrirPanel(g.b.tipo === 'texto' ? 'texto:' + g.b.i : 'logo'); else $('ed-tocar').click();
  };
}

// ---------- reproductor ----------
let ac = null; const gan = [];
function audio() { // el volumen pasa por Web Audio: permite subir más de 100 % y hacer fundidos
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new AudioContext(); const an = ac.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = .72; an.connect(ac.destination); ac.an = an; [...V, mus].forEach((v, i) => { const g = ac.createGain(); ac.createMediaElementSource(v).connect(g).connect(an); gan[i] = g; }); ac.resume(); } catch (e) { ac = null; }
}
const inicioDe = i => E.pr.partes.slice(0, i).reduce((s, p) => s + durParte(p), 0);
function parteEn(t) { let s = 0; const P = E.pr.partes; for (let i = 0; i < P.length; i++) { const d = durParte(P[i]); if (t < s + d || i === P.length - 1) return [i, Math.max(0, Math.min(d, t - s)), s]; s += d; } return [0, 0, 0]; }
const urlDe = f => f.vistaSonido || f.vista;
function poner2(v, i, local) { // deja un reproductor listo en un punto de una parte
  const p = E.pr.partes[i], f = E.medios[p.m], u = urlDe(f); v.p = i; if (!u) return false;
  if (v.de !== u) { v.de = u; v.src = u; } const t = p.a + local * p.vel; v.playbackRate = v.defaultPlaybackRate = p.vel; v.preservesPitch = true;
  if (Math.abs(v.currentTime - t) > .03) v.currentTime = t; colocar(v); return true;
}
for (const v of V) {
  v.addEventListener('error', async () => { if (!v.error || !E || !v.src || v.p == null) return; const p = E.pr.partes[v.p]; if (!p) return; const f = E.medios[p.m]; if (f.noAnda) return; f.noAnda = true; f.vista = null; f.vistaSonido = null; v.de = null; preparando('Preparando la vista previa'); await hacerVisible(f); preparando(''); if (E) cargarParte(); });
  v.addEventListener('loadeddata', () => { if (!v.currentTime && v.paused) v.currentTime = .001; });
  v.addEventListener('seeked', () => { v.busca = false; if (E && !E.suena && v.sig != null && v === V[E.cur]) { const t = v.sig; v.sig = null; v.busca = true; v.currentTime = t; } });
}
function cargarParte() { // pausado: muestra el cuadro donde está el cursor
  if (!E || E.suena || !E.pr.partes.length) return; const [i, l] = parteEn(E.t), v = V[E.cur], p = E.pr.partes[i], u = urlDe(E.medios[p.m]); if (!u) return;
  V[1 - E.cur].style.opacity = 0; v.style.opacity = 1; v.p = i; if (v.de !== u) { v.de = u; v.src = u; v.busca = false; }
  const t = Math.min(p.a + l * p.vel, p.b - .02); if (v.busca) v.sig = t; else if (Math.abs(v.currentTime - t) > .008) { v.busca = true; v.currentTime = t; } colocar(v); luces();
}
function irA(t) { E.t = Math.max(0, Math.min(durProyecto(E.pr), t)); if (E.suena) parar(); cargarParte(); moverRollo(); reloj2(); verCapas(); marcarHerr(); }
// Si el video no arranca, se avisa; si sigue sin arrancar, se pasa a una copia liviana en vez de quedarse esperando
let traba = 0, trabaT = -1;
async function otraVista(f) {
  if (f.noAnda || f.haciendo) return; f.noAnda = true; f.vista = null; f.vistaSonido = null; V.forEach(v => { if (v.p != null && E.pr.partes[v.p] && E.pr.partes[v.p].m === f.id) v.de = null; });
  parar(); f.alVista = () => preparando('Preparando la vista previa' + (f.vaVista ? ', ' + Math.round(f.vaVista * 100) + ' %' : '')); f.alVista(); await hacerVisible(f); f.alVista = null; preparando('');
  if (!E) return; if (f.vista) { cargarParte(); tocar(); } else cartel('No se puede mostrar ' + f.nombre + ', pero sí se exporta');
}
function vigilarMarcha(ms, v) {
  if (v.currentTime !== trabaT) { if (traba === -1) preparando(''); trabaT = v.currentTime; traba = 0; vigilarMarcha.desde = ms; return; }
  const va = ms - (vigilarMarcha.desde || ms); if (va > 1500 && !traba) { traba = -1; preparando('Cargando el video'); }
  if (va > 8000) { traba = 0; trabaT = -1; preparando(''); const f = E.medios[E.pr.partes[v.p].m]; if (f.noAnda) { parar(); cartel('No se puede mostrar ' + f.nombre + ', pero sí se exporta'); } else otraVista(f); }
}
function tocar() {
  if (!E || !E.pr.partes.length) return;
  { const f = E.medios[E.pr.partes[parteEn(E.t)[0]].m]; if (!urlDe(f)) { if (f.haciendo) return cartel('Todavía se está preparando la vista previa'); return otraVista(f); } }
  traba = 0; trabaT = -1; vigilarMarcha.desde = 0; audio(); A.foco(); if (E.t >= durProyecto(E.pr) - .08) E.t = 0; E.suena = true;
  const [i, l] = parteEn(E.t), v = V[E.cur]; v.busca = false; v.sig = null; poner2(v, i, l); v.style.opacity = 1; V[1 - E.cur].style.opacity = 0; v.play().catch(() => parar()); siguiente(i);
  if (E.pr.musica) { const f = E.medios[E.pr.musica.m]; if (mus.de !== f.vista) { mus.de = f.vista; mus.src = f.vista; } mus.currentTime = (E.pr.musica.desde + E.t) % f.datos.dur; mus.play().catch(() => { }); }
  botonEd();
}
function siguiente(i) { const o = V[1 - E.cur]; o.pause(); if (i + 1 < E.pr.partes.length) poner2(o, i + 1, 0); else o.p = null; }
function parar() { const iba = E && E.suena; if (traba === -1) { traba = 0; preparando(''); } if (E) E.suena = false; V.forEach(v => v.pause()); mus.pause(); botonEd(); if (E) verCapas(); if (iba) marcarHerr(); }
function botonEd() { const s = E && E.suena; $('ed-tocar').innerHTML = s ? IC.pausa : IC.tocar; $('ed-tocar').setAttribute('aria-label', s ? 'Pausar' : 'Reproducir'); }
$('ed-tocar').onclick = () => { if (!E) return; if (E.suena) parar(); else tocar(); }; botonEd();
oir('oculta', () => { if (E && E.suena) parar(); });
function luces() { // fundidos y volumen en este instante
  const pr = E.pr, d = durProyecto(pr), [i, l] = parteEn(E.t), p = pr.partes[i], dp = durParte(p), fz = pr.fundidos, s = Math.min(fz.seg, d / 3), e = Math.min(s / 2, dp / 3); let k = 1;
  if (fz.ini) k = Math.min(k, E.t / s); if (fz.fin) k = Math.min(k, (d - E.t) / s);
  if (fz.entre && pr.partes.length > 1) { if (i) k = Math.min(k, l / e); if (i < pr.partes.length - 1) k = Math.min(k, (dp - l) / e); }
  k = Math.max(0, Math.min(1, k)); $('esc-negro').style.opacity = E.tipo === 'audio' ? 0 : 1 - k;
  const orig = pr.musica ? pr.musica.orig / 100 : 1; if (ac) { gan[E.cur].gain.value = p.vol / 100 * k * orig; gan[1 - E.cur].gain.value = 0; if (pr.musica) gan[2].gain.value = pr.musica.vol / 100 * Math.min(1, (d - E.t) / 1.2) * (fz.ini ? Math.min(1, E.t / s) : 1); }
  else V[E.cur].volume = Math.min(1, p.vol / 100 * k * orig);
}
let ultFondo = 0;
(function paso(ms) {
  requestAnimationFrame(paso); if (!E || vista !== 'editor' || !E.pr.partes.length) return; const v = V[E.cur];
  if (E.suena && v.p != null) {
    const p = E.pr.partes[v.p], ini = inicioDe(v.p); vigilarMarcha(ms, v); if (!E.suena) return;
    if (v.currentTime >= p.b - .025 || v.ended) {
      if (v.p + 1 < E.pr.partes.length) { const o = V[1 - E.cur]; if (o.p !== v.p + 1) poner2(o, v.p + 1, 0); E.cur = 1 - E.cur; o.play().catch(() => { }); o.style.opacity = 1; v.style.opacity = 0; v.pause(); E.t = inicioDe(o.p); luces(); siguiente(o.p); }
      else { parar(); E.t = durProyecto(E.pr); cargarParte(); moverRollo(); reloj2(); return; }
    } else E.t = ini + Math.max(0, v.currentTime - p.a) / p.vel;
    luces(); moverRollo(); reloj2(); if (E.pr.textos.length) verCapasSiCambian();
    if (E.pr.musica && !mus.seeking) { const f = E.medios[E.pr.musica.m], q = (E.pr.musica.desde + E.t) % f.datos.dur; if (Math.abs(mus.currentTime - q) > .3 && Math.abs(mus.currentTime - q) < f.datos.dur - 1) mus.currentTime = q; }
  }
  if (E.tipo === 'audio') return ondasVivas();
  if (ms - ultFondo > 110 && v.readyState >= 2 && v.p != null) { ultFondo = ms; const c = $('esc-fondo'), x = c.getContext('2d'), p = E.pr.partes[v.p]; if (!p) return; x.save(); x.translate(32, 32); if (p.espejo) x.scale(-1, 1); x.rotate(p.giro * Math.PI / 180); const k = 64 / Math.min(v.videoWidth || 1, v.videoHeight || 1); try { x.drawImage(v, -v.videoWidth * k / 2, -v.videoHeight * k / 2, v.videoWidth * k, v.videoHeight * k); } catch (e) { } x.restore(); }
})(0);
let capasVistas = ''; function verCapasSiCambian() { const s = E.pr.textos.map(o => E.t >= o.a && E.t <= o.b ? 1 : 0).join(''); if (s !== capasVistas) { capasVistas = s; verCapas(); } }
let barrasV = []; function ondasVivas() {
  const c = $('esc-ondas'), k = 2; if (c.width !== Math.round(SW * k)) { c.width = SW * k; c.height = SH * k; } const x = c.getContext('2d'), n = 40, w = c.width / n; x.clearRect(0, 0, c.width, c.height);
  let d = null; if (ac && E.suena) { d = new Uint8Array(ac.an.frequencyBinCount); ac.an.getByteFrequencyData(d); }
  const g = x.createLinearGradient(0, 0, c.width, 0); g.addColorStop(0, TEMAS[tema].a1); g.addColorStop(1, TEMAS[tema].a2); x.fillStyle = g;
  for (let i = 0; i < n; i++) { const o = d ? d[Math.floor(Math.pow(i / n, 1.7) * 170) + 1] / 255 : 0; barrasV[i] = Math.max(o, (barrasV[i] || 0) * .88); const h = Math.max(6 * k, barrasV[i] * c.height * .78); x.beginPath(); x.roundRect(i * w + w * .19, (c.height - h) / 2, w * .62, h, w * .31); x.fill(); }
}
function reloj2() { $('ed-t').textContent = hora(E.t, !E.suena); }

// ---------- línea de tiempo ----------
let mueveSolo = 0;
function moverRollo() { mueveSolo = performance.now(); $('rollo').scrollLeft = E.t * E.pps; }
$('rollo').addEventListener('pointerdown', () => { if (E && E.suena) parar(); mueveSolo = 0; });
$('rollo').addEventListener('touchstart', () => { mueveSolo = 0; }, { passive: true });
$('rollo').addEventListener('scroll', () => { if (!E || E.suena || estira || performance.now() - mueveSolo < 90) return; E.t = Math.max(0, Math.min(durProyecto(E.pr), $('rollo').scrollLeft / E.pps)); cargarParte(); reloj2(); verCapasSiCambian(); marcarHerr(); });
function zoom(k) { E.pps = Math.max(.4, Math.min(240, E.pps * k)); lineaTiempo(); moverRollo(); }
$('zmas').onclick = () => E && zoom(1.6); $('menos').onclick = () => E && zoom(1 / 1.6);
{ let d0 = 0, p0 = 0; const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); // pellizcar para acercar
  $('rollo').addEventListener('touchstart', e => { if (e.touches.length === 2 && E) { d0 = dist(e); p0 = E.pps; } }, { passive: true });
  $('rollo').addEventListener('touchmove', e => { if (e.touches.length === 2 && d0 && E) { e.preventDefault(); E.pps = Math.max(.4, Math.min(240, p0 * dist(e) / d0)); lineaTiempo(); moverRollo(); } }, { passive: false });
  $('rollo').addEventListener('touchend', () => { d0 = 0; }); }
function lineaTiempo() {
  if (!E) return; const pr = E.pr, d = durProyecto(pr), c = $('cinta'), pps = E.pps; c.style.width = d * pps + 'px'; let x = 0, h = '';
  const saltos = [.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600], sal = saltos.find(s => s * pps >= 62) || 1200; let r = ''; for (let t = 0; t <= d + .01; t += sal) r += `<span style="left:${t * pps}px">${hora(t, sal < 1)}</span>`;
  pr.partes.forEach((p, i) => {
    const f = E.medios[p.m], w = durParte(p) * pps, tot = f.datos.dur / p.vel * pps, off = -p.a / p.vel * pps, s = i === E.sel;
    h += `<div class="pte ${s ? 'sel' : ''}" data-p="${i}" style="left:${x}px;width:${w}px;${f.tira ? `background-image:url(${f.tira});background-size:${tot}px 100%;background-position:${off}px 0` : ''}">${p.vel !== 1 && w > 44 ? `<em>${String(p.vel).replace('.', ',')}x</em>` : ''}${s ? '<div class="a i" data-e="a"></div><div class="a d" data-e="b"></div>' : ''}</div>`; x += w;
  });
  pr.textos.forEach((o, i) => { h += `<button class="capa" data-tx="${i}" style="left:${o.a * pps}px;width:${Math.max(18, (Math.min(o.b, d) - o.a) * pps)}px;top:88px;background:${claro(o.color) ? o.color : '#c9d6e2'}">${esc(o.t || 'Texto')}</button>`; });
  if (pr.musica) h += `<button class="capa" data-mu style="left:0;width:${d * pps}px;top:111px;background:var(--piano)">${esc(E.medios[pr.musica.m].nombre)}</button>`;
  c.innerHTML = `<div id="regla">${r}</div>` + h;
}
let estira = null;
$('cinta').addEventListener('pointerdown', e => {
  const m = e.target.closest('[data-e]'); if (!m || !E) return; e.stopPropagation(); e.preventDefault(); if (E.suena) parar(); const p = E.pr.partes[E.sel];
  estira = { lado: m.dataset.e, x: e.clientX, v0: p[m.dataset.e], antes: JSON.stringify(E.pr), id: e.pointerId, ini: inicioDe(E.sel) }; $('cinta').setPointerCapture(e.pointerId);
});
$('cinta').addEventListener('pointermove', e => {
  if (!estira || e.pointerId !== estira.id) return; const p = E.pr.partes[E.sel], f = E.medios[p.m], d = (e.clientX - estira.x) / E.pps * p.vel;
  if (estira.lado === 'a') p.a = Math.max(0, Math.min(p.b - .15 * p.vel, estira.v0 + d)); else p.b = Math.min(f.datos.dur, Math.max(p.a + .15 * p.vel, estira.v0 + d));
  E.t = estira.lado === 'a' ? estira.ini + .001 : estira.ini + durParte(p) - .03; const w = durParte(p) * E.pps, el = $('cinta').querySelector('.pte.sel');
  if (el) { el.style.width = w + 'px'; el.style.backgroundPosition = -p.a / p.vel * E.pps + 'px 0'; } reloj2(); $('ed-d').textContent = '/ ' + hora(durProyecto(E.pr)); cargarParte();
});
const soltarEstira = () => { if (!estira) return; const s = estira; estira = null; if (JSON.stringify(E.pr) !== s.antes) { E.atras.push(s.antes); E.adel = []; } refrescar(); moverRollo(); };
$('cinta').addEventListener('pointerup', soltarEstira); $('cinta').addEventListener('pointercancel', soltarEstira);
$('cinta').addEventListener('click', e => {
  if (!E || e.target.closest('[data-e]')) return; const x = e.target.closest('[data-tx]'), p = e.target.closest('[data-p]');
  if (x) { irA(Math.max(E.pr.textos[+x.dataset.tx].a, Math.min(E.t, E.pr.textos[+x.dataset.tx].b - .05))); return abrirPanel('texto:' + x.dataset.tx); } if (e.target.closest('[data-mu]')) return abrirPanel('musica');
  if (p) { const i = +p.dataset.p; E.sel = E.sel === i ? -1 : i; toque(); if (E.sel >= 0) { const [j] = parteEn(E.t); if (j !== i) irA(inicioDe(i) + .01); } lineaTiempo(); herramientas(); }
});
$('rollo').addEventListener('click', e => { if (E && E.sel >= 0 && !e.target.closest('.pte,.capa')) { E.sel = -1; lineaTiempo(); herramientas(); } });

// ---------- herramientas ----------
function herramientas() {
  const v = E.tipo === 'video', s = E.sel >= 0;
  const l = s ? ['dividir', 'borrar', 'velocidad', 'volumen', ...(v ? ['girar', 'encuadre'] : []), 'duplicar', 'antes', 'despues', 'agregar'] : ['agregar', 'dividir', ...(v ? ['texto', 'musica', 'encuadre', 'girar', 'color', 'logo'] : ['musica']), 'sonido', 'fundidos', 'velocidad', 'volumen'];
  $('herr').innerHTML = l.map(k => `<button data-h="${k}">${svg(HERR[k][1])}${HERR[k][0]}</button>`).join(''); marcarHerr();
}
function marcarHerr() {
  if (!E) return; const [i, l] = parteEn(E.t), d = durParte(E.pr.partes[i] || { a: 0, b: 0, vel: 1 }), q = k => $('herr').querySelector(`[data-h=${k}]`);
  if (q('dividir')) q('dividir').disabled = l < .1 || l > d - .1; if (q('borrar')) q('borrar').disabled = E.pr.partes.length < 2;
  if (q('antes')) { q('antes').disabled = E.sel < 1; q('despues').disabled = E.sel >= E.pr.partes.length - 1; }
}
$('herr').onclick = e => {
  const b = e.target.closest('[data-h]'); if (!b || !E) return; const k = b.dataset.h, s = E.sel; if (E.suena) parar(); toque();
  if (k === 'agregar') { let lote = []; return pedir('medios', 'editor', (f, q) => llegaEditor(f, q, lote)); }
  if (k === 'dividir') { const [i, l] = parteEn(E.t); return cambiar(pr => { const p = pr.partes[i], c = p.a + l * p.vel, n = clon(p); p.b = c; n.a = c; pr.partes.splice(i + 1, 0, n); E.sel = i + 1; E.t += .001; }); }
  if (k === 'borrar') { cambiar(pr => { pr.partes.splice(s, 1); E.sel = -1; }); return irA(Math.min(inicioDe(Math.min(s, E.pr.partes.length - 1)) + .01, durProyecto(E.pr))); }
  if (k === 'duplicar') return cambiar(pr => { pr.partes.splice(s + 1, 0, clon(pr.partes[s])); E.sel = s + 1; });
  if (k === 'antes' || k === 'despues') { const n = s + (k === 'antes' ? -1 : 1); cambiar(pr => { const [p] = pr.partes.splice(s, 1); pr.partes.splice(n, 0, p); E.sel = n; }); return irA(inicioDe(n) + .01); }
  if (k === 'texto') { const d = durProyecto(E.pr); cambiar(pr => pr.textos.push({ t: 'Tu texto', tam: 11, color: '#ffffff', estilo: 'sombra', x: .5, y: .8, a: Math.min(E.t, Math.max(0, d - 1)), b: Math.min(d, Math.min(E.t, Math.max(0, d - 1)) + Math.max(4, d / 5)) })); return abrirPanel('texto:' + (E.pr.textos.length - 1)); }
  if (k === 'logo' && !E.pr.logo) return pedirLogo();
  if (k === 'musica' && !E.pr.musica) return pedirMusica();
  abrirPanel(k);
};
const pedirLogo = () => pedirImagen('logo', (im, d) => { if (!E) return; E.logos = E.logos || {}; E.logos[d.archivo] = im; cambiar(pr => pr.logo = { archivo: d.archivo, tam: 22, x: .84, y: .12, op: 100 }); abrirPanel('logo'); });
const pedirMusica = () => pedir('audio', 'musica', (f, q) => { if (!E || q === 'cambio') return; if (q === 'nuevo') return preparando('Cargando la música'); preparando(''); if (f.error || !f.datos.audio) return cartel(f.error || 'Ese archivo no tiene sonido'); E.medios[f.id] = f; cambiar(pr => pr.musica = { m: f.id, vol: 60, orig: pr.musica ? pr.musica.orig : 100, desde: 0 }); hacerVisible(f); abrirPanel('musica'); });

// ---------- paneles ----------
function cerrarPanel() { if (E) { E.panel = ''; } $('panel-ed').hidden = true; $('herr').hidden = false; $('linea').hidden = false; if (E) requestAnimationFrame(() => { if (E) { refrescar(); moverRollo(); } }); }
const cabezaP = (t, borrar) => `<div class="cabeza"><h2>${t}</h2>${borrar ? `<button class="redondo" data-quitar aria-label="Quitar">${IC.borrar}</button>` : ''}<button class="chico" data-listo style="background:var(--a1);color:var(--tinta)">Listo</button></div>`;
const barra = (id, t, min, max, paso, v, u) => `<div class="vol"><label for="${id}">${t}</label><span class="num" id="${id}-n">${u(v)}</span></div><input type="range" id="${id}" min="${min}" max="${max}" step="${paso}" value="${v}" style="--p:${(v - min) / (max - min) * 100}%">`;
function deslizar(id, u, fn) { const r = $(id); let antes = null; r.oninput = () => { if (antes == null) antes = JSON.stringify(E.pr); relleno(r); fn(+r.value); $(id + '-n').textContent = u(+r.value); }; r.onchange = () => { if (antes != null) { E.atras.push(antes); E.adel = []; $('deshacer').disabled = false; $('rehacer').disabled = true; antes = null; } }; }
const pc = v => v + ' %';
function abrirPanel(k) {
  if (!E) return; E.panel = k; const pr = E.pr, P = $('panel-ed'), s = E.sel >= 0, van = s ? [pr.partes[E.sel]] : pr.partes, p = van[0]; let h = '', luego = () => { };
  const [tipo, n] = k.split(':'), sobre = s || pr.partes.length < 2 ? '' : '<p class="nota" style="margin-top:4px">Se aplica a todas las partes. Para cambiar una sola, tocala antes en la línea de tiempo.</p>';
  if (tipo === 'velocidad') {
    h = cabezaP('Velocidad') + sobre + `<div class="fmts" id="p-vel">${[.25, .5, .75, 1, 1.25, 1.5, 2, 4].map(v => `<button data-v="${v}" aria-pressed="${p.vel === v}">${String(v).replace('.', ',')}x</button>`).join('')}</div>`;
  } else if (tipo === 'volumen') { h = cabezaP('Volumen') + sobre + barra('p-vol', 'Volumen', 0, 300, 5, p.vol, pc); luego = () => deslizar('p-vol', pc, v => { van.forEach(q => q.vol = Math.abs(v - 100) < 8 ? 100 : v); luces(); }); }
  else if (tipo === 'girar') h = cabezaP('Girar') + sobre + '<div class="fmts" style="grid-template-columns:repeat(3,1fr)"><button data-g="-90">A la izquierda</button><button data-g="90">A la derecha</button><button data-g="e">Espejo</button></div>'.replace(/<button/g, '<button style="font-size:15px"');
  else if (tipo === 'encuadre') {
    h = cabezaP('Encuadre') + `<div class="fmts" id="p-forma" style="grid-template-columns:repeat(3,1fr)">${[['igual', 'Original'], ['9:16', 'Reel 9:16'], ['16:9', 'YouTube 16:9'], ['1:1', 'Cuadrado'], ['4:5', 'Instagram 4:5'], ['4:3', 'Clásico 4:3']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${pr.forma === v}" style="font-size:14.5px;height:48px">${t}</button>`).join('')}</div>
      ${grupo('p-modo', [['ajustar', 'Entera'], ['llenar', 'Llenar el cuadro']], pr.modo)}` + barra('p-z', 'Acercar', 100, 400, 5, Math.round(p.z * 100), pc) + '<p class="nota">Arrastrá la imagen de arriba para moverla.</p>';
    luego = () => deslizar('p-z', pc, v => { const q = E.sel >= 0 ? pr.partes[E.sel] : null; (q ? [q] : pr.partes).forEach(r => { r.z = v / 100; }); V.forEach(w => w.p != null && colocar(w)); });
  } else if (tipo === 'color') {
    const c = pr.color; h = cabezaP('Color') + `<div class="dos" id="p-pre">${[['100,100,100', 'Natural'], ['104,112,130', 'Vivo'], ['106,96,82', 'Suave'], ['100,122,0', 'Blanco y negro']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${[c.b, c.c, c.s].join() === v}" style="font-size:14px">${t}</button>`).join('')}</div>` + barra('p-b', 'Brillo', 50, 160, 1, c.b, pc) + barra('p-c', 'Contraste', 50, 170, 1, c.c, pc) + barra('p-s', 'Intensidad', 0, 220, 1, c.s, pc);
    luego = () => [['p-b', 'b'], ['p-c', 'c'], ['p-s', 's']].forEach(([i, q]) => deslizar(i, pc, v => { pr.color[q] = v; V.forEach(w => w.p != null && colocar(w)); marcar('p-pre', [pr.color.b, pr.color.c, pr.color.s].join()); }));
  } else if (tipo === 'fundidos') { const f = pr.fundidos, u = v => (v / 10).toFixed(1).replace('.', ',') + ' s'; h = cabezaP('Fundidos') + llave('p-ini', 'Al empezar', 'Aparece de a poco.', f.ini) + llave('p-fin', 'Al terminar', 'Se apaga de a poco.', f.fin) + (pr.partes.length > 1 ? llave('p-ent', 'Entre las partes', 'Un parpadeo suave en cada corte.', f.entre) : '') + barra('p-seg', 'Duración', 3, 40, 1, Math.round(f.seg * 10), u); luego = () => deslizar('p-seg', u, v => pr.fundidos.seg = v / 10); }
  else if (tipo === 'sonido') { const o = pr.sonido, u = v => v === 0 ? 'Original' : (v > 0 ? '+' : '−') + Math.abs(v); h = cabezaP('Sonido') + llave('p-ruido', 'Limpiar ruido de fondo', '', o.ruido) + llave('p-voz', 'Realzar la voz', '', o.voz) + llave('p-nivelar', 'Emparejar el volumen', '', o.nivelar) + barra('p-tono', 'Tono, en semitonos', -8, 8, 1, o.tono, u) + '<p class="nota">Cambia el tono sin cambiar la velocidad: sirve para cantar más grave o más agudo.</p>'; luego = () => { deslizar('p-tono', u, v => pr.sonido.tono = v); const c = $('p-tono').onchange; $('p-tono').onchange = () => { c(); sonidoNuevo(); }; }; }
  else if (tipo === 'musica') { const m = pr.musica, f = E.medios[m.m], u = v => hora(v, true); h = cabezaP('Música', true) + `<div class="titulo" style="margin-top:8px"><span class="nota" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.nombre)}</span><button class="chico" data-otra>Cambiar</button></div>` + barra('p-mv', 'Volumen de la música', 0, 200, 5, m.vol, pc) + barra('p-mo', E.tipo === 'video' ? 'Volumen del video' : 'Volumen del audio original', 0, 200, 5, m.orig, pc) + barra('p-md', 'Empezar la música desde', 0, Math.max(1, Math.floor(f.datos.dur - 1)), .5, m.desde, u); luego = () => { deslizar('p-mv', pc, v => { pr.musica.vol = v; luces(); }); deslizar('p-mo', pc, v => { pr.musica.orig = v; luces(); }); deslizar('p-md', u, v => { pr.musica.desde = v; if (E.suena) mus.currentTime = v + E.t; }); }; }
  else if (tipo === 'logo') { const l = pr.logo; h = cabezaP('Logo o imagen', true) + barra('p-lt', 'Tamaño', 5, 100, 1, l.tam, pc) + barra('p-lo', 'Opacidad', 10, 100, 5, l.op, pc) + '<p class="nota">Arrastralo sobre el video para ubicarlo.</p>'; luego = () => { deslizar('p-lt', pc, v => { pr.logo.tam = v; verCapas(); }); deslizar('p-lo', pc, v => { pr.logo.op = v; verCapas(); }); }; }
  else if (tipo === 'texto') {
    const o = pr.textos[+n]; if (!o) return cerrarPanel(); const d = durProyecto(pr), u = v => hora(v, true);
    h = cabezaP('Texto', true) + `<textarea class="texto" id="p-tx" rows="2" style="padding:12px 15px;resize:none" aria-label="Texto">${esc(o.t)}</textarea>` + grupo('p-est', [['sombra', 'Sombra'], ['borde', 'Borde'], ['caja', 'Recuadro']], o.estilo) + `<div class="tonos" id="p-col">${TONOS.map(c => `<button data-v="${c}" aria-pressed="${o.color === c}" aria-label="Color ${c}" style="background:${c}"></button>`).join('')}</div>` + barra('p-tt', 'Tamaño', 4, 30, .5, o.tam, v => String(v).replace('.', ',')) + barra('p-ta', 'Aparece', 0, Math.max(.5, d - .5), .1, Math.min(o.a, d - .5), u) + barra('p-tb', 'Desaparece', .5, d, .1, Math.min(o.b, d), u) + '<p class="nota">Arrastralo sobre el video para ubicarlo.</p>';
    luego = () => {
      let antes = null; const t = $('p-tx'); t.oninput = () => { if (antes == null) antes = JSON.stringify(pr); o.t = t.value; verCapas(); }; t.onblur = () => { if (antes != null) { E.atras.push(antes); E.adel = []; antes = null; $('deshacer').disabled = false; } }; if (o.t === 'Tu texto') t.onfocus = () => { if (o.t === 'Tu texto') t.select(); };
      deslizar('p-tt', v => String(v).replace('.', ','), v => { o.tam = v; verCapas(); }); deslizar('p-ta', u, v => { o.a = Math.min(v, d - .5); if (o.b < o.a + .5) o.b = o.a + .5; irA(o.a + .01); }); deslizar('p-tb', u, v => { o.b = Math.max(v, o.a + .5); irA(o.b - .05); });
    };
  }
  P.innerHTML = h; P.hidden = false; P.scrollTop = 0; $('herr').hidden = true; $('linea').hidden = true; luego(); requestAnimationFrame(() => E && escena());
}
$('panel-ed').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !E) return; const g = b.parentElement.id, v = b.dataset.v, pr = E.pr, k = E.panel, van = E.sel >= 0 ? [E.sel] : pr.partes.map((_, i) => i), otra = () => { const y = $('panel-ed').scrollTop; abrirPanel(k); $('panel-ed').scrollTop = y; };
  if ('listo' in b.dataset) { if (k.startsWith('texto:') && !pr.textos[+k.slice(6)].t.trim()) pr.textos.splice(+k.slice(6), 1); return cerrarPanel(); }
  if ('quitar' in b.dataset) { const m = pr.musica; cambiar(q => { if (k === 'musica') q.musica = null; else if (k === 'logo') q.logo = null; else q.textos.splice(+k.slice(6), 1); }); if (m && k === 'musica') mus.pause(); return cerrarPanel(); }
  if ('otra' in b.dataset) return pedirMusica(); toque();
  if (b.dataset.g) { cambiar(q => van.forEach(i => { const p = q.partes[i]; if (b.dataset.g === 'e') p.espejo = !p.espejo; else p.giro = (p.giro + +b.dataset.g + 360) % 360; })); return; }
  if (g === 'p-vel') { const [i, l] = parteEn(E.t), f = l / durParte(pr.partes[i]); cambiar(q => van.forEach(j => q.partes[j].vel = +v)); irA(inicioDe(i) + f * durParte(E.pr.partes[i])); return otra(); }
  if (g === 'p-forma') { cambiar(q => { q.forma = v; if (v !== 'igual' && q.modo === 'ajustar' && !E.toco) q.modo = 'llenar'; q.partes.forEach(p => { p.x = p.y = 0; }); }); return otra(); }
  if (g === 'p-modo') { E.toco = true; cambiar(q => { q.modo = v; q.partes.forEach(p => { p.x = p.y = 0; }); }); return otra(); }
  if (g === 'p-pre') { const [x, y, z] = v.split(',').map(Number); cambiar(q => q.color = { b: x, c: y, s: z }); return otra(); }
  if (g === 'p-est' || g === 'p-col') { cambiar(q => q.textos[+k.slice(6)][g === 'p-est' ? 'estilo' : 'color'] = v); return otra(); }
  const fu = { 'p-ini': 'ini', 'p-fin': 'fin', 'p-ent': 'entre' }[b.id]; if (fu) { cambiar(q => q.fundidos[fu] = !q.fundidos[fu]); return otra(); }
  const so = { 'p-ruido': 'ruido', 'p-voz': 'voz', 'p-nivelar': 'nivelar' }[b.id]; if (so) { cambiar(q => q.sonido[so] = !q.sonido[so]); sonidoNuevo(); return otra(); }
});

// Las mejoras de sonido se escuchan de verdad: se arma una copia del archivo con el sonido ya procesado
let sonidoN = 0, sonidoQ = '';
async function sonidoNuevo() {
  if (!E) return; const yo = ++sonidoN, o = E.pr.sonido, f = filtroAudio({ ...o, vol: 100 }), suena = E.suena; if (sonidoQ) { A.dejarConsulta(sonidoQ); sonidoQ = ''; }
  const van = [...new Set(E.pr.partes.map(p => p.m))].map(i => E.medios[i]).filter(m => m.datos.audio);
  if (!f.length) { van.forEach(m => m.vistaSonido = null); preparando(''); if (suena) parar(); return cargarParte(); }
  preparando('Preparando el sonido');
  for (const m of van) {
    await hacerVisible(m); if (yo !== sonidoN || !E) return; const v = m.datos.video, base = m.proxy ? trabajo(m.proxy) : m.ruta, web = v && /^vp|av1/.test(v.codec) && !m.proxy, n = `${m.id}_son${yo}.${web ? 'webm' : v ? 'mp4' : 'm4a'}`;
    const r = await consultar(['-i', base, ...(v ? ['-map', '0:v:0', '-c:v', 'copy'] : []), '-map', '0:a:0', '-af', f.join(','), ...(web ? ['-c:a', 'libopus', '-b:a', '160k'] : ['-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart']), trabajo(n)], k => sonidoQ = k);
    if (yo !== sonidoN || !E) { A.borrar(n); return; } if (m.conSonido) A.borrar(m.conSonido); m.conSonido = n; m.vistaSonido = r.codigo ? null : enWeb(n);
  }
  sonidoQ = ''; preparando(''); if (E.suena) { parar(); tocar(); } else cargarParte();
}

// ---------- exportar ----------
const ex = Object.assign({ v: 'mp4', a: 'mp3', solo: false, lado: 'igual', fps: 'igual', cal: 'alta', wsp: false, peso: 16 }, guardado('exportar', {}));
$('exportar').onclick = () => { if (!E) return; if (E.suena) parar(); if (E.panel) cerrarPanel(); hojaExportar(); };
function hojaExportar() {
  const audioSolo = E.tipo === 'audio' || ex.solo, clase = audioSolo ? 'audio' : 'video', k = audioSolo ? ex.a : ex.v, F = FORMATOS[clase][k], [w, h] = lienzoDe(E.pr, E.medios), lado = Math.min(w, h), wsp = ex.wsp && F.c, grande = !audioSolo && !wsp && ex.lado !== 'igual' && +ex.lado > lado + 8;
  const fs = audioSolo ? ['mp3', 'm4a', 'wav', 'flac', 'ogg', 'opus', 'aac', 'wma'] : ['mp4', 'hevc', 'mov', 'mkv', 'webm', 'avi', 'ts', 'gif'];
  abrirHoja(`<h2>Exportar</h2>${E.tipo === 'video' ? grupo('x-solo', [['0', 'Video'], ['1', 'Solo el audio']], ex.solo ? '1' : '0') : ''}
    <div class="fmts" id="x-f">${fs.map(f => `<button data-v="${f}" aria-pressed="${f === k}">${FORMATOS[clase][f].n}</button>`).join('')}</div><p class="nota desc">${F.d}</p>
    ${wsp ? '' : (F.c || clase === 'video') && k !== 'gif' ? '<p class="rot" style="margin-top:10px">Calidad</p>' + grupo('x-c', [['alta', 'Alta'], ['buena', 'Buena'], ['liviana', 'Liviana']], ex.cal) : ''}
    ${audioSolo || wsp || k === 'gif' ? '' : `<p class="rot">Tamaño de la imagen</p><div class="fmts" id="x-l" style="grid-template-columns:repeat(3,1fr)">${[['igual', 'Original'], ['480', '480p'], ['720', '720p'], ['1080', '1080p'], ['1440', '1440p'], ['2160', '4K']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${ex.lado === v}" style="height:48px;font-size:15.5px">${t}</button>`).join('')}</div>`}
    ${grande ? `<p class="aviso" style="margin-top:10px">Tu video es de ${Math.round(lado)}p: agrandarlo no suma detalle. Sirve para subirlo a YouTube.</p>` : ''}
    ${F.c ? llave('x-w', 'Achicar para WhatsApp', '', ex.wsp) + (ex.wsp ? grupo('x-p', [['16', '16 MB'], ['32', '32 MB'], ['64', '64 MB'], ['100', '100 MB']], ex.peso) : '') : ''}
    <div class="par ancho"><button class="chico" id="x-ve">Ver cómo queda</button><button class="grande" id="x-ya">Guardar</button></div>`, b => {
    const g = b.parentElement.id, v = b.dataset.v; if (b.id === 'x-ya') { cerrarHoja(); return exportar(); } if (b.id === 'x-ve') { cerrarHoja(); return muestraExportar(); }
    if (g === 'x-solo') ex.solo = v === '1'; else if (g === 'x-f') ex[audioSolo ? 'a' : 'v'] = v; else if (g === 'x-c') ex.cal = v; else if (g === 'x-l') ex.lado = v; else if (g === 'x-p') ex.peso = +v; else if (b.id === 'x-w') ex.wsp = !ex.wsp; else return;
    guardar('exportar', ex); const y = $('hoja-c').scrollTop; hojaExportar(); $('hoja-c').style.animation = 'none'; $('hoja-c').scrollTop = y;
  });
}
// Arma la orden completa para un proyecto: medidas, textos y logo dibujados, y el chip si conviene
async function planExportar(pr, cal, id, limpiar) {
  const audioSolo = E.tipo === 'audio' || ex.solo, clase = audioSolo ? 'audio' : 'video', f = audioSolo ? ex.a : ex.v, F = FORMATOS[clase][f], ext = extDe(clase, f), out = trabajo(id + '.' + ext);
  const dur = durProyecto(pr), sal = { clase, fmt: f, lado: ex.lado, fps: ex.fps, cal, peso: ex.wsp && F.c ? ex.peso * dur / durProyecto(E.pr) : 0 }, capas = [];
  const plan = armarVideo(pr, E.medios, sal, out, []); if (plan.error) return plan;
  if (!audioSolo) {
    if (acelerar() && !sal.peso && conChip(f)) sal.chip = await probarChip(conChip(f), plan.W, plan.H);
    await letras(); const dib = (fn, a, b) => { const c = document.createElement('canvas'); c.width = plan.W; c.height = plan.H; fn(c.getContext('2d')); const n = `capa${capas.length}_${id}.png`; limpiar.push(n); capas.push({ ruta: A.escribirB64(n, c.toDataURL('image/png').split(',')[1]), a, b: Math.min(b, dur) }); };
    if (pr.logo) dib(x => dibujarLogo(x, pr.logo, plan.W, plan.H), 0, dur);
    pr.textos.forEach(o => { if (o.t.trim() && o.a < dur) dib(x => dibujarTexto(x, o, plan.W, plan.H), o.a, o.b); });
  }
  const r = armarVideo(pr, E.medios, sal, out, capas); (r.borrar || []).forEach(x => limpiar.push(x.split('/').pop())); return { ...r, clase, f, ext, out };
}
async function exportar() {
  const id = 'x' + Date.now(), limpiar = [], r = await planExportar(E.pr, ex.cal, id, limpiar); if (r.error) return cartel(r.error);
  const nom = limpio(E.medios[E.pr.partes[0].m].nombre).replace(/ editado$/, '') + ' editado', clase = r.f === 'gif' ? 'imagen' : r.clase;
  trabajar({ tipo: 'editor', verbo: 'Exportando', cola: [{ id, nombre: nom, ext: r.ext, clase, antes: 0 }], limpiar }, [{ id, nombre: nom, ext: r.ext, clase, salida: r.out, durUs: r.largo * 1e6, intentos: r.intentos }]);
}
// Exporta de verdad unos segundos, con cada calidad, para comparar antes de esperar todo
function muestraExportar() {
  const audioSolo = E.tipo === 'audio' || ex.solo, clase = audioSolo ? 'audio' : 'video', f = audioSolo ? ex.a : ex.v, F = FORMATOS[clase][f], dur = durProyecto(E.pr), conCal = !(ex.wsp && F.c) && f !== 'gif' && (F.c || clase === 'video'), [w, h] = lienzoDe(E.pr, E.medios), k = LARGO_VISTA / Math.min(w, h), t = E.t;
  const cals = conCal ? [['alta', 'Alta'], ['buena', 'Buena'], ['liviana', 'Liviana']] : [['asi', 'Así queda']];
  // La onda de todo el proyecto se arma con las de cada parte
  const total = { onda: new Uint8Array(600), ondaVa: 0 }, sumar = () => { let i = 0, s = 0, va = 600; for (const p of E.pr.partes) { const m = E.medios[p.m], d = durParte(p), h = Math.min(600, Math.round((s + d) / dur * 600)); for (; i < h; i++) { const t = p.a + (i / 600 * dur - s) * p.vel, j = m.onda ? Math.floor(t / m.datos.dur * m.onda.length) : 0; if (m.datos.audio && (!m.onda || j > m.ondaVa)) va = Math.min(va, i); total.onda[i] = m.onda ? Math.min(255, m.onda[Math.min(j, m.onda.length - 1)] * Math.sqrt(p.vol / 100)) : 0; } s += d; } total.ondaVa = va; };
  const medios = [...new Set(E.pr.partes.map(p => E.medios[p.m]))]; sumar(); alOir.add(sumar); Promise.all(medios.map(verOnda)).then(() => { sumar(); alOir.delete(sumar); });
  abrirComparar({ titulo: 'Cómo queda', onda: total, dur, desde: 0, hasta: dur, largo: audioSolo ? 8 : 4, pos: Math.max(0, t - 1), video: audioSolo ? null : [w * k, h * k], sel: conCal ? (cals.some(c => c[0] === ex.cal) ? ex.cal : 'alta') : 'asi',
    fuentes: cals.map(([c, n]) => ({ k: c, n, async hacer(t0, L, id) { const limpiar = [], r = await planExportar(recortarProyecto(E.pr, t0, t0 + L), c === 'asi' ? ex.cal : c, id, limpiar); if (r.error) return { mal: r.error }; return hacerMuestra(r.intentos, r.out.split('/').pop(), L, dur, limpiar, q => C && C.fichas.push(q), !audioSolo); } })),
    nota: () => 'Exportado de verdad, con todos tus cambios.', accion: c => 'Guardar' + (conCal ? `, calidad ${c}` : ' en el teléfono'), alUsar(c) { if (conCal) { ex.cal = c; guardar('exportar', ex); } ir('editor'); exportar(); }, volver: () => { ir('editor'); hojaExportar(); } });
}
alTerminar.editor = t => verResultados(t, 'Seguir editando', E ? 'editor' : 'inicio');
addEventListener('resize', () => { if (E && vista === 'editor') escena(); });
