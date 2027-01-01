// Editor de video y audio: línea de tiempo, vista en vivo y exportación.
let alAbrir = null; // qué mostrar apenas entra el archivo (la letra, si se vino por "Himno con letra")
let E = null; // {pr, medios, sel, t, suena, pps, atras:[], adel:[], panel}
const V = [$('vid0'), $('vid1')], mus = $('musica');
const clon = o => JSON.parse(JSON.stringify(o));
const HERR = {
  dividir: ['Dividir', '<path d="M12 3v18M7 8l-4 4 4 4M17 8l4 4-4 4"/>'], borrar: ['Borrar', '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'],
  agregar: ['Agregar', '<path d="M12 5v14M5 12h14"/>'], velocidad: ['Velocidad', '<path d="M4 17a9 9 0 1 1 16 0M12 14l4-5"/><circle cx="12" cy="15" r="1.6"/>'],
  volumen: ['Volumen', '<path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>'], girar: ['Girar', '<path d="M4 12a8 8 0 1 1 3 6.2M4 19v-5h5"/>'],
  encuadre: ['Encuadre', '<path d="M7 2v15h15M2 7h15v15"/>'], color: ['Color', '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 8h7M12 13h8.5M12 18h5"/>'],
  texto: ['Texto', '<path d="M5 7V4h14v3M12 4v16M9 20h6"/>'], capas: ['Imágenes', '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5.5-5 3.5 3 3-2.5 4.5 4"/>'],
  musica: ['Música', '<path d="M9 18V5l11-2v12"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="17.5" cy="15" r="2.6"/>'], sonido: ['Sonido', '<path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/>'],
  fondo: ['Fondo', '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 17 5-5 4 4 3-3 6 5"/><circle cx="15.5" cy="8.5" r="1.5"/>'],
  estilo: ['Mi estilo', '<path d="m12 3.500 2.500 5.300 5.800.7-4.300 4 1.200 5.800L12 16.400l-5.200 2.900L8 13.500l-4.300-4 5.800-.7z"/>'],
  letra: ['Letra', '<path d="M4 6h16M7 11h10M4 16h16M8 20.5h8"/>'], extraer: ['Extraer', '<path d="M4 9v6M8 6v12M12 9v6M16 4v9m0 0 3-3m-3 3-3-3M13 20h7"/>'],
  filtros: ['Filtros', '<circle cx="9" cy="9.5" r="5.5"/><circle cx="15" cy="9.5" r="5.5"/><circle cx="12" cy="15" r="5.5"/>'], transi: ['Transiciones', '<rect x="3" y="5" width="11" height="14" rx="2.5"/><path d="M17 5h1.5A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5H17M7 12h4m0 0-1.8-1.8M11 12l-1.8 1.8"/>'],
  volver: ['Volver', '<path d="M15 5l-7 7 7 7"/>'],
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
    if (E) agregarPartes(bien); else { abrirEditor(bien); if (alAbrir) { const f = alAbrir; alAbrir = null; f(); } }
  }, 120);
}
// Los proyectos de versiones anteriores: un solo logo, y un parpadeo en todos los cortes
function alDia(pr) {
  if (pr.logo) pr.capas = [capaNueva({ archivo: pr.logo.archivo }, { tam: pr.logo.tam, x: pr.logo.x, y: pr.logo.y, op: pr.logo.op })]; delete pr.logo; pr.capas = pr.capas || []; pr.fx = { ...fx0(), ...pr.fx };
  if (pr.fundidos && pr.fundidos.entre) { pr.partes.forEach((p, i) => { if (i && !p.tr) p.tr = { k: 'negro', d: pr.fundidos.seg }; }); pr.fundidos.entre = false; } return pr;
}
const parteNueva = f => ({ m: f.id, a: 0, b: f.datos.dur, vel: 1, vol: 100, giro: 0, espejo: false, z: 1, x: 0, y: 0 });
function abrirEditor(fs, proy) { // proy: un proyecto guardado que se vuelve a abrir
  const video = fs.some(f => f.datos.video), van = video ? fs.filter(f => f.datos.video) : fs, id = proy ? proy.id : 'p' + Date.now();
  E = { id, nombre: proy ? proy.nombre : limpio(van[0].nombre), medios: {}, logos: proy ? proy.logos : {}, imagenes: [], sel: -1, t: 0, suena: false, atras: [], adel: [], panel: '', cur: 0, pps: 30, base: video ? 'video' : 'audio', enDisco: !!proy, varios: false,
    get tipo() { return this.pr.fondo ? 'video' : this.base; }, // un audio con un fondo elegido también es un video
    pr: { partes: van.map(parteNueva), forma: 'igual', modo: 'ajustar', color: { b: 100, c: 100, s: 100 }, fundidos: { ini: false, fin: false, entre: false, seg: .8 }, textos: [], capas: [], fx: fx0(), musica: null, letra: null, fondo: null, sonido: { ruido: false, voz: false, nivelar: false, tono: 0 } } };
  if (proy) { Object.assign(E.pr, alDia(proy.pr)); E.base = E.pr.partes.some(p => fs.find(f => f.id === p.m).datos.video) ? 'video' : 'audio'; E.imagenes = [...imagenesUsadas(E.pr)]; E.varios = !!(E.pr.fondo && E.pr.fondo.l.length > 1); }
  fs.forEach(f => { E.medios[f.id] = f; adoptar(f); });
  const mu = !proy && video && fs.find(f => !f.datos.video); if (mu) E.pr.musica = { m: mu.id, vol: 60, orig: 100, desde: 0 };
  E.guardado = JSON.stringify(E.pr); fijos = {}; fondoVisto = '';
  const d = durProyecto(E.pr), t = proy && proy.vista ? Math.min(d - .05, proy.vista.t || 0) : 0; E.pps = proy && proy.vista && proy.vista.pps || Math.max(.6, Math.min(60, innerWidth * (d < 12 ? .9 : 1.7) / d));
  if (vista !== 'editor') ir('editor');
  preparando(''); cargarFuentes(E.pr).then(() => E && E.id === id && verCapas()); fs.forEach(prepararMedio); for (const f of fs) if (f.datos.video && !f.mini) cuadrosDe(f, [Math.min(3, f.datos.dur / 4)], 192, 192, (i, u) => { f.mini = u; if (E && E.id === id && !estira) lineaTiempo(); }); refrescar(); irA(Math.max(0, t)); if (E.pr.musica || JSON.stringify(E.pr.sonido) !== '{"ruido":false,"voz":false,"nivelar":false,"tono":0}') sonidoNuevo();
}
function agregarPartes(fs) {
  fs.forEach(f => { E.medios[f.id] = f; adoptar(f); });
  if (E.base === 'video') { const mu = fs.find(f => !f.datos.video); fs = fs.filter(f => f.datos.video); if (mu) { cambiar(pr => pr.musica = { m: mu.id, vol: 60, orig: 100, desde: 0 }); cartel('El audio quedó como música de fondo'); } }
  if (fs.length) { const i = E.sel >= 0 ? E.sel + 1 : E.pr.partes.length; cambiar(pr => pr.partes.splice(i, 0, ...fs.map(parteNueva))); irA(inicioDe(i) + .01); }
  fs.forEach(prepararMedio); preparando('');
}
function preparando(t) { $('prep').textContent = t; $('prep').hidden = !t; }
async function prepararMedio(f) {
  if (!f.vista) { if (!seVe(f)) { const pon = () => preparando('Preparando la vista previa' + (f.vaVista ? ', ' + Math.round(f.vaVista * 100) + ' %' : '')); f.alVista = pon; pon(); } await hacerVisible(f); f.alVista = null; preparando(''); if (E && !f.vista) cartel('No se puede mostrar ' + f.nombre + ', pero sí se exporta'); if (E) { cargarParte(); } }
  f.alTira = () => { if (E && E.medios[f.id] === f && !estira) lineaTiempo(); }; await hacerTira(f); if (E) lineaTiempo();
}
function vaciarEditor() { // guarda y suelta todo, sin cambiar de pantalla
  if (!E) return; dejarProyecto(); for (const v of V) { v.removeAttribute('src'); v.load(); v.de = null; v.p = null; } mus.removeAttribute('src'); mus.load(); mus.de = null; vf.removeAttribute('src'); vf.load(); vf.de = null; soltarCapasV(); sinCruce();
  const x = E; E = null; Object.values(x.medios).forEach(soltar); $('panel-ed').hidden = true; $('herr').hidden = $('linea').hidden = false;
}
function cerrarEditor() { const g = E && (E.enDisco || JSON.stringify(E.pr) !== E.guardado); vaciarEditor(); if (g) cartel('Guardado en Proyectos'); ir(g ? 'proyectos' : 'inicio'); }
volverDe.editor = () => { if (E && E.panel) return cerrarPanel(); cerrarEditor(); };
// Fuera del editor se sueltan los decodificadores: los teléfonos tienen pocos, y los necesita el reproductor o la exportación
function soltarVideos() { for (const v of [...V, vf, mus]) { if (!v.de) continue; v.removeAttribute('src'); v.load(); v.de = null; v.busca = false; v.sig = null; } V.forEach(v => v.p = null); soltarCapasV(); }
alSalir.editor = v => { parar(); if (v !== 'letra') soltarVideos(); };
alEntrar.editor = () => { if (E) { refrescar(); irA(E.t); } };

