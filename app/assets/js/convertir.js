// Convertir varios archivos y armar videos musicales a partir de audios.
let archivos = [], modo = 'convertir', verMas = false, lienzoFondo = null, imagenElegida = null;
const op = Object.assign({ clase: 'audio', fmtA: 'mp3', fmtV: 'mp4', calA: 'alta', calV: 'original', tam: 'igual', wsp: false, peso: 16,
  vol: 100, nivelar: false, ruido: false, voz: false, forma: '16:9', fondo: 'aurora', paleta: 'boreal', conTitulo: true, ondas: true, estilo: 'barras' }, guardado('opciones', {}));
op.vol = 100; op.fondo = 'aurora'; op.titulo = ''; op.tono = 0;

const fmt = () => op.clase === 'audio' ? op.fmtA : op.fmtV;
const opciones = () => ({ ...op, fmt: fmt(), peso: op.wsp ? op.peso : 0 });
const probar = f => receta(f, opciones(), 'x.' + extDe(op.clase, fmt()), { fondo: 'x' });
const utiles = () => archivos.filter(f => f.datos && !f.error && !probar(f).error);
const cortado = f => f.datos && (f.t0 > 0 || f.t1 < f.datos.dur - .01);

function empezarConvertir(m) {
  archivos.forEach(soltar); archivos = []; modo = m;
  if (m === 'musical') op.clase = 'video';
  pedir('medios', 'convertir', llegaConvertir);
}
function llegaConvertir(f, que) {
  if (que === 'nuevo') { if (vista !== 'armar') ir('armar'); archivos.push(f); verOpciones(); }
  else if (vista === 'armar') verArchivos();
}
$('mas').onclick = () => pedir('medios', 'convertir', llegaConvertir);
volverDe.armar = () => { archivos.forEach(soltar); archivos = []; ir('inicio'); };

function verArchivos() {
  $('cuantos').textContent = modo === 'musical' ? 'Video musical' : archivos.length === 1 ? '1 archivo' : archivos.length + ' archivos';
  $('archivos').innerHTML = archivos.map(f => {
    const v = f.datos && f.datos.video, est = f.error ? '' : f.datos
      ? [hora(f.datos.dur), peso(f.bytes), v ? Math.min(v.w, v.h) + 'p' : ''].filter(Boolean).map(x => `<i>${x}</i>`).join('')
      : f.parte < 1 ? 'Cargando ' + Math.round(f.parte * 100) + ' %' : 'Leyendo';
    const r = f.datos && !f.error ? probar(f) : {}, av = f.error || r.error || r.aviso;
    return `<div class="arch" data-id="${f.id}"><div class="mini ${v ? 'v' : ''}" ${f.mini ? `style="background-image:url(${f.mini})"` : ''}>${f.mini ? '' : IC[v ? 'video' : 'audio']}</div>
     <div><b>${esc(f.nombre)}</b><span class="nota">${est}</span>${f.datos && !f.error ? `<div class="acc"><button class="corte ${cortado(f) ? 'si' : ''}" data-corte>${IC.tijera}${cortado(f) ? hora(f.t0) + ' a ' + hora(f.t1) : 'Recortar'}</button></div>` : ''}
     ${!f.datos && !f.error ? `<div class="barra"><i style="width:${(f.parte || 0) * 100}%"></i></div>` : ''}</div>
     <button class="redondo" data-fuera aria-label="Quitar ${esc(f.nombre)}">${IC.x}</button>${av ? `<p class="aviso">${esc(av)}</p>` : ''}</div>`;
  }).join('');
  const van = utiles(), b = $('convertir'), cargando = archivos.some(f => !f.datos && !f.error);
  b.disabled = cargando || !van.length;
  b.textContent = cargando ? 'Cargando archivos' : !van.length ? 'Ningún archivo se puede convertir así' : modo === 'musical' && van.length === 1 ? 'Crear el video' : (van.length === 1 ? 'Convertir a ' : `Convertir ${van.length} archivos a `) + FORMATOS[op.clase][fmt()].n;
  const soloAudio = archivos.some(f => f.datos && !f.datos.video);
  $('lienzo').hidden = !(op.clase === 'video' && op.fmtV !== 'gif' && soloAudio);
  $('sonido').hidden = op.clase === 'video' && op.fmtV === 'gif';
  if (!$('lienzo').hidden) muestra();
}
$('archivos').onclick = e => {
  const c = e.target.closest('[data-id]'); if (!c) return; const f = archivos.find(x => x.id === c.dataset.id);
  if (e.target.closest('[data-fuera]')) { archivos = archivos.filter(x => x !== f); soltar(f); if (!archivos.length) ir('inicio'); else verArchivos(); }
  else if (e.target.closest('[data-corte]')) abrirCorte(f);
};

// ---------- opciones ----------
function verOpciones() {
  marcar('clase', op.clase); $('clase').hidden = modo === 'musical'; $('destino').querySelector('h2').textContent = modo === 'musical' ? 'Formato del video' : 'Convertir a';
  const T = Object.entries(FORMATOS[op.clase]), mas = verMas || FORMATOS[op.clase][fmt()].x;
  $('formatos').innerHTML = T.filter(([, f]) => mas || !f.x).map(([k, f]) => `<button data-v="${k}" aria-pressed="${k === fmt()}">${f.n}</button>`).join('') + (mas ? '' : '<button data-mas style="grid-column:1/-1;height:46px;font-size:15px">Más formatos</button>');
  const F = FORMATOS[op.clase][fmt()], wsp = F.c && op.wsp, gif = fmt() === 'gif'; let h = '';
  $('desc').textContent = F.d;
  if (!wsp) {
    if (op.clase === 'audio' && F.c) h = '<p class="rot">Calidad</p>' + grupo('calA', [['alta', 'Alta'], ['buena', 'Buena'], ['liviana', 'Liviana']], op.calA);
    if (op.clase === 'video') {
      if (!gif) h = '<p class="rot">Calidad</p>' + grupo('calV', [['original', 'Original'], ['alta', 'Alta'], ['buena', 'Buena'], ['liviana', 'Liviana']], op.calV);
      if (fmt() !== '3gp' && archivos.some(f => f.datos && f.datos.video)) h += '<p class="rot">Tamaño de la imagen</p>' + (gif ? grupo('tam', [['igual', '480p'], ['720', '720p'], ['360', '360p']], ['igual', '720', '360'].includes(op.tam) ? op.tam : 'igual')
        : `<div class="fmts" id="tam" style="grid-template-columns:repeat(3,1fr)">${[['igual', 'Igual'], ['480', '480p'], ['720', '720p'], ['1080', '1080p'], ['1440', '1440p'], ['2160', '4K']].map(([k, n]) => `<button data-v="${k}" aria-pressed="${k === op.tam}" style="height:48px;font-size:15.5px">${n}</button>`).join('')}</div>`);
    }
  }
  $('calidades').innerHTML = h;
  $('peso').innerHTML = F.c ? llave('wsp', 'Achicar para WhatsApp', op.wsp ? 'Ajusta la calidad para no pasar de este peso.' : 'Elegís el peso máximo de cada archivo.', op.wsp).replace('class="op"', 'class="op" style="margin-top:14px"') +
    (op.wsp ? grupo('mb', [['16', '16 MB'], ['32', '32 MB'], ['64', '64 MB'], ['100', '100 MB']], op.peso) : '') : '';
  for (const k of ['nivelar', 'ruido', 'voz']) $(k).setAttribute('aria-checked', op[k]);
  $('con-titulo').setAttribute('aria-checked', op.conTitulo); $('titulo').hidden = !op.conTitulo;
  $('con-ondas').setAttribute('aria-checked', op.ondas); $('estilo').hidden = !op.ondas;
  marcar('forma', op.forma); marcar('fondo', op.fondo); marcar('estilo', op.estilo);
  $('paleta').innerHTML = Object.entries(PALETAS).map(([k, p]) => { const c = p.colores.map(x => `rgb(${x.map(y => Math.round(y * 235))})`); return `<button data-v="${k}" aria-pressed="${k === op.paleta}" aria-label="${p.n}" style="background-image:linear-gradient(110deg,${c})"></button>`; }).join('');
  $('otra-imagen').hidden = op.fondo !== 'imagen';
  $('vol').value = op.vol; verVol(); verArchivos();
  const { titulo, tono, ...g } = op; guardar('opciones', g);
}
function verVol() { $('vol-n').textContent = op.vol + ' %'; relleno($('vol')); }
const elegirFondo = () => pedirImagen('fondo', im => { imagenElegida = im; op.fondo = 'imagen'; verOpciones(); });
$('armar').addEventListener('click', e => {
  const b = e.target.closest('button'), g = b && b.parentElement.id, v = b && b.dataset.v; if (!b) return;
  if ('mas' in b.dataset) verMas = true;
  else if (g === 'clase') op.clase = v;
  else if (g === 'formatos') op[op.clase === 'audio' ? 'fmtA' : 'fmtV'] = v;
  else if (['calA', 'calV', 'tam', 'forma', 'paleta', 'estilo'].includes(g)) op[g] = v;
  else if (g === 'mb') op.peso = +v;
  else if (g === 'fondo') { if (v === 'imagen' && !imagenElegida) return elegirFondo(); op.fondo = v; }
  else if (b.id === 'otra-imagen') return elegirFondo();
  else if (b.id === 'wsp') op.wsp = !op.wsp;
  else if (['nivelar', 'ruido', 'voz'].includes(b.id)) op[b.id] = !op[b.id];
  else if (b.id === 'con-titulo') op.conTitulo = !op.conTitulo;
  else if (b.id === 'con-ondas') op.ondas = !op.ondas;
  else return;
  toque(); verOpciones();
});
$('vol').oninput = e => { op.vol = +e.target.value; if (Math.abs(op.vol - 100) < 8) op.vol = 100; verVol(); };
$('vol').onchange = verOpciones;
$('titulo').oninput = e => { op.titulo = e.target.value; muestra(); };