// ---------- cambios, deshacer y rehacer ----------
function anotar() { E.atras.push(JSON.stringify(E.pr)); if (E.atras.length > 60) E.atras.shift(); E.adel = []; }
function cambiar(fn) { const de = E.pr.letra ? clon(E.pr) : null; anotar(); fn(E.pr); if (de) acompanar(de, E.pr); refrescar(); }
function pasar(de, a) { if (!de.length) return; a.push(JSON.stringify(E.pr)); E.pr = JSON.parse(de.pop()); E.sel = -1; parar(); cargarFuentes(E.pr).then(() => E && verCapas()); refrescar(); irA(Math.min(E.t, durProyecto(E.pr))); sonidoNuevo(); if (E.panel) abrirPanel(E.panel); }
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
  $('esc-ondas').hidden = E.tipo !== 'audio'; $('esc-fondo').hidden = E.tipo === 'audio'; V.forEach(v => v.style.visibility = E.tipo === 'audio' || E.pr.fondo ? 'hidden' : ''); if (E.pr.fondo) $('esc-fondo').hidden = true;
  $('esc-fondo').style.filter = `blur(${Math.round(SW / 16)}px) brightness(.62)`;
  for (const v of V) if (v.p != null) colocar(v); verEfectos(); verFondo(); verCapas();
}
function colocar(v) { // misma cuenta que usa el video final
  const p = E.pr.partes[v.p]; if (!p || E.tipo === 'audio') return; const d = E.medios[p.m].datos.video; if (!d) return;
  const q = encuadre(p, d, E.pr.modo, SW, SH), acostado = p.giro % 180;
  v.style.width = (acostado ? q.sh : q.sw) + 'px'; v.style.height = (acostado ? q.sw : q.sh) + 'px';
  v.style.left = q.izq + q.sw / 2 + 'px'; v.style.top = q.arr + q.sh / 2 + 'px';
  v.style.transform = `translate(-50%,-50%) ${p.espejo ? 'scaleX(-1) ' : ''}rotate(${p.giro}deg)`;
  v.style.objectFit = 'fill';
}
// Textos y logo: el mismo dibujo sirve para la vista y para exportar
const TONOS = ['#ffffff', '#0b0f16', '#5cf2b8', '#ffc94d', '#ff5f8f', '#4fa8ff', '#b88bff'];
const claro = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 140; };
function dibujarTexto(x, o, W, H, mov) {
  const tam = Math.min(W, H) * o.tam / 100, ren = o.t.split('\n'); x.save(); x.font = fuenteCss(o.fuente, tam);
  const lin = []; for (const r of ren) { let l = ''; for (const p of r.split(' ')) { const y = l ? l + ' ' + p : p; if (x.measureText(y).width > W * .92 && l) { lin.push(l); l = p; } else l = y; } lin.push(l); } x.restore();
  return pintarRenglones(x, lin, { ...o, tam, al: tam * (o.fuente && o.fuente !== 'titulos' ? 1.28 : 1.16), cx: o.x * W, cy: o.y * H, mov });
}
let cajas = [];
const fuentesListas = new Set(['titulos']); // una fuente recién elegida puede no estar cargada: se dibuja de nuevo cuando llega
function pedirFuentes(pr) { const f = [...(pr.letra ? [pr.letra.fuente] : []), ...pr.textos.map(o => o.fuente)].filter(x => x && !fuentesListas.has(x)); if (!f.length) return; f.forEach(x => fuentesListas.add(x)); Promise.all(f.map(cargarFuente)).then(() => E && verCapas()).catch(() => { }); }
function verCapas() {
  if (E) pedirFuentes(E.pr);
  const c = $('esc-textos'); if (!E || E.tipo === 'audio') { c.width = 1; return; }
  const k = Math.min(2, devicePixelRatio || 1); c.width = SW * k; c.height = SH * k; const x = c.getContext('2d'); cajas = [];
  const { textos } = E.pr, marco = r => { x.strokeStyle = 'rgba(255,255,255,.7)'; x.setLineDash([7 * k, 6 * k]); x.lineWidth = 1.5 * k; x.strokeRect(r.x, r.y, r.w, r.h); x.setLineDash([]); };
  if (E.pr.fx.bor) pintarBordes(x, c.width, c.height, E.pr.fx.bor); verImagenes(x, c.width, c.height, k, marco);
  const L = E.pr.letra; if (L && (letraSeVe(E.pr) || E.panel === 'letra' && L.igual)) { // en el panel siempre se ve alguna, para elegir la fuente mirándola
    let i = estrofaEn(L, E.t), k2 = 1, mov = null; if (i >= 0) { if (E.suena) { const e = L.estrofas[i], q = momentoDe(L, e.t, e.a, e.b, E.t); k2 = q.al; mov = q.mov; } } else if (E.panel === 'letra' && !E.suena) i = estrofaVista(L);
    if (i >= 0 && k2 > .01) { x.globalAlpha = k2; const r = dibujarEstrofa(x, L, L.estrofas[i], c.width, c.height, mov); x.globalAlpha = 1; if (r) { cajas.push({ r, k, que: L, tipo: 'letra' }); if (E.panel === 'letra' && !E.suena) { marco(r); verElegidas(x, L, i, c.width, c.height, k); } } }
  }
  textos.forEach((o, i) => { if (!o.t.trim() || (E.t < o.a - .01 || E.t > o.b) && E.panel !== 'texto:' + i) return; const q = E.suena ? momentoDe(o, o.t, o.a, o.b, E.t) : { al: 1, mov: null }; x.globalAlpha = q.al; const r = dibujarTexto(x, o, c.width, c.height, q.mov); x.globalAlpha = 1; cajas.push({ r, k, que: o, tipo: 'texto', i }); if (E.panel === 'texto:' + i && !E.suena) marco(r); });
}
// Arrastrar en la escena mueve el texto, el logo o la imagen
{
  let agarre = null; const s = $('escena');
  s.onpointerdown = e => {
    if (!E) return; const c = s.getBoundingClientRect(), px = e.clientX - c.left, py = e.clientY - c.top; if (E.gotero && E.panel.startsWith('capa:')) return gotear(px, py); s.setPointerCapture(e.pointerId);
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
    if (g.b && g.b.tipo === 'letra' && E.panel === 'letra' && !E.suena && tocarSigno(g.px * g.b.k, g.py * g.b.k)) { toque(); verCapas(); return otraVezPanel(); }
    if (g.b) { if (g.b.tipo === 'capa' && E.panel !== 'capa:' + g.b.i) solapa = 'tam'; abrirPanel(g.b.i != null ? g.b.tipo + ':' + g.b.i : g.b.tipo); } else $('ed-tocar').click();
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
// En pausa, el círculo de una transición se vuelve a pintar cuando llega el cuadro
function recruzar() { const u = E && !E.suena && E.ultCruce; if (u && u[0].k === 'circulo') for (const ms of [0, 90, 280]) setTimeout(() => { if (E && !E.suena && E.ultCruce === u) verCruce(u[0], marcos[u[1]], marcos[1 - u[1]]); }, ms); }
for (const v of V) {
  v.addEventListener('error', async () => { if (!v.error || !E || !v.src || v.p == null) return; const p = E.pr.partes[v.p]; if (!p) return; const f = E.medios[p.m]; if (f.noAnda) return; f.noAnda = true; f.vista = null; f.vistaSonido = null; v.de = null; preparando('Preparando la vista previa'); await hacerVisible(f); preparando(''); if (E) cargarParte(); });
  v.addEventListener('loadeddata', () => { if (!v.currentTime && v.paused) v.currentTime = .001; });
  v.addEventListener('seeked', () => { v.busca = false; if (E && !E.suena && v.sig != null) { const t = v.sig; v.sig = null; v.busca = true; v.currentTime = t; } else recruzar(); });
  v.addEventListener('loadeddata', recruzar);
}
function cargarParte() { // pausado: muestra el cuadro donde está el cursor
  if (!E || E.suena || !E.pr.partes.length) return; const [i, l] = parteEn(E.t), p = E.pr.partes[i], u = urlDe(E.medios[p.m]); if (!u) return; if (V[E.cur].de !== u && V[1 - E.cur].de === u) E.cur = 1 - E.cur; // el otro reproductor ya lo tiene abierto
  const v = V[E.cur];
  const o = V[1 - E.cur], c = E.tipo === 'video' ? cruceEn(E.pr, E.t) : null, buscar = (w, k, u, t) => { w.p = k; if (w.de !== u) { w.de = u; w.src = u; w.busca = false; } if (w.busca) w.sig = t; else if (Math.abs(w.currentTime - t) > .008) { w.busca = true; w.currentTime = t; } colocar(w); };
  buscar(v, i, u, Math.min(p.a + l * p.vel, p.b - .02)); v.style.opacity = 1; const j = c ? (i === c.i ? i - 1 : c.i) : -1, q = c && E.pr.partes[j], u2 = q && urlDe(E.medios[q.m]);
  if (u2) { buscar(o, j, u2, tope(j < i ? q.b + (E.t - c.corte) * q.vel : q.a - (c.corte - E.t) * q.vel, 0, E.medios[q.m].datos.dur - .04)); o.style.opacity = 1; const s = j < i ? 1 - E.cur : E.cur; E.ultCruce = [c, s]; verCruce(c, marcos[s], marcos[1 - s]); } else { E.ultCruce = null; o.style.opacity = 0; sinCruce(); } luces();
}
function irA(t) { E.t = Math.max(0, Math.min(durProyecto(E.pr), t)); if (E.suena) parar(); cargarParte(); if (E.pr.capas.length) moverVideos(); moverRollo(); reloj2(); verCapas(); verFondo(); marcarHerr(); if (vista === 'letra') sigueLetra(); }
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
  traba = 0; trabaT = -1; vigilarMarcha.desde = 0; E.cruza = null; sinCruce(); audio(); A.foco(); if (E.t >= durProyecto(E.pr) - .08) E.t = 0; E.suena = true;
  const [i, l] = parteEn(E.t); { const u = urlDe(E.medios[E.pr.partes[i].m]); if (V[E.cur].de !== u && V[1 - E.cur].de === u) E.cur = 1 - E.cur; } const v = V[E.cur]; v.busca = false; v.sig = null; poner2(v, i, l); v.style.opacity = 1; V[1 - E.cur].style.opacity = 0; v.play().catch(() => parar()); siguiente(i);
  if (E.pr.musica && E.medios[E.pr.musica.m].vista) { const f = E.medios[E.pr.musica.m]; if (mus.de !== f.vista) { mus.de = f.vista; mus.src = f.vista; } mus.currentTime = (E.pr.musica.desde + E.t) % f.datos.dur; mus.play().catch(() => { }); }
  botonEd();
}
// La que sigue espera lista en su primer cuadro; si hay una transición, un poquito antes
const antesDe = i => Math.min(durTr(E.pr, i) / 2, E.pr.partes[i].a / E.pr.partes[i].vel);
function siguiente(i) { const o = V[1 - E.cur]; o.pause(); if (i + 1 < E.pr.partes.length) poner2(o, i + 1, -antesDe(i + 1)); else o.p = null; }
function cruzar(v) { // lleva la transición mientras se reproduce
  const p = E.pr.partes[v.p], c = E.cruza; if (c) { c.q = (E.t - c.corte) / c.d + .5; if (c.q >= 1) { c.sale.pause(); c.sale.style.opacity = 0; E.cruza = null; sinCruce(); siguiente(v.p); } else { if (c.entra.paused && E.t >= c.corte - c.antes) c.entra.play().catch(() => { }); verCruce(c, marcos[V.indexOf(c.sale)], marcos[V.indexOf(c.entra)]); } return; }
  const i = v.p + 1; if (i >= E.pr.partes.length) return; const d = durTr(E.pr, i), corte = inicioDe(i); if (!d || E.t < corte - d / 2) return; const o = V[1 - V.indexOf(v)], antes = antesDe(i), t = E.pr.partes[i].a - Math.min(antes, corte - E.t) * E.pr.partes[i].vel;
  if (o.p !== i) poner2(o, i, -antes); if (Math.abs(o.currentTime - t) > .12) o.currentTime = t; o.style.opacity = 1; E.cruza = { k: E.pr.partes[i].tr.k, i, d, corte, antes, sale: v, entra: o, q: 0 }; verCruce(E.cruza, marcos[V.indexOf(v)], marcos[V.indexOf(o)]);
}
function parar() { const iba = E && E.suena; if (E) { E.hasta = 0; E.cruza = null; } if (traba === -1) { traba = 0; preparando(''); } if (E) E.suena = false; V.forEach(v => v.pause()); mus.pause(); vf.pause(); botonEd(); if (E && vista !== 'letra') { if (iba && E.pr.capas.length) moverVideos(); verCapas(); verFondo(); if (iba && E.panel === 'letra' && ambito !== 'todo') otraVezPanel(); } if (iba) marcarHerr(); }
function botonEd() { const s = E && E.suena; $('le-tocar').innerHTML = s ? IC.pausa : IC.tocar; $('le-tocar').setAttribute('aria-label', s ? 'Pausar' : 'Reproducir'); $('ed-tocar').innerHTML = s ? IC.pausa : IC.tocar; $('ed-tocar').setAttribute('aria-label', s ? 'Pausar' : 'Reproducir'); }
$('ed-tocar').onclick = () => { if (!E) return; if (E.suena) parar(); else tocar(); }; botonEd();
oir('oculta', () => { if (E && E.suena) parar(); });
function luces() { // fundidos y volumen en este instante
  const pr = E.pr, d = durProyecto(pr), [i, l] = parteEn(E.t), p = pr.partes[i], dp = durParte(p), fz = pr.fundidos, s = Math.min(fz.seg, d / 3); let k = 1, kv = 1;
  if (fz.ini) k = Math.min(k, E.t / s); if (fz.fin) k = Math.min(k, (d - E.t) / s);
  for (const [j, x] of [[i, l], [i + 1, dp - l]]) { const t = j < pr.partes.length ? durTr(pr, j) : 0; if (t && !sigueDe(pr, j)) kv = Math.min(kv, x / Math.min(.25, t / 2)); } // el sonido de una parte se apaga y el de la otra aparece
  k = tope(k); kv = tope(kv); $('esc-negro').style.opacity = E.tipo === 'audio' ? 0 : 1 - k;
  const orig = pr.musica ? pr.musica.orig / 100 : 1; if (ac) { gan[E.cur].gain.value = p.vol / 100 * k * kv * orig; gan[1 - E.cur].gain.value = 0; if (pr.musica) gan[2].gain.value = pr.musica.vol / 100 * Math.min(1, (d - E.t) / 1.2) * (fz.ini ? Math.min(1, E.t / s) : 1); }
  else V[E.cur].volume = Math.min(1, p.vol / 100 * k * kv * orig);
}
let ultFondo = 0;
(function paso(ms) {
  requestAnimationFrame(paso); if (!E || vista !== 'editor' && vista !== 'letra' || !E.pr.partes.length) return; const v = V[E.cur];
  if (E.suena && v.p != null) {
    const p = E.pr.partes[v.p], ini = inicioDe(v.p); vigilarMarcha(ms, v); if (!E.suena) return; if (E.hasta && E.t >= E.hasta) return parar();
    if (v.currentTime >= p.b - .025 || v.ended) {
      if (v.p + 1 < E.pr.partes.length) { const o = V[1 - E.cur]; if (o.p !== v.p + 1) poner2(o, v.p + 1, 0); E.cur = 1 - E.cur; o.play().catch(() => { }); o.style.opacity = 1; E.t = inicioDe(o.p); luces(); if (!E.cruza) { v.style.opacity = 0; v.pause(); siguiente(o.p); } }
      else { parar(); E.t = durProyecto(E.pr); cargarParte(); moverRollo(); reloj2(); return; }
    } else E.t = ini + Math.max(0, v.currentTime - p.a) / p.vel;
    luces(); if (!E.pr.fondo && E.pr.partes.length > 1) cruzar(V[E.cur]); moverRollo(); reloj2(); const hayV = E.pr.capas.length && moverVideos(); if (hayV) verCapas(); else if (E.pr.textos.length || E.pr.letra || E.pr.capas.length) verCapasSiCambian(); if (vista === 'letra') sigueLetra();
    if (E.pr.musica && !mus.seeking) { const f = E.medios[E.pr.musica.m], q = (E.pr.musica.desde + E.t) % f.datos.dur; if (Math.abs(mus.currentTime - q) > .3 && Math.abs(mus.currentTime - q) < f.datos.dur - 1) mus.currentTime = q; }
  }
  if (vista === 'letra') return; if (E.tipo === 'audio') return ondasVivas(); if (E.pr.fondo) return verFondo();
  if (ms - ultFondo > 110 && v.readyState >= 2 && v.p != null) { ultFondo = ms; const c = $('esc-fondo'), x = c.getContext('2d'), p = E.pr.partes[v.p]; if (!p) return; x.save(); x.translate(32, 32); if (p.espejo) x.scale(-1, 1); x.rotate(p.giro * Math.PI / 180); const k = 64 / Math.min(v.videoWidth || 1, v.videoHeight || 1); try { x.drawImage(v, -v.videoWidth * k / 2, -v.videoHeight * k / 2, v.videoWidth * k, v.videoHeight * k); } catch (e) { } x.restore(); }
})(0);
let capasVistas = ''; const senal = (o, txt, a, b) => { if (E.t < a || E.t > b) return 0; if (!E.suena) return 1; const q = momentoDe(o, txt, a, b, E.t); return q.mov || q.al < 1 ? q.al.toFixed(2) + (q.mov ? ',' + q.mov.p.toFixed(3) : '') : 1; };
function verCapasSiCambian() { if (vista === 'letra') return; const L = letraSeVe(E.pr) ? E.pr.letra : null, i = L ? estrofaEn(L, E.t) : -1, d = durProyecto(E.pr), s = [E.pr.textos.map(o => senal(o, o.t, o.a, o.b)), E.pr.capas.map(c => senal(c, '', c.a, finCapa(c, d))), i, i >= 0 ? senal(L, L.estrofas[i].t, L.estrofas[i].a, L.estrofas[i].b) : ''].join('|'); if (s !== capasVistas) { capasVistas = s; verCapas(); } }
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
$('rollo').addEventListener('scroll', () => { if (!E || E.suena || estira || performance.now() - mueveSolo < 90) return; E.t = Math.max(0, Math.min(durProyecto(E.pr), $('rollo').scrollLeft / E.pps)); cargarParte(); if (E.pr.capas.length) moverVideos(); reloj2(); verCapasSiCambian(); verFondo(); marcarHerr(); });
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
  if (E.tipo === 'video' && !pr.fondo) { let q = 0; pr.partes.forEach((p, i) => { if (i && (E.sel < 0 || i !== E.sel && i !== E.sel + 1)) h += `<button class="union ${p.tr ? 'si' : ''}" data-tr="${i}" style="left:${q}px" aria-label="Transición">${svg(p.tr ? '<path d="M4 6v12l8-6zM20 6v12l-8-6z"/>' : '<path d="M12 6v12M6 12h12"/>', 15)}</button>`; q += durParte(p) * pps; }); }
  let y = 88; if (pr.letra) { h += pr.letra.estrofas.map(e => `<button class="capa letra" data-le style="left:${e.a * pps}px;width:${Math.max(4, (Math.min(e.b, d) - e.a) * pps - 2)}px;top:${y}px">${esc(e.t.split('\n')[0])}</button>`).join(''); y += 23; }
  const yt = y; if (pr.textos.length) y += 23;
  pr.textos.forEach((o, i) => { h += `<button class="capa" data-tx="${i}" style="left:${o.a * pps}px;width:${Math.max(18, (Math.min(o.b, d) - o.a) * pps)}px;top:${yt}px;background:${claro(o.color) ? o.color : '#c9d6e2'}">${esc(o.t || 'Texto')}</button>`; });
  if (E.tipo === 'video' && pr.capas.length) { const fila = []; pr.capas.forEach((c, i) => { const b = finCapa(c, d); let f = fila.findIndex(t => t <= c.a + .01); if (f < 0) f = fila.length < 3 ? fila.length : 2; fila[f] = b; h += `<button class="capa img" data-ca="${i}" style="left:${c.a * pps}px;width:${Math.max(24, (b - c.a) * pps)}px;top:${y + f * 23}px"><i style="${tapaCapa(c)}"></i>${esc(nombreCapa(c))}</button>`; }); y += fila.length * 23; }
  if (pr.musica) h += `<button class="capa" data-mu style="left:0;width:${d * pps}px;top:${y}px;background:var(--piano)">${esc(E.medios[pr.musica.m].nombre)}</button>`;
  if (pr.musica) y += 23; c.style.height = $('rollo').style.height = Math.max(132, y + 6) + 'px'; c.innerHTML = `<div id="regla">${r}</div>` + h;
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
const soltarEstira = () => { if (!estira) return; const s = estira; estira = null; if (JSON.stringify(E.pr) !== s.antes) { E.atras.push(s.antes); E.adel = []; if (E.pr.letra) acompanar(JSON.parse(s.antes), E.pr); } refrescar(); moverRollo(); };
$('cinta').addEventListener('pointerup', soltarEstira); $('cinta').addEventListener('pointercancel', soltarEstira);
$('cinta').addEventListener('click', e => {
  if (!E || e.target.closest('[data-e]')) return; const x = e.target.closest('[data-tx]'), p = e.target.closest('[data-p]');
  if (x) { irA(Math.max(E.pr.textos[+x.dataset.tx].a, Math.min(E.t, E.pr.textos[+x.dataset.tx].b - .05))); return abrirPanel('texto:' + x.dataset.tx); } const ca = e.target.closest('[data-ca]'), tr = e.target.closest('[data-tr]'); if (tr) { toque(); return abrirPanel('transi:' + tr.dataset.tr); } if (ca) { const c = E.pr.capas[+ca.dataset.ca]; irA(tope(E.t, c.a + .01, finCapa(c, durProyecto(E.pr)) - .05)); solapa = 'tam'; return abrirPanel('capa:' + ca.dataset.ca); } if (e.target.closest('[data-mu]')) return abrirPanel('musica'); if (e.target.closest('[data-le]')) return abrirPanel('letra');
  if (p) { const i = +p.dataset.p; E.sel = E.sel === i ? -1 : i; toque(); if (E.sel >= 0) { const [j] = parteEn(E.t); if (j !== i) irA(inicioDe(i) + .01); } lineaTiempo(); herramientas(); if (E.sel >= 0) nativo('panel', 'parte'); }
});
$('rollo').addEventListener('click', e => { if (E && E.sel >= 0 && !e.target.closest('.pte,.capa')) { E.sel = -1; lineaTiempo(); herramientas(); } });

// ---------- herramientas ----------
function herramientas() {
  const v = E.tipo === 'video', s = E.sel >= 0;
  const l = s ? ['volver', 'dividir', 'borrar', 'velocidad', 'volumen', ...(v ? ['girar', 'encuadre'] : []), 'duplicar', 'antes', 'despues', 'agregar'] : ['agregar', 'dividir', ...(v ? ['texto', 'capas'] : []), 'letra', 'fondo', 'estilo', 'musica', ...(v ? ['filtros', 'transi', 'color', 'encuadre', 'girar'] : []), 'extraer', 'sonido', 'fundidos', 'velocidad', 'volumen'];
  $('herr').innerHTML = l.map(k => `<button data-h="${k}">${svg(HERR[k][1])}${HERR[k][0]}</button>`).join(''); marcarHerr();
}
function marcarHerr() {
  if (!E) return; const [i, l] = parteEn(E.t), d = durParte(E.pr.partes[i] || { a: 0, b: 0, vel: 1 }), q = k => $('herr').querySelector(`[data-h=${k}]`);
  if (q('dividir')) q('dividir').disabled = l < .1 || l > d - .1; if (q('borrar')) q('borrar').disabled = E.pr.partes.length < 2;
  if (q('antes')) { q('antes').disabled = E.sel < 1; q('despues').disabled = E.sel >= E.pr.partes.length - 1; }
}
$('herr').onclick = e => {
  const b = e.target.closest('[data-h]'); if (!b || !E) return; const k = b.dataset.h, s = E.sel; if (E.suena) parar(); toque();
  if (k === 'volver') { E.sel = -1; lineaTiempo(); herramientas(); $('herr').scrollLeft = 0; return; }
  if (k === 'agregar') { let lote = []; return pedir('medios', 'editor', (f, q) => llegaEditor(f, q, lote)); }
  if (k === 'dividir') { const [i, l] = parteEn(E.t); return cambiar(pr => { const p = pr.partes[i], c = p.a + l * p.vel, n = clon(p); p.b = c; n.a = c; pr.partes.splice(i + 1, 0, n); E.sel = i + 1; E.t += .001; }); }
  if (k === 'borrar') { cambiar(pr => { pr.partes.splice(s, 1); E.sel = -1; }); return irA(Math.min(inicioDe(Math.min(s, E.pr.partes.length - 1)) + .01, durProyecto(E.pr))); }
  if (k === 'duplicar') return cambiar(pr => { pr.partes.splice(s + 1, 0, clon(pr.partes[s])); E.sel = s + 1; });
  if (k === 'antes' || k === 'despues') { const n = s + (k === 'antes' ? -1 : 1); cambiar(pr => { const [p] = pr.partes.splice(s, 1); pr.partes.splice(n, 0, p); E.sel = n; }); return irA(inicioDe(n) + .01); }
  if (k === 'texto') { const d = durProyecto(E.pr); cambiar(pr => pr.textos.push({ t: 'Tu texto', tam: 11, color: '#ffffff', estilo: 'sombra', x: .5, y: .8, a: Math.min(E.t, Math.max(0, d - 1)), b: Math.min(d, Math.min(E.t, Math.max(0, d - 1)) + Math.max(4, d / 5)) })); return abrirPanel('texto:' + (E.pr.textos.length - 1)); }
  if (k === 'letra' && !E.pr.letra) return hojaLetra(); if (k === 'extraer') return hojaExtraer(); if (k === 'estilo') return hojaEstilo();
  if (k === 'capas') return hojaCapas(); if (k === 'transi') { if (E.pr.fondo) return cartel('Con un fondo nuevo no hay cortes de imagen: usá varios fondos'); if (E.pr.partes.length < 2) return cartel('La transición va en un corte: dividí el video o agregá otro'); return abrirPanel('transi:' + corteCerca(E.pr)); }
  if (k === 'musica' && !E.pr.musica) return pedirMusica();
  abrirPanel(k);
};
const pedirMusica = () => pedir('audio', 'musica', (f, q) => { if (!E || q === 'cambio') return; if (q === 'nuevo') return preparando('Cargando la música'); preparando(''); if (f.error || !f.datos.audio) return cartel(f.error || 'Ese archivo no tiene sonido'); adoptar(f); E.medios[f.id] = f; cambiar(pr => pr.musica = { m: f.id, vol: 60, orig: pr.musica ? pr.musica.orig : 100, desde: 0 }); hacerVisible(f); abrirPanel('musica'); });

// El sonido del video: guardarlo aparte, sacarle la voz o soltarlo como pista propia
function hojaExtraer() {
  const m = E.medios[E.pr.partes[0].m]; if (!m.datos.audio) return cartel('Este video no tiene sonido');
  abrirHoja(`<h2>El sonido</h2><div style="margin-top:8px">${[['mp3', 'Guardarlo en un archivo', 'MP3, WAV u otro, con los cortes que hiciste.', '<path d="M12 3v12m0 0 5-5m-5 5-5-5M4 21h16"/>'], ['voz', 'Quitarle la voz', 'Lo separa y vuelve a este proyecto con la pista.', '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M4 4l16 16"/>'], ...(E.base === 'video' && E.pr.partes.length === 1 && !E.pr.musica && E.pr.partes[0].vel === 1 ? [['pista', 'Soltarlo del video', 'Queda como una pista aparte: podés cortar la imagen sin cortar el sonido.', HERR.sonido[1]]] : [])].map(([k, t, n, i]) => `<button class="op" data-q="${k}">${svg(i, 26)}<span style="flex:1"><b>${t}</b><span class="nota">${n}</span></span></button>`).join('')}</div>`, b => {
    const q = b.dataset.q; if (!q) return; cerrarHoja();
    if (q === 'mp3') { ex.solo = true; return hojaExportar(); }
    if (q === 'pista') { const p = E.pr.partes[0]; cambiar(pr => pr.musica = { m: m.id, vol: 100, orig: 0, desde: p.a }); return cartel('Quedó como pista aparte'); }
    E.guardado = ''; guardarProyecto(); const id = 'q' + Date.now(), proy = E.id, f = { id, nombre: m.nombre, ext: m.ext, bytes: m.bytes, datos: m.datos, mini: m.mini, parte: 1, archivo: '', t0: 0, t1: m.datos.dur, vuelve: { proy, m: m.id } };
    if (m.enProy) { f.ruta = m.ruta; f.web = m.web; } else { if (!A.reabrir(id, m.uri || '')) return cartel('No se pudo abrir el sonido'); f.ruta = 'arch:' + id; f.web = A.webDe(id, m.ext || 'mp4'); }
    vaciarEditor(); mediosTodos[id] = f; llegaSeparar(f, 'nuevo'); llegaSeparar(f, 'listo');
  });
}

// ---------- paneles ----------
function cerrarPanel() { if (E) { E.panel = ''; E.gotero = false; } $('panel-ed').hidden = true; $('herr').hidden = false; $('linea').hidden = false; if (E) requestAnimationFrame(() => { if (E) { refrescar(); moverRollo(); } }); }
const cabezaP = (t, borrar) => `<div class="cabeza"><h2>${t}</h2>${borrar ? `<button class="redondo" data-quitar aria-label="Quitar">${IC.borrar}</button>` : ''}<button class="chico" data-listo style="background:var(--a1);color:var(--tinta)">Listo</button></div>`;
const CHICO = ['Más chica', 'Más grande'], OSCURO = ['Más oscuro', 'Más claro'], SUAVE = ['Más suave', 'Más marcado'], GRIS = ['Gris', 'Más vivo'], TRANSP = ['Transparente', 'Se ve entero']; // qué pasa hacia cada punta de la barra
const barra = (id, t, min, max, paso, v, u, puntas) => `<div class="vol"><label for="${id}">${t}</label><span class="num" id="${id}-n">${u(v)}</span></div><div class="desl"><input type="range" id="${id}" min="${min}" max="${max}" step="${paso}" value="${v}" style="--p:${(v - min) / (max - min) * 100}%"></div>${puntas ? `<div class="puntas"><span>${puntas[0]}</span><span>${puntas[1]}</span></div>` : ''}`;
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
    const c = pr.color; h = cabezaP('Color') + `<div class="dos" id="p-pre">${[['100,100,100', 'Natural'], ['104,112,130', 'Vivo'], ['106,96,82', 'Suave'], ['100,122,0', 'Blanco y negro']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${[c.b, c.c, c.s].join() === v}" style="font-size:14px">${t}</button>`).join('')}</div>` + barra('p-b', 'Brillo', 50, 160, 1, c.b, pc, OSCURO) + barra('p-c', 'Contraste', 50, 170, 1, c.c, pc, SUAVE) + barra('p-s', 'Color', 0, 220, 1, c.s, pc, GRIS);
    luego = () => [['p-b', 'b'], ['p-c', 'c'], ['p-s', 's']].forEach(([i, q]) => deslizar(i, pc, v => { pr.color[q] = v; verEfectos(); marcar('p-pre', [pr.color.b, pr.color.c, pr.color.s].join()); }));
  } else if (tipo === 'fundidos') { const f = pr.fundidos, u = v => (v / 10).toFixed(1).replace('.', ',') + ' s'; h = cabezaP('Fundidos') + llave('p-ini', 'Al empezar', 'Aparece de a poco.', f.ini) + llave('p-fin', 'Al terminar', 'Se apaga de a poco.', f.fin) + barra('p-seg', 'Duración', 3, 40, 1, Math.round(f.seg * 10), u); luego = () => deslizar('p-seg', u, v => pr.fundidos.seg = v / 10); }
  else if (tipo === 'sonido') { const o = pr.sonido, u = v => v === 0 ? 'Original' : (v > 0 ? '+' : '−') + Math.abs(v); h = cabezaP('Sonido') + llave('p-ruido', 'Limpiar ruido de fondo', '', o.ruido) + llave('p-voz', 'Realzar la voz', '', o.voz) + llave('p-nivelar', 'Emparejar el volumen', '', o.nivelar) + barra('p-tono', 'Tono, en semitonos', -8, 8, 1, o.tono, u) + '<p class="nota">Cambia el tono sin cambiar la velocidad: sirve para cantar más grave o más agudo.</p>'; luego = () => { deslizar('p-tono', u, v => pr.sonido.tono = v); const c = $('p-tono').onchange; $('p-tono').onchange = () => { c(); sonidoNuevo(); }; }; }
  else if (tipo === 'musica') { const m = pr.musica, f = E.medios[m.m], u = v => hora(v, true); h = cabezaP('Música', true) + `<div class="titulo" style="margin-top:8px"><span class="nota" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.nombre)}</span><button class="chico" data-otra>Cambiar</button></div>` + barra('p-mv', 'Volumen de la música', 0, 200, 5, m.vol, pc) + barra('p-mo', E.tipo === 'video' ? 'Volumen del video' : 'Volumen del audio original', 0, 200, 5, m.orig, pc) + barra('p-md', 'Empezar la música desde', 0, Math.max(1, Math.floor(f.datos.dur - 1)), .5, m.desde, u); luego = () => { deslizar('p-mv', pc, v => { pr.musica.vol = v; luces(); }); deslizar('p-mo', pc, v => { pr.musica.orig = v; luces(); }); deslizar('p-md', u, v => { pr.musica.desde = v; if (E.suena) mus.currentTime = v + E.t; }); }; }
  else if (tipo === 'capa') { if (!pr.capas[+n]) return cerrarPanel(); h = panelCapa(+n); luego = () => alPanelCapa(+n); }
  else if (tipo === 'filtros') { h = panelFiltros(); luego = alPanelFiltros; }
  else if (tipo === 'transi') { if (!pr.partes[+n] || !+n) return cerrarPanel(); h = panelTrans(+n); luego = () => alPanelTrans(+n); }
  else if (tipo === 'texto') {
    const o = pr.textos[+n]; if (!o) return cerrarPanel(); const d = durProyecto(pr), u = v => hora(v, true);
    h = cabezaP('Texto', true) + `<textarea class="texto" id="p-tx" rows="2" style="padding:12px 15px;resize:none" aria-label="Texto">${esc(o.t)}</textarea>` + tiraFuentes('p-fue', o.fuente) + grupo('p-est', [['sombra', 'Sombra'], ['borde', 'Borde'], ['caja', 'Recuadro']], o.estilo) + tonosDe('p-col', o.color) + barra('p-tt', 'Tamaño', 4, 30, .5, o.tam, v => String(v).replace('.', ',')) + '<p class="rot">Cómo entra</p>' + tiraAnima('p-ani', animaDe(o)) + llave('p-sua', 'Se va de a poco', '', o.suave) + barra('p-ta', 'Aparece', 0, Math.max(.5, d - .5), .1, Math.min(o.a, d - .5), u) + barra('p-tb', 'Desaparece', .5, d, .1, Math.min(o.b, d), u) + '<p class="nota">Arrastralo sobre el video para ubicarlo.</p>';
    luego = () => {
      let antes = null; const t = $('p-tx'); t.oninput = () => { if (antes == null) antes = JSON.stringify(pr); o.t = t.value; verCapas(); }; t.onblur = () => { if (antes != null) { E.atras.push(antes); E.adel = []; antes = null; $('deshacer').disabled = false; } }; if (o.t === 'Tu texto') t.onfocus = () => { if (o.t === 'Tu texto') t.select(); };
      deslizar('p-tt', v => String(v).replace('.', ','), v => { o.tam = v; verCapas(); }); deslizar('p-ta', u, v => { o.a = Math.min(v, d - .5); if (o.b < o.a + .5) o.b = o.a + .5; irA(o.a + .01); }); deslizar('p-tb', u, v => { o.b = Math.max(v, o.a + .5); irA(o.b - .05); });
    };
  }
  else if (tipo === 'fondo') { h = panelFondo(); luego = alPanelFondo; }
  else if (tipo === 'letra') { if (!pr.letra) return cerrarPanel(); h = panelLetra(); luego = alPanelLetra; }
  P.innerHTML = h; P.hidden = false; P.scrollTop = 0; $('herr').hidden = true; $('linea').hidden = true; luego(); requestAnimationFrame(() => E && escena()); nativo('panel', k);
}
function otraVezPanel() { const P = $('panel-ed'), y = P.scrollTop, z = P.querySelector('.fuentes'), q = z ? z.scrollLeft : 0; abrirPanel(E.panel); P.scrollTop = y; const w = P.querySelector('.fuentes'); if (w) w.scrollLeft = q; }
$('panel-ed').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !E) return; const g = b.parentElement.id, v = b.dataset.v, pr = E.pr, k = E.panel, van = E.sel >= 0 ? [E.sel] : pr.partes.map((_, i) => i), otra = otraVezPanel;
  if ('listo' in b.dataset) { if (k.startsWith('texto:') && !pr.textos[+k.slice(6)].t.trim()) pr.textos.splice(+k.slice(6), 1); return cerrarPanel(); }
  if ('quitar' in b.dataset) { const m = pr.musica; cambiar(q => { if (k === 'musica') q.musica = null; else if (k.startsWith('capa:')) q.capas.splice(+k.slice(5), 1); else if (k === 'filtros') q.fx = fx0(); else if (k === 'letra') q.letra = null; else if (k === 'fondo') { q.fondo = null; E.varios = false; } else q.textos.splice(+k.slice(6), 1); }); if (m && k === 'musica') mus.pause(); if (k.startsWith('capa:')) moverVideos(); return cerrarPanel(); }
  if ('otra' in b.dataset) return pedirMusica(); toque();
  if (b.dataset.fo || b.dataset.fq) return tocarFondo(b); if (b.id === 'f-varios') { E.varios = !(E.varios || pr.fondo && pr.fondo.l.length > 1); if (!E.varios && pr.fondo && pr.fondo.l.length > 1) return cambiarFondoLista(l => l.splice(1)); return otra(); } if (g === 'f-cada') { if (v === 'estrofa' && !pr.letra) return cartel('Primero hace falta la letra'); cambiar(q => q.fondo.cada = v); return otra(); }
  if (k === 'letra') { if (tocarLetra(b, g, v)) otra(); return; }
  if (k.startsWith('capa:')) { tocarCapa(+k.slice(5), b, g, v).then(si => { if (si && E && E.panel === k) otra(); }); return; } if (k.startsWith('transi:')) { if (tocarTrans(+k.slice(7), b, g, v)) otra(); return; }
  if (g === 'fx-l') { cambiar(q => { q.fx.k = v; if (!q.fx.f) q.fx.f = 100; }); verEfectos(); return otra(); }
  if (g === 'p-ani') { const i = +k.slice(6); cambiar(q => { q.textos[i].anim = v; }); const o = E.pr.textos[i]; mostrarEntrada(o.a - .2, durEntrada(v, o.t, o.b - o.a) + .2); return otra(); } if (b.id === 'p-sua') { cambiar(q => { const o = q.textos[+k.slice(6)]; o.anim = animaDe(o) === 'no' ? 'no' : animaDe(o); o.suave = !o.suave; }); return otra(); }
  if (g === 'p-fue') { cambiar(q => q.textos[+k.slice(6)].fuente = v); cargarFuente(v).then(() => E && verCapas()); return otra(); }
  if (b.dataset.g) { cambiar(q => van.forEach(i => { const p = q.partes[i]; if (b.dataset.g === 'e') p.espejo = !p.espejo; else p.giro = (p.giro + +b.dataset.g + 360) % 360; })); return; }
  if (g === 'p-vel') { const [i, l] = parteEn(E.t), f = l / durParte(pr.partes[i]); cambiar(q => van.forEach(j => q.partes[j].vel = +v)); irA(inicioDe(i) + f * durParte(E.pr.partes[i])); return otra(); }
  if (g === 'p-forma') { cambiar(q => { q.forma = v; if (v !== 'igual' && q.modo === 'ajustar' && !E.toco) q.modo = 'llenar'; q.partes.forEach(p => { p.x = p.y = 0; }); }); return otra(); }
  if (g === 'p-modo') { E.toco = true; cambiar(q => { q.modo = v; q.partes.forEach(p => { p.x = p.y = 0; }); }); return otra(); }
  if (g === 'p-pre') { const [x, y, z] = v.split(',').map(Number); cambiar(q => q.color = { b: x, c: y, s: z }); return otra(); }
  if (g === 'p-est' || g === 'p-col') { cambiar(q => q.textos[+k.slice(6)][g === 'p-est' ? 'estilo' : 'color'] = v); return otra(); }
  const fu = { 'p-ini': 'ini', 'p-fin': 'fin' }[b.id]; if (fu) { cambiar(q => q.fundidos[fu] = !q.fundidos[fu]); return otra(); }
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
    await cargarFuentes(pr); await cargarMascaras(pr); const { W, H } = plan;
    if (pr.fx && pr.fx.bor) { const c = document.createElement('canvas'), n = `bordes_${id}.png`; c.width = par(W / 3); c.height = par(H / 3); pintarBordes(c.getContext('2d'), c.width, c.height, pr.fx.bor); limpiar.push(n); capas.push({ ruta: A.escribirB64(n, c.toDataURL('image/png').split(',')[1]), a: 0, b: dur }); }
    capas.push(...await capasImagen(pr, W, H, dur, id, limpiar), ...await capasLetra(pr, W, H, dur, id, limpiar));
    for (let i = 0; i < pr.textos.length; i++) { const o = pr.textos[i], b = Math.min(dur, o.b); if (!o.t.trim() || o.a >= dur || b - o.a < .04) continue; const x = document.createElement('canvas').getContext('2d'), r = dibujarTexto(x, o, W, H), seg = durEntrada(animaDe(o), o.t, b - o.a), k = animaDe(o); const q = await capaMovida(k, (y, t) => dibujarTexto(y, o, W, H, t < seg ? { k, p: tope(t / seg) } : null), r, W, H, o.a, b, seg, salidaDe(o, b - o.a), `texto${i}_${id}`, limpiar); if (q) capas.push(q); }
  }
  const r = armarVideo(pr, E.medios, sal, out, capas, audioSolo ? [] : fondosPara(pr, plan.W, plan.H, id, limpiar)); (r.borrar || []).forEach(x => limpiar.push(x.split('/').pop())); return { ...r, clase, f, ext, out };
}
async function exportar() {
  preparando('Preparando los textos y las imágenes'); $('editor').style.pointerEvents = 'none'; await new Promise(ok => setTimeout(ok, 30)); const id = 'x' + Date.now(), limpiar = []; let r; try { r = await planExportar(clon(E.pr), ex.cal, id, limpiar); } catch (e) { r = { error: 'No se pudo preparar: ' + e.message }; } $('editor').style.pointerEvents = ''; preparando(''); if (!E) return; if (r.error) return cartel(r.error);
  const nom = limpio(E.nombre + '.x').replace(/ editado$/, '') + ' editado', clase = r.f === 'gif' ? 'imagen' : r.clase;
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