// ---------- imagen del video para los audios ----------
function cubrir(ctx, im, x, y, w, h) { const k = Math.max(w / im.width, h / im.height); ctx.drawImage(im, x + (w - im.width * k) / 2, y + (h - im.height * k) / 2, im.width * k, im.height * k); }
function auroraEn(W, H, extra) { if (!lienzoFondo) { const c = document.createElement('canvas'); lienzoFondo = { c, p: crearAurora(c) }; } const { c, p } = lienzoFondo; if (!p) return null; c.width = W; c.height = H; p({ t: 47, paleta: op.paleta, fuerza: 1, alto: .70, suelo: .30, ...extra }); return c; }
function pintarDisco(D) { // etiqueta con la foto (o la aurora) y surcos alrededor
  const c = document.createElement('canvas'), x = c.getContext('2d'), r = D / 2; c.width = c.height = D;
  x.beginPath(); x.arc(r, r, r - 1, 0, 7); x.fillStyle = '#0a0c11'; x.fill(); x.save(); x.clip();
  for (let i = .64; i < .99; i += .018) { x.beginPath(); x.arc(r, r, r * i, 0, 7); x.strokeStyle = `rgba(255,255,255,${.035 + .035 * Math.abs(Math.sin(i * 40))})`; x.lineWidth = D * .003; x.stroke(); }
  const b = x.createConicGradient ? x.createConicGradient(.6, r, r) : x.createLinearGradient(0, 0, D, D); [[0, 0], [.08, .17], [.16, 0], [.5, 0], [.58, .17], [.66, 0], [1, 0]].forEach(([p, a]) => b.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = b; x.fillRect(0, 0, D, D); x.restore();
  x.save(); x.beginPath(); x.arc(r, r, r * .6, 0, 7); x.clip(); const im = op.fondo === 'imagen' && imagenElegida ? imagenElegida : auroraEn(512, 512, { suelo: 0, alto: .5 }); if (im) cubrir(x, im, r * .4, r * .4, r * 1.2, r * 1.2); x.restore();
  x.beginPath(); x.arc(r, r, r * .055, 0, 7); x.fillStyle = '#0a0c11'; x.fill(); return c;
}
function pintarFondo(ctx, W, H, f) {
  const disco = op.ondas && op.estilo === 'disco';
  if (op.fondo === 'imagen' && imagenElegida) {
    const im = imagenElegida, k = Math.max(W / im.width, H / im.height), k2 = Math.min(W / im.width, H / im.height);
    cubrir(ctx, im, 0, 0, W, H);
    if (k / k2 > 1.35 || disco) { // la foto no llena el cuadro: copia desenfocada atrás y la foto entera adelante
      const c = document.createElement('canvas'); c.width = 48; c.height = Math.round(48 * H / W);
      c.getContext('2d').drawImage(ctx.canvas, 0, 0, c.width, c.height);
      ctx.save(); ctx.filter = `blur(${Math.round(W / 40)}px)`; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(c, -W * .05, -H * .05, W * 1.1, H * 1.1); ctx.restore();
      ctx.fillStyle = 'rgba(4,10,21,.42)'; ctx.fillRect(0, 0, W, H);
      if (!disco) ctx.drawImage(im, (W - im.width * k2) / 2, (H - im.height * k2) / 2, im.width * k2, im.height * k2);
    }
    if (op.conTitulo || op.ondas) { const g = ctx.createLinearGradient(0, H * .25, 0, H); g.addColorStop(0, 'rgba(4,10,21,0)'); g.addColorStop(1, 'rgba(4,10,21,.82)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  } else { const c = auroraEn(W, H); if (c) ctx.drawImage(c, 0, 0); else { ctx.fillStyle = '#0a1a30'; ctx.fillRect(0, 0, W, H); } }
  const z = zonaOndas(op.forma, W, H), D = zonaDisco(op.forma, W, H);
  if (op.conTitulo) {
    const t = (op.titulo.trim() || sinExt(f.nombre).replace(/[_]+/g, ' ')), max = W * .84, maxR = disco ? (op.forma === '9:16' ? 2 : 1) : 3;
    let tam = Math.round(Math.min(W, H) * (disco ? .075 : op.forma === '16:9' ? .098 : .088)), ren;
    for (; ; tam -= Math.max(1, H / 400)) {
      ctx.font = `800 ${tam}px Titulos,sans-serif`; ren = []; let l = '';
      for (const p of t.split(/\s+/)) { const x = l ? l + ' ' + p : p; if (ctx.measureText(x).width > max && l) { ren.push(l); l = p; } else l = x; }
      ren.push(l);
      if ((ren.length <= maxR && ren.every(r => ctx.measureText(r).width <= max)) || tam < H * .025) break;
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#eafbf5';
    ctx.shadowColor = 'rgba(3,8,18,.75)'; ctx.shadowBlur = tam * .5;
    const alto = tam * 1.12, base = disco ? D.y - tam * .55 - (ren.length - 1) * alto : op.ondas ? z.y - tam * .62 - (ren.length - 1) * alto : H * .56 - (ren.length - 1) * alto / 2;
    ren.slice(0, 4).forEach((r, i) => ctx.fillText(r, W / 2, base + i * alto));
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  }
}
// La muestra se mueve: el fondo se dibuja una vez y encima van las ondas de imitación
let muestraDisco = null, muestraBase = null, muestraN = 0;
async function muestra() {
  const yo = ++muestraN; await letras(); if (yo !== muestraN) return;
  const f = archivos.find(x => x.datos && !x.datos.video); if (!f) return;
  const [W, H] = TAM_FORMA[op.forma], c = $('muestra'), w = W / 2, h = H / 2; c.width = w; c.height = h; muestraDisco = null;
  muestraBase = document.createElement('canvas'); muestraBase.width = w; muestraBase.height = h; pintarFondo(muestraBase.getContext('2d'), w, h, f);
  const x = c.getContext('2d'); let ult = 0;
  const paso = ms => {
    if (yo !== muestraN || vista !== 'armar' || $('lienzo').hidden) return;
    if (ms - ult > 45) { ult = ms; x.drawImage(muestraBase, 0, 0); ondasSolas(x, w, h, ms / 1000); }
    if (!quieto && op.ondas) requestAnimationFrame(paso);
  };
  paso(100);
}
function ondasSolas(ctx, W, H, t) { // dibuja solo lo que se mueve
  if (!op.ondas) return;
  const disco = op.estilo === 'disco', z = zonaOndas(op.forma, W, H), D = zonaDisco(op.forma, W, H), n = op.forma === '16:9' ? 56 : 34; ctx.fillStyle = '#' + PALETAS[op.paleta].ondas[0];
  const q = disco ? { ...z, h: z.h * .62, y: z.y + z.h * .5 } : z;
  if (op.estilo !== 'onda') { const paso = z.w / n, x0 = (W - z.w) / 2; for (let i = 0; i < n; i++) { const a = q.h * (.05 + .9 * Math.pow(Math.abs(Math.sin(i * .9 + t * 2.3) * Math.cos(i * .37 - t * 1.7)), 1.3) * (1 - i / n * .6)); ctx.fillRect(x0 + i * paso, q.y + q.h - a, paso * .64, a); } }
  else { const x0 = (W - z.w) / 2; for (let i = 0; i < z.w; i += 2) { const a = z.h * (.04 + .9 * Math.abs(Math.sin(i * .021 + t * 2) * Math.sin(i * .0063 + 1 + t) * (.55 + .45 * Math.sin(i * .9 + t * 9)))); ctx.fillRect(x0 + i, z.y + (z.h - a) / 2, 1.4, a); } }
  if (disco) { if (!muestraDisco) muestraDisco = pintarDisco(D.d); ctx.save(); ctx.translate(W / 2, D.y + D.d / 2); ctx.rotate(t * 2 * Math.PI / 7); ctx.drawImage(muestraDisco, -D.d / 2, -D.d / 2); ctx.restore(); }
}

// ---------- convertir ----------
$('convertir').onclick = async () => {
  const o = opciones(), van = utiles(); if (!van.length) return;
  $('convertir').disabled = true; await letras();
  const usados = {}, trabajos = [], limpiar = [], ext = extDe(o.clase, o.fmt); let disco = '';
  for (const f of van) {
    const s = trabajo(f.id + '_listo.' + ext), extra = {};
    if (o.clase === 'video' && !f.datos.video) {
      const [W, H] = TAM_FORMA[op.forma], c = document.createElement('canvas'); c.width = W; c.height = H;
      pintarFondo(c.getContext('2d'), W, H, f);
      const n = f.id + '_fondo.jpg'; limpiar.push(n); extra.fondo = A.escribirB64(n, c.toDataURL('image/jpeg', .94).split(',')[1]);
      if (op.ondas && op.estilo === 'disco') { if (!disco) { limpiar.push('disco.png'); disco = A.escribirB64('disco.png', pintarDisco(zonaDisco(op.forma, W, H).d).toDataURL('image/png').split(',')[1]); } extra.disco = disco; }
    }
    const r = receta(f, o, s, extra); if (r.borrar) limpiar.push(r.borrar.split('/').pop());
    let n = limpio(f.nombre), k = n, i = 2; while (usados[k]) k = n + ' ' + i++; usados[k] = 1;
    trabajos.push({ id: f.id, nombre: k, ext, clase: o.fmt === 'gif' ? 'imagen' : o.clase, salida: s, durUs: r.largo * 1e6, intentos: r.intentos });
  }
  const cola = trabajos.map(t => { const f = archivos.find(x => x.id === t.id); return { id: t.id, nombre: t.nombre, ext: t.ext, clase: t.clase, antes: cortado(f) ? 0 : f.bytes }; });
  if (!await trabajar({ tipo: 'convertir', verbo: 'Convirtiendo', cola, limpiar }, trabajos)) verArchivos();
};
alTerminar.convertir = t => verResultados(t, 'Volver a estos archivos', archivos.length ? 'armar' : 'inicio');
alEntrar.armar = () => { if (archivos.length) verOpciones(); };

// ---------- recorte rápido, con el video en vivo ----------
let R = null; const rv = $('rec-video');
async function abrirCorte(f) {
  R = { f, a: f.t0, b: f.t1, d: f.datos.dur, v: !!f.datos.video };
  $('rec-t').textContent = 'Recortar ' + f.nombre; $('rec-pant').style.height = R.v ? '' : '0'; $('rec-pant').style.marginTop = R.v ? '' : '0';
  $('tira').style.backgroundImage = f.tira ? `url(${f.tira})` : ''; $('oir').textContent = 'Preparando la vista'; $('oir').disabled = true;
  $('recorte').hidden = false; verCorte();
  const u = await hacerVisible(f); if (!R || R.f !== f) return;
  rv.onerror = async () => { if (!R || f.noAnda) return; f.noAnda = true; f.vista = null; const w = await hacerVisible(f); if (R && R.f === f && w) rv.src = w; };
  rv.onloadeddata = () => { $('oir').disabled = false; $('oir').textContent = rv.paused ? 'Reproducir el tramo' : 'Pausar'; };
  if (u) { rv.src = u; rv.currentTime = R.a; }
  await hacerTira(f); if (R && R.f === f && f.tira) $('tira').style.backgroundImage = `url(${f.tira})`;
}
function verCorte() {
  const a = R.a / R.d * 100, b = R.b / R.d * 100;
  $('s0').style.width = a + '%'; $('s1').style.width = 100 - b + '%'; $('marco').style.left = a + '%'; $('marco').style.right = 100 - b + '%';
  $('asa0').style.left = a + '%'; $('asa1').style.left = b + '%';
  if (document.activeElement !== $('t0')) $('t0').value = hora(R.a, true); if (document.activeElement !== $('t1')) $('t1').value = hora(R.b, true);
  $('rec-n').textContent = 'Queda un tramo de ' + hora(R.b - R.a, true) + ', de ' + hora(R.d, true) + ' en total';
}
let buscando = false, buscarSig = null;
function irACuadro(t) { buscarSig = t; if (buscando) return; buscando = true; rv.currentTime = t; buscarSig = null; }
rv.addEventListener('seeked', () => { buscando = false; if (buscarSig != null) irACuadro(buscarSig); });
(function aguja() { requestAnimationFrame(aguja); if (!R) return; const t = rv.currentTime || 0; $('aguja').style.left = t / R.d * 100 + '%'; if (!rv.paused && t >= R.b) { rv.pause(); rv.currentTime = R.a; } })();
rv.onplay = rv.onpause = () => { $('oir').textContent = rv.paused ? 'Reproducir el tramo' : 'Pausar'; };
function poner(cual, t) {
  const min = Math.min(.2, R.d); if (!rv.paused) rv.pause();
  if (cual === 0) R.a = Math.max(0, Math.min(t, R.b - min)); else R.b = Math.min(R.d, Math.max(t, R.a + min));
  verCorte(); irACuadro(cual === 0 ? R.a : Math.max(R.a, R.b - .05));
}
for (const i of [0, 1]) {
  const h = $('asa' + i); let corr = 0;
  h.onpointerdown = e => { e.stopPropagation(); h.setPointerCapture(e.pointerId); const c = $('tira').getBoundingClientRect(); corr = e.clientX - (c.left + (i ? R.b : R.a) / R.d * c.width); };
  h.onpointermove = e => { if (!h.hasPointerCapture(e.pointerId)) return; const c = $('tira').getBoundingClientRect(); poner(i, (e.clientX - corr - c.left) / c.width * R.d); };
  const inp = $('t' + i);
  inp.onchange = () => { const t = deHora(inp.value); inp.blur(); if (t != null) poner(i, t); else verCorte(); };
  inp.onkeydown = e => { if (e.key === 'Enter') inp.blur(); }; inp.onfocus = () => inp.select();
}
$('tira').addEventListener('pointerdown', e => { if (e.target.classList.contains('asa')) return; const c = $('tira').getBoundingClientRect(); irACuadro(Math.max(R.a, Math.min(R.b, (e.clientX - c.left) / c.width * R.d))); });
$('recorte').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) poner(+b.dataset.a, (b.dataset.a === '0' ? R.a : R.b) + +b.dataset.d); if (e.target.id === 'recorte') cerrarCorte(); });
$('oir').onclick = () => { if (!rv.paused) return rv.pause(); if (rv.currentTime < R.a || rv.currentTime >= R.b - .1) rv.currentTime = R.a; A.foco(); rv.play(); };
$('rec-pant').onclick = () => $('oir').click();
function cerrarCorte() { rv.pause(); rv.removeAttribute('src'); rv.load(); buscando = false; R = null; $('recorte').hidden = true; verArchivos(); }
$('usar-corte').onclick = () => { document.activeElement.blur(); R.f.t0 = R.a < .05 ? 0 : R.a; R.f.t1 = R.b > R.d - .05 ? R.d : R.b; cerrarCorte(); };
$('sin-corte').onclick = () => { R.f.t0 = 0; R.f.t1 = R.d; cerrarCorte(); };
oir('oculta', () => { if (R) rv.pause(); });
