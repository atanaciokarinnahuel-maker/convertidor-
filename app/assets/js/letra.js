// La letra del himno: se lee de la imagen, se escucha de la voz o se pega, y queda en estrofas con su tiempo y su fuente.
const FUENTES = [['titulos', 'Moderna'], ['lobster', 'Lobster'], ['playfair-display', 'Elegante'], ['dancing-script', 'Danza'], ['great-vibes', 'Caligrafía'], ['montserrat', 'Clara'], ['merriweather', 'Clásica'], ['cinzel', 'Solemne'], ['pacifico', 'Pacífico'], ['kaushan-script', 'Pincel'], ['courgette', 'Pluma'], ['satisfy', 'Suelta'], ['caveat', 'A mano'], ['poppins', 'Redonda'], ['fredoka', 'Infantil'], ['oswald', 'Angosta'], ['bebas-neue', 'Cartel'], ['anton', 'Fuerte'], ['special-elite', 'Máquina']];
const fuenteCss = (f, tam) => !f || f === 'titulos' ? `800 ${tam}px Titulos,sans-serif` : `${tam}px "l-${f}",Titulos,sans-serif`;
const cargarFuente = f => document.fonts.load(fuenteCss(f, 40), 'Aáñ¿');
const cargarFuentes = pr => Promise.all([letras(), ...(pr.letra ? [cargarFuente(pr.letra.fuente)] : []), ...pr.textos.map(o => cargarFuente(o.fuente))]).catch(() => { });
const letraNueva = (estrofas, pegada) => ({ estrofas, pegada: !!pegada, fuente: 'lobster', tam: 9.5, color: '#ffffff', estilo: 'sombra', x: .5, y: .5, may: false, suave: true, ...(E && E.pr.estLetra) });
const letraSeVe = pr => pr.letra && (!pr.letra.pegada || pr.fondo || pr.letra.igual); // si el video ya trae la letra, no se escribe dos veces

// ---------- dibujar ----------
function pintarRenglones(x, lin, o) { // o: {fuente, tam, cx, cy, al, estilo, color, mov: la entrada que se está viendo}
  x.save(); x.font = fuenteCss(o.fuente, o.tam); x.textAlign = 'center'; x.textBaseline = 'middle'; const { tam, cx, cy, al, mov } = o, ren = typeof lin[0] === 'string' ? lin.map((t, i) => ({ t, uno: true, m: 1, w: x.measureText(t).width, y: cy - al * lin.length / 2 + al * (i + .5) })) : lin, an = Math.max(...ren.map(l => l.w)), h = ren.reduce((a, l) => a + al * l.m, 0), mayor = Math.max(1, ...ren.map(l => l.m)), porPartes = mov && (mov.k === 'palabra' || mov.k === 'escribe');
  if (mov && mov.k === 'brillo') x.globalAlpha *= tope(mov.p * 2.6); else if (mov && !porPartes) moverPincel(x, mov, cx, cy, tam * .9, W0(x));
  if (o.estilo === 'caja') { x.save(); if (porPartes) x.globalAlpha *= tope(mov.p * 6); x.fillStyle = o.color; const pw = tam * .42; x.beginPath(); x.roundRect(cx - an / 2 - pw, cy - h / 2 - tam * .16, an + pw * 2, h + tam * .32, tam * .28); x.fill(); x.restore(); x.fillStyle = claro(o.color) ? '#0b0f16' : '#fff'; } else x.fillStyle = o.color;
  if (o.estilo === 'sombra') { x.shadowColor = claro(o.color) ? 'rgba(0,0,0,.72)' : 'rgba(255,255,255,.6)'; x.shadowBlur = tam * .32; x.shadowOffsetY = tam * .05; }
  const pon = (t, X, y) => { if (o.estilo === 'borde') { x.lineJoin = 'round'; x.lineWidth = tam * .17; x.strokeStyle = claro(o.color) ? '#0b0f16' : '#fff'; x.strokeText(t, X, y); } x.fillText(t, X, y); };
  // Un renglón con medidas distintas se escribe por pedazos, todos apoyados en la misma línea
  const pedazos = (l, a, b, sube, solo) => {
    x.save(); x.textAlign = 'left'; const v = []; for (const p of l.ps) { const u = Math.max(a, p.a), w = Math.min(b, p.b); if (u >= w) continue; x.font = fuenteCss(o.fuente, tam * p.s); v.push({ t: l.t.slice(u, w), s: p.s, X: cx - l.w / 2 + p.x + (u > p.a ? x.measureText(l.t.slice(p.a, u)).width : 0), y: l.y + o.d * (l.m - p.s) + sube, pega: u && /\S/.test(l.t[u - 1]) }); }
    const pasa = f => v.forEach(p => { x.font = fuenteCss(o.fuente, tam * p.s); f(p); }); if (solo) pasa(p => x.fillText(p.t, p.X, p.y)); else {
      if (o.estilo === 'borde') { x.lineJoin = 'round'; x.strokeStyle = claro(o.color) ? '#0b0f16' : '#fff'; pasa(p => { x.lineWidth = tam * p.s * .17; x.strokeText(p.t, p.X, p.y); }); }
      pasa(p => { if (o.estilo === 'sombra') { x.shadowBlur = tam * p.s * .32; x.shadowOffsetY = tam * p.s * .05; } x.fillText(p.t, p.X, p.y); }); if (o.estilo === 'sombra' && v.some(p => p.pega)) { x.shadowColor = 'transparent'; pasa(p => x.fillText(p.t, p.X, p.y)); } } // dentro de una palabra, la sombra de una letra no tapa a la anterior
    x.restore();
  };
  if (porPartes) { // de a una palabra, o letra por letra
    x.textAlign = 'left'; const base = x.globalAlpha, tot = mov.k === 'palabra' ? ren.reduce((a, l) => a + l.t.split(/\s+/).filter(Boolean).length, 0) : ren.reduce((a, l) => a + l.t.length, 0), va = mov.p * (tot + (mov.k === 'palabra' ? .6 : 0)); let n = 0;
    ren.forEach(r => { const l = r.t, x0 = cx - r.w / 2, y = r.y; if (mov.k === 'escribe') { const c = Math.floor(va - n); n += l.length; if (c > 0) { if (r.uno) pon(l.slice(0, c), x0, y); else pedazos(r, 0, c, 0); } return; } for (const m of l.matchAll(/\S+/g)) { const q = tope((va - n) / 1.1), sube = (1 - frena(q)) * tam * .22; n++; if (q > 0) { x.globalAlpha = base * q; if (r.uno) pon(m[0], x0 + (m.index ? x.measureText(l.slice(0, m.index)).width : 0), y + sube); else pedazos(r, m.index, m.index + m[0].length, sube); } } }); x.globalAlpha = base;
  } else {
    if (mov && mov.k === 'brillo') { x.save(); x.shadowColor = claro(o.color) ? o.color : '#ffffff'; x.shadowOffsetY = 0; x.shadowBlur = tam * (.25 + 1.1 * (1 - mov.p)); x.globalAlpha *= 1 - mov.p * mov.p; for (let v = 0; v < 2; v++) ren.forEach(l => { if (l.uno) x.fillText(l.t, cx, l.y); else pedazos(l, 0, l.t.length, 0, true); }); x.restore(); }
    ren.forEach(l => { if (l.uno) pon(l.t, cx, l.y); else pedazos(l, 0, l.t.length, 0); });
  }
  x.restore(); return { x: cx - an / 2 - tam * mayor * .6, y: cy - h / 2 - tam * mayor * .4, w: an + tam * mayor * 1.2, h: h + tam * mayor * .8 };
}
const W0 = x => x.canvas.width;
function dibujarEstrofa(x, L, e, W, H, mov) {
  const q = tender(x, L, e, W, H); return q && pintarRenglones(x, q.ren, { ...L, tam: q.tam, al: q.al, cx: q.cx, cy: q.cy, d: q.d, mov });
}
const estrofaEn = (L, t) => L.estrofas.findIndex(e => t >= e.a - .001 && t < e.b);
// Para exportar: cada estrofa en su propia imagen, recortada justo a lo que ocupa
async function capasLetra(pr, W, H, dur, id, limpiar) {
  if (!letraSeVe(pr)) return []; const L = pr.letra, x = document.createElement('canvas').getContext('2d'), k = animaDe(L);
  const r = []; for (let i = 0; i < L.estrofas.length; i++) { const e = L.estrofas[i], a = Math.max(0, e.a), b = Math.min(dur, e.b); if (b - a < .05) continue; const q = dibujarEstrofa(x, L, e, W, H), seg = durEntrada(k, e.t, b - a), g = seg && k !== 'suave' ? q && q.h * .18 : 0; if (!q) continue;
    const c = await capaMovida(k, (y, s) => dibujarEstrofa(y, L, e, W, H, s < seg ? { k, p: tope(s / seg) } : null), { x: q.x - g, y: q.y - g, w: q.w + g * 2, h: q.h + g * 2 }, W, H, a, b, seg, salidaDe(L, b - a), `letra${i}_${id}`, limpiar); if (c) r.push(c); }
  return r;
}

// ---------- ortografía: lo que un lector suele comerse ----------
const TILDES = {}; 'así aquí allí Jesús corazón oración salvación bendición canción perdón adoración redención compasión pasión tentación aflicción consolación creación nación habitación protección dirección resurrección mío mía míos mías día días alegría todavía armonía melodía después también jamás además través detrás quizás ángel ángeles espíritu cántico cánticos será serán vendrá vendrán dará darán podrá podrán tendrá tendrán habrá estará seré estaré iré tendré podré volveré seguiré alabaré adoraré cantaré rendiré serviré confiaré diré haré veré murió nació vivió sufrió venció único única música oíd caído oído raíz país río Edén Belén Jerusalén amén señor señora niño niños mañana pequeño pequeña dueño año años enseñó santísimo altísimo dulcísimo amadísimo'.split(' ').forEach(w => TILDES[w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')] = w);
function ortografia(t) {
  t = t.replace(/(^|[\s¿"“(])[i|l](?=[A-ZÁÉÍÓÚÑ][a-záéíóúñ])/g, '$1¡').replace(/([!?.,;:])(?=[A-Za-zÁÉÍÓÚÑáéíóúñ¿¡])/g, '$1 ').replace(/ +([,.;:!?])/g, '$1').replace(/[ \t]{2,}/g, ' ');
  t = t.replace(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g, w => { const b = TILDES[w.toLowerCase()]; return !b ? w : w.length > 1 && w === w.toUpperCase() ? b.toUpperCase() : w[0] === w[0].toUpperCase() ? b[0].toUpperCase() + b.slice(1) : b; });
  // Si cierra una exclamación o una pregunta que nunca se abrió, se abre donde empieza la frase
  for (const [ab, ci] of ['¡!', '¿?']) for (let i = t.indexOf(ci); i >= 0; i = t.indexOf(ci, i + 1)) {
    const antes = t.slice(0, i), cuenta = c => antes.split(c).length - 1; if (cuenta(ab) > cuenta(ci) || i && t[i - 1] === ci) continue; // ya estaba abierta
    let fin = i, p; do { const u = Math.max(...['!', '?', '.', ';', ':'].map(c => antes.lastIndexOf(c, fin - 1))); p = u + 1 + /^\s*/.exec(antes.slice(u + 1))[0].length; fin = u; } while (fin > 0 && /[a-záéíóúñ]/.test(t[p] || '') && !/[!?]/.test(t[fin])); // si la frase empieza en minúscula, viene de más atrás
    if (p < i) { t = t.slice(0, p) + ab + t.slice(p); i++; }
  }
  return t;
}
// Whisper, cuando no hay voz, inventa siempre las mismas frases
const INVENTOS = /(gracias por ver|subt[ií]tulos? (realizados|por|hechos)|amara\.org|suscr[ií]b|nos vemos en el pr[oó]ximo|m[uú]sica de (fondo|cierre)|^\W*(m[uú]sica|aplausos|risas|instrumental)\W*$)/i;

// ---------- del tiempo del archivo al del proyecto ----------
function alProyecto(pr, m, l) { // una estrofa puede quedar en la parte del video que se usa, o caer afuera
  const r = []; let s = 0; for (const p of pr.partes) { if (p.m === m) for (const e of l) { const a = Math.max(e.a, p.a), b = Math.min(e.b, p.b); if (b - a > Math.min(.6, (e.b - e.a) / 2)) r.push({ t: e.t, a: s + (a - p.a) / p.vel, b: s + (b - p.a) / p.vel }); } s += durParte(p); } return r;
}
// Al cortar, mover o acelerar partes, la letra acompaña a su pedazo de canción
function acompanar(de, a) {
  if (!a.letra || JSON.stringify(de.partes) === JSON.stringify(a.partes)) return; const r = [];
  const lugar = (pr, t) => { let s = 0; for (let i = 0; i < pr.partes.length; i++) { const p = pr.partes[i], d = durParte(p); if (t < s + d || i === pr.partes.length - 1) return { m: p.m, t: p.a + Math.min(d, t - s) * p.vel, i }; s += d; } };
  for (const e of a.letra.estrofas) {
    const p = lugar(de, e.a + .01), q = lugar(de, e.b - .01); if (!p || !q) continue; const fin = q.m === p.m && q.t > p.t ? q.t : p.t + (e.b - e.a) * de.partes[p.i].vel; let s = 0; const van = [];
    a.partes.forEach(x => { if (x.m === p.m) { const u = Math.max(p.t, x.a), v = Math.min(fin, x.b), t0 = s + (u - x.a) / x.vel, t1 = s + (v - x.a) / x.vel, ult = van[van.length - 1]; if (v - u > .02) { if (ult && t0 - ult.b < .06) ult.b = t1; else van.push({ a: t0, b: t1 }); } } s += durParte(x); });
    const m = van.sort((x, y) => (y.b - y.a) - (x.b - x.a))[0]; if (m && m.b - m.a > .3) r.push({ ...e, a: m.a, b: m.b }); }
  a.letra.estrofas = r.sort((x, y) => x.a - y.a); if (!r.length) a.letra = null;
}

// ---------- de dónde sale ----------
function hojaLetra() {
  const v = E.pr.partes.some(p => E.medios[p.m].datos.video), s = E.pr.partes.some(p => E.medios[p.m].datos.audio);
  abrirHoja(`<h2>¿De dónde sale la letra?</h2><div style="margin-top:8px">${[...(v ? [['lee', 'Está escrita en el video', 'La lee de la imagen y la separa en estrofas, para poder cambiar el fondo o la fuente.', '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M8 9h8M8 12h8M8 15h5"/>']] : []), ...(s ? [['oye', 'Se canta', 'Separa la voz, la escucha y la escribe. Conviene repasarla después.', '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/>']] : []), ['pega', 'La tengo yo', 'La pegás o la escribís, y se acomoda a la música.', '<path d="M9 4h6v3H9zM15 5h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h3M9 12h6M9 16h4"/>']].map(([k, t, n, i]) => `<button class="op" data-q="${k}">${svg(i, 26)}<span style="flex:1"><b>${t}</b><span class="nota">${n}</span></span></button>`).join('')}</div>`, b => {
    const q = b.dataset.q; if (!q) return; cerrarHoja(); toque(); if (q === 'lee') leerDelVideo(); else if (q === 'oye') escucharVoz(); else pegarLetra();
  });
}
const jsonDe = n => { try { return JSON.parse(decodeURIComponent(escape(atob(A.leerB64(n))))); } catch (e) { return null; } };
async function trabajoLetra(que, verbo, pasosDe, extra = {}) { // un trabajo por cada archivo que se usa
  parar(); if (E.panel) cerrarPanel(); E.guardado = ''; guardarProyecto(); const id = 'l' + Date.now(), ms = [...new Set(E.pr.partes.map(p => p.m))].map(i => E.medios[i]), van = [], lee = [];
  for (const m of ms) { const n = `${id}_${van.length}.json`, p = pasosDe(m, n); if (!p) continue; van.push({ id: id + van.length, nombre: E.nombre, clase: 'interno', salida: trabajo(n), durUs: m.datos.dur * 1e6, intentos: [p] }); lee.push([m.id, n]); }
  if (!van.length) return cartel('No hay nada para reconocer'); return trabajar({ tipo: 'letra', verbo, que, proy: E.id, lee, cola: van.map(t => ({ id: t.id, nombre: t.nombre, ext: '', clase: 'video' })), ...extra }, van);
}
function leerDelVideo() {
  return trabajoLetra('lee', 'Leyendo la letra de', (m, n) => {
    const v = m.datos.video; if (!v) return null; const k = Math.min(1, 1280 / Math.max(v.w, v.h)); return [{ prog: 'leer', peso: 1, args: [arranque.ffmpeg, trabajo(n), '2', String(par(v.w * k)), String(par(v.h * k)), N(m.datos.dur), '-i', m.ruta] }];
  });
}
// La voz ya separada se escucha mucho mejor que la canción entera
const vozSola = m => m.sep && separadas().find(s => s.id === m.sep) ? `${arranque.separaciones}/${m.sep}/voz.wav` : '';
const OIDO = { archivo: 'oido.bin', url: `https://github.com/${REPO}/releases/download/modelo-4/oido.bin`, sha: '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2', bytes: 574041195 };
// Con la voz separada de la música se equivoca mucho menos: si todavía no está separada, se separa antes
const separaAntes = m => m.datos.audio && !vozSola(m) && !(arranque.memoria && arranque.memoria < 3.2e9);
function escucharVoz(alinear) {
  const ms = [...new Set(E.pr.partes.map(p => p.m))].map(i => E.medios[i]), sepas = [];
  conOido(ms.some(separaAntes), () => trabajoLetra('oye', 'Escuchando la letra de', (m, n) => {
    if (!m.datos.audio) return null; const raw = n.replace('.json', '.raw'), oye = v => [{ prog: 'ffmpeg', peso: 2, args: ['-i', v, '-map', '0:a:0', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', '-f', 's16le', trabajo(raw)] }, { prog: 'escuchar', peso: 50, args: [A.modelo(OIDO.archivo, '' + OIDO.bytes), trabajo(raw), trabajo(n)] }];
    if (!separaAntes(m)) return oye(vozSola(m) || m.ruta);
    const id = 's' + Date.now() + sepas.length, dir = A.nuevaSeparacion(id), f32 = n.replace('.json', '.f32'); sepas.push(id);
    return [{ prog: 'ffmpeg', peso: 2, args: ['-i', m.ruta, '-map', '0:a:0', '-ac', '2', '-ar', '44100', '-f', 'f32le', trabajo(f32)] }, { prog: 'separar', peso: 60, args: argsSeparar(trabajo(f32), dir, 'voz') }, ...oye(dir + '/voz.wav')];
  }, { alinear: !!alinear, sepas }));
}
let bajaOido = null; // {fn, lista, ya, tot}
function conOido(conVoces, fn) {
  const lista = [OIDO, ...(conVoces ? [MODELOS.voces] : [])].filter(m => !A.modelo(m.archivo, '' + m.bytes)).map(m => ({ url: BAJA + m.archivo, ...m })), tot = lista.reduce((a, m) => a + m.bytes, 0);
  if (!lista.length) return fn(); if (+A.libre() < tot * 1.3) return cartel('No hay lugar en el teléfono para bajar lo que falta');
  abrirHoja(`<h2>Falta bajar el reconocedor de voz</h2><p class="nota" style="margin-top:8px">Para escribir lo que se canta hacen falta ${peso(tot)}. Se bajan una sola vez y después funciona sin internet. Conviene hacerlo con WiFi.${arranque.memoria && arranque.memoria < 3.6e9 ? ' Tu teléfono tiene poca memoria: puede que no le alcance.' : ''}</p><div class="barra" id="oi-b" style="height:8px;margin-top:16px" hidden><i></i></div><p class="nota" id="oi-n" style="margin-top:8px"></p><div class="par"><button class="chico" data-no>Cancelar</button><button class="grande" id="oi-ya">Bajar</button></div>`, b => {
    if ('no' in b.dataset) { if (bajaOido) { A.dejarDescarga('oido'); bajaOido = null; } return cerrarHoja(); } if (bajaOido) return; bajaOido = { fn, lista, ya: 0, tot }; $('oi-ya').disabled = true; $('oi-ya').textContent = 'Bajando'; $('oi-b').hidden = false; bajarOido(); });
}
const bajarOido = () => { const m = bajaOido.lista[0]; A.bajar('oido', m.url, m.sha, m.archivo); };
oir('bajando', d => { if (d.ficha !== 'oido' || !bajaOido || !$('oi-b')) return; const v = bajaOido.ya + d.bytes; $('oi-b').querySelector('i').style.width = v / bajaOido.tot * 100 + '%'; $('oi-n').textContent = `${peso(v)} de ${peso(bajaOido.tot)}`; });
oir('bajado', d => {
  if (d.ficha !== 'oido' || !bajaOido) return; const o = bajaOido; if (d.ok) { o.ya += o.lista.shift().bytes; if (o.lista.length) return bajarOido(); }
  bajaOido = null; if (d.ok) { if ($('oi-b')) { cerrarHoja(); o.fn(); } else cartel('Listo, el reconocedor de voz ya está bajado'); } else if ($('oi-n')) { $('oi-n').textContent = 'No se pudo bajar. ' + (d.error || ''); $('oi-ya').disabled = false; $('oi-ya').textContent = 'Probar de nuevo'; }
});

alTerminar.letra = async t => {
  for (const x of t.sepas || []) A.borrarSeparacion(x);
  const res = t.lee.map(([m, n]) => { const j = jsonDe(n); A.borrar(n); A.borrar(n.replace('.json', '.raw')); A.borrar(n.replace('.json', '.f32')); return [m, j]; }).filter(x => x[1]), mal = t.resultados.find(r => !r.ok && !r.cancelado), corta = t.resultados.some(r => r.cancelado);
  if (!E || E.id !== t.proy) await abrirProyecto(t.proy); else ir('editor'); if (!E) return; if (corta) return cartel('Cancelado'); if (!res.length) return mal ? verError(mal.error || 'No se pudo') : cartel('No se encontró ninguna letra');
  if (t.que === 'lee') {
    const l = res.flatMap(([m, j]) => alProyecto(E.pr, m, j.estrofas.map(e => ({ a: e.a, b: e.b, t: ortografia(e.t) })))).sort((a, b) => a.a - b.a); if (!l.length) return sinLetra('No encontré palabras escritas en la imagen.');
    cambiar(pr => pr.letra = { ...letraNueva(l, true), ...(pr.letra ? estiloDe(pr.letra) : {}) }); return hojaLeida(l.length);
  }
  const pal = res.map(([m, j]) => [m, palabrasDe(j)]);
  if (t.alinear && E.pr.letra) { const w = pal.flatMap(([m, p]) => alProyecto(E.pr, m, p.map(x => ({ t: x.t, a: x.a, b: x.b })))).sort((a, b) => a.a - b.a); const n = acomodarLetra(E.pr.letra.estrofas, w, durProyecto(E.pr)); if (!n) return sinLetra('No pude encontrar esa letra en la voz. Podés marcar los tiempos vos, mientras suena.', true); cambiar(pr => pr.letra.estrofas = n); ir('letra'); return cartel('Letra acomodada. Repasala mientras suena.'); }
  const l = pal.flatMap(([m, p]) => alProyecto(E.pr, m, enEstrofas(p))).sort((a, b) => a.a - b.a); if (!l.length) return sinLetra('No escuché a nadie cantando. Si le sacaste la voz, usá la canción original.');
  cambiar(pr => pr.letra = { ...letraNueva(l), ...(pr.letra ? estiloDe(pr.letra) : {}) }); ir('letra'); cartel('Repasá las palabras: cantadas se entienden peor que habladas.');
};
const estiloDe = ({ fuente, tam, color, estilo, x, y, may, suave, anim }) => ({ fuente, tam, color, estilo, x, y, may, suave, anim });
function sinLetra(t, marcar) { abrirHoja(`<h2>No salió</h2><p class="nota" style="margin-top:8px">${t}</p><div class="par"><button class="chico" data-no>Cerrar</button><button class="grande" data-si>${marcar ? 'Marcar yo' : 'Probar de otra forma'}</button></div>`, b => { cerrarHoja(); if ('si' in b.dataset) { if (marcar) { ir('letra'); empezarMarcar(); } else hojaLetra(); } }); }
function hojaLeida(n) {
  abrirHoja(`<h2>Leí ${n === 1 ? 'una estrofa' : n + ' estrofas'}</h2><p class="nota" style="margin-top:8px">Ahora podés cambiar el paisaje: la letra se vuelve a escribir encima, con la fuente que elijas.</p>${estilos().length ? `<p class="rot">Poner mi estilo</p><div class="puestas">${estilos().map(e => `<button data-est="${e.id}"><span class="tapa" style="background-size:cover;background-image:url(${webEst(e)})"></span><b>${esc(e.nombre)}</b></button>`).join('')}</div>` : ''}<div class="par"><button class="chico" data-rep>Repasar la letra</button><button class="grande" data-fon>Cambiar el fondo</button></div>`, b => { cerrarHoja(); if (b.dataset.est) ponerEstilo(b.dataset.est); else if ('rep' in b.dataset) ir('letra'); else abrirPanel('fondo'); });
}

// ---------- de palabras sueltas a estrofas ----------
function palabrasDe(j) { const r = []; for (const s of j.trozos) { const t = s.p.map(p => p[0]).join(' '); if (INVENTOS.test(t) || s.nada > .8) continue; const m = s.p.reduce((a, p) => a + p[3], 0) / Math.max(1, s.p.length); if (m < .3) continue; for (const p of s.p) if (/[\p{L}\p{N}]/u.test(p[0])) r.push({ t: p[0], a: p[1], b: Math.max(p[1] + .12, p[2]) }); else if (r.length) r[r.length - 1].t += p[0]; } return r; }
// Renglones y estrofas: se elige el reparto que deja largos parejos y corta donde hay coma, punto o silencio
function mejorCorte(n, maxLargo, costo) { const C = [0], V = [0]; for (let i = 1; i <= n; i++) { C[i] = 1e9; for (let k = Math.max(0, i - maxLargo); k < i; k++) { const c = C[k] + costo(k, i); if (c < C[i]) { C[i] = c; V[i] = k; } } } const r = []; for (let i = n; i > 0; i = V[i]) r.unshift([V[i], i]); return r; }
function enEstrofas(pal) {
  const n = pal.length; if (!n) return []; const largo = [0]; pal.forEach((p, i) => largo.push(largo[i] + p.t.length + 1));
  const calla = pal.map((p, i) => i === n - 1 ? 9 : Math.max(0, pal[i + 1].a - p.a - .09 * p.t.length - .12)), signo = pal.map(p => /[.!?]["»]?$/.test(p.t) ? 2.2 : /[;:]$/.test(p.t) ? 1.8 : /,$/.test(p.t) ? 1.3 : 0);
  const chica = /^(y|e|o|de|del|a|al|la|el|los|las|un|una|que|mi|tu|su|en|con|por|se|me|te|no|es)$/i; // un renglón no termina en una palabrita suelta
  const ren = mejorCorte(n, 12, (k, i) => { const l = largo[i] - largo[k] - 1; let dentro = 0; for (let q = k; q < i - 1; q++) dentro += Math.min(4, calla[q]) * .8 + (signo[q] > 1.5 ? 1.2 : 0); return ((l - 25) / 9) ** 2 + (l > 40 ? 6 : 0) + dentro + 1.6 - signo[i - 1] - Math.min(3, calla[i - 1]) * 1.2 + (chica.test(pal[i - 1].t) ? 2.5 : 0); })
    .map(([k, i]) => ({ t: pal.slice(k, i).map(x => x.t).join(' '), a: pal[k].a, b: pal[i - 1].a + .09 * pal[i - 1].t.length + Math.min(1, calla[i - 1]), calla: calla[i - 1], signo: signo[i - 1] })), m = ren.length;
  const r = mejorCorte(m, 6, (k, i) => { let dentro = 0; for (let q = k; q < i - 1; q++) dentro += Math.min(6, ren[q].calla) * .9; return [9, 4, 1.8, .7, 0, 1.6, 3.6][i - k] + dentro - Math.min(6, ren[i - 1].calla) - (ren[i - 1].signo > 2 ? .9 : ren[i - 1].signo > 1.5 ? .5 : 0); })
    .map(([k, i]) => ({ t: ortografia(ren.slice(k, i).map(y => y.t[0].toUpperCase() + y.t.slice(1)).join('\n')), a: Math.max(0, ren[k].a - .25), b: ren[i - 1].b + .3 }));
  r.forEach((x, i) => { const s = r[i + 1]; if (s) x.b = s.a - x.b < 4 ? s.a : x.b + 1; }); return r;
}
const suelta = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
function acomodarLetra(est, pal, dur) { // busca cada palabra de la letra en lo que se escuchó, respetando el orden
  const L = est.flatMap((e, i) => suelta(e.t).map(w => ({ w, i }))), P = pal.flatMap(p => suelta(p.t).map(w => ({ w, a: p.a, b: p.b }))), n = L.length, m = P.length; if (!n || !m) return null;
  const pega = (a, b) => a === b ? 2 : a.length > 3 && b.length > 3 && (a.startsWith(b.slice(0, 4)) || a.endsWith(b.slice(-4))) ? 1.2 : a[0] === b[0] && Math.abs(a.length - b.length) < 2 && a.length > 2 ? .2 : -1, w = m + 1, S = new Float32Array((n + 1) * w), V = new Uint8Array((n + 1) * w);
  for (let i = 1; i <= n; i++) { S[i * w] = -.4 * i; V[i * w] = 1; } for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { const d = S[(i - 1) * w + j - 1] + pega(L[i - 1].w, P[j - 1].w), u = S[(i - 1) * w + j] - .4, v = S[i * w + j - 1] - .25, x = Math.max(d, u, v); S[i * w + j] = x; V[i * w + j] = x === d ? 0 : x === u ? 1 : 2; }
  let j = m, i = n; for (let k = 0; k <= m; k++) if (S[n * w + k] > S[n * w + j]) j = k; const par2 = []; while (i > 0 && j > 0) { const v = V[i * w + j]; if (!v) { if (pega(L[i - 1].w, P[j - 1].w) > .5) par2.push([L[i - 1].i, P[j - 1]]); i--; j--; } else if (v === 1) i--; else j--; }
  if (par2.length < n * .25) return null; const q = est.map(() => ({ a: null, b: null, n: 0 })); for (const [k, p] of par2) { q[k].a = q[k].a == null ? p.a : Math.min(q[k].a, p.a); q[k].b = Math.max(q[k].b || 0, p.b); q[k].n++; }
  // Lo que no se encontró se reparte entre sus vecinas
  const r = est.map((e, k) => ({ ...e, a: q[k].a == null ? null : Math.max(0, q[k].a - .3), f: q[k].b })); for (let k = 0; k < r.length; k++) if (r[k].a == null) { let z = k; while (z < r.length && r[z].a == null) z++; const a0 = k ? r[k - 1].a : 0, a1 = z < r.length ? r[z].a : dur, c = z - k + 1; for (let y = k; y < z; y++) r[y].a = a0 + (a1 - a0) * (y - k + 1) / c; k = z; }
  for (let k = 1; k < r.length; k++) r[k].a = Math.max(r[k].a, r[k - 1].a + .4); return r.map(({ f, ...e }, k) => { const s = r[k + 1], fin = Math.max(e.a + 1, (f || 0) + 1); return { ...e, a: e.a, b: Math.min(dur, s ? (s.a - fin < 4 ? s.a : fin) : Math.max(fin, Math.min(dur, e.a + 4))) }; });
}
function partirLetra(t) { const b = t.replace(/\r/g, '').split(/\n[ \t]*\n+/).map(x => x.split('\n').map(y => y.trim()).filter(Boolean)).filter(x => x.length); if (b.length > 1 || (b[0] || []).length <= 5) return b.map(x => x.join('\n')); const r = []; for (let i = 0; i < b[0].length; i += 4) r.push(b[0].slice(i, i + 4).join('\n')); return r; }
function pegarLetra() {
  abrirHoja(`<h2>Pegá o escribí la letra</h2><p class="nota" style="margin-top:6px">Dejá un renglón vacío entre estrofa y estrofa. Si el coro se repite, ponelo cada vez que se canta.</p><textarea class="texto" id="le-t" rows="9" style="padding:13px 15px;resize:none;line-height:1.45" placeholder="Primera estrofa…" aria-label="Letra"></textarea><div class="par"><button class="chico" data-no>Cancelar</button><button class="grande" data-si>Usar esta letra</button></div>`, b => {
    if (!('si' in b.dataset)) return cerrarHoja(); const e = partirLetra($('le-t').value); if (!e.length) return cartel('Falta la letra'); cerrarHoja(); const d = durProyecto(E.pr); cambiar(pr => pr.letra = { ...letraNueva(e.map((t, i) => ({ t, a: d * i / e.length, b: d * (i + 1) / e.length }))), ...(pr.letra ? estiloDe(pr.letra) : {}) }); hojaTiempos();
  }); $('le-t').focus();
}
function hojaTiempos() {
  const s = E.pr.partes.some(p => E.medios[p.m].datos.audio);
  abrirHoja(`<h2>¿Cuándo va cada estrofa?</h2><div style="margin-top:8px">${[...(s ? [['oye', 'Acomodarla sola', 'Escucha la voz y busca dónde se canta cada una.', '<path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/>']] : []), ['yo', 'Marcarla yo', 'Suena el himno y tocás un botón cuando empieza cada estrofa.', '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.5-1.5-6-4l-1.7-3a1.4 1.4 0 0 1 2.4-1.5L9 14"/>'], ['no', 'Dejarla repartida pareja', 'Después la ajustás a mano.', '<path d="M4 6h16M4 12h16M4 18h16"/>']].map(([k, t, n, i]) => `<button class="op" data-q="${k}">${svg(i, 26)}<span style="flex:1"><b>${t}</b><span class="nota">${n}</span></span></button>`).join('')}</div>`, b => {
    const q = b.dataset.q; if (!q) return; cerrarHoja(); if (q === 'oye') return escucharVoz(true); ir('letra'); if (q === 'yo') empezarMarcar();
  });
}

// ---------- panel del editor ----------
const tiraFuentes = (id, v) => `<div class="fuentes" id="${id}">${FUENTES.map(([k, n]) => `<button data-v="${k}" aria-pressed="${(v || 'titulos') === k}" style="font-family:${k === 'titulos' ? 'Titulos;font-weight:800' : `'l-${k}'`}">${n}</button>`).join('')}</div>`;
const tonosDe = (id, v) => `<div class="tonos" id="${id}">${TONOS.map(c => `<button data-v="${c}" aria-pressed="${v === c}" aria-label="Color ${c}" style="background:${c}"></button>`).join('')}</div>`;
const unaComa = v => String(v).replace('.', ',');
function panelLetra() {
  const L = E.pr.letra; return cabezaP('Letra', true) + `<div class="dos-b"><button class="chico" data-le="corr">${svg('<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', 19)}Corregir y tiempos</button><button class="chico" data-le="otra">${svg('<path d="M20 11a8 8 0 1 0-2.3 6M20 5v6h-6"/>', 19)}Reconocer de nuevo</button></div>`
    + (L.pegada && !E.pr.fondo ? llave('l-igual', 'Escribirla sobre el video', 'El video ya trae su letra. Si cambiás el fondo, la nueva aparece sola.', L.igual) : '')
    + panelTamanos(L) + '<p class="rot">Fuente</p>' + tiraFuentes('l-fue', L.fuente) + grupo('l-est', [['sombra', 'Sombra'], ['borde', 'Borde'], ['caja', 'Recuadro']], L.estilo) + tonosDe('l-col', L.color) + llave('l-may', 'Todo en mayúsculas', '', L.may) + '<p class="rot">Cómo entra</p>' + tiraAnima('l-ani', animaDe(L)) + llave('l-suave', 'Se va de a poco', '', L.suave) + '<p class="nota">Arrastrala sobre el video para ubicarla.</p>';
}
function alPanelLetra() { alPanelTamanos(E.pr.letra); const f = $('l-fue').querySelector('[aria-pressed=true]'); if (f) $('l-fue').scrollLeft = f.offsetLeft - 60; }
function tocarLetra(b, g, v) { // devuelve si había que redibujar el panel
  if (b.dataset.le === 'corr') { cerrarPanel(); return ir('letra'); } if (b.dataset.le === 'otra') return hojaLetra(); if (tocarTamano(b, g, v)) return true;
  if (g === 'l-ani') { cambiar(q => { q.letra.anim = v; }); const L = E.pr.letra, e = L.estrofas[Math.max(0, estrofaEn(L, E.t))]; if (letraSeVe(E.pr)) mostrarEntrada(e.a - .2, durEntrada(v, e.t, e.b - e.a) + .2); return true; }
  const k = { 'l-igual': 'igual', 'l-may': 'may', 'l-suave': 'suave' }[b.id]; if (k === 'suave' && !E.pr.letra.anim) E.pr.letra.anim = animaDe(E.pr.letra); if (k) { cambiar(q => q.letra[k] = !q.letra[k]); return true; }
  if (g === 'l-fue') { cambiar(q => q.letra.fuente = v); cargarFuente(v).then(() => E && verCapas()); return true; } if (g === 'l-est' || g === 'l-col') { cambiar(q => q.letra[g === 'l-est' ? 'estilo' : 'color'] = v); return true; }
}

// ---------- pantalla para corregir ----------
let abierta = -1, marcando = -1, altaT = 0;
const alto = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
function verEstrofas() {
  const L = E.pr.letra; if (!L) return ir('editor');
  $('le-lista').innerHTML = L.estrofas.map((e, i) => `<article class="estr ${i === abierta ? 'abre' : ''}" data-i="${i}"><div class="cab"><button class="cuando" data-ir aria-label="Escuchar desde acá">${svg('<path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/>', 15)}${hora(e.a, true)} – ${hora(e.b, true)}</button><button class="redondo" data-op aria-label="Opciones de la estrofa ${i + 1}">${PUNTOS}</button></div><textarea rows="1" aria-label="Estrofa ${i + 1}" spellcheck="true" lang="es">${esc(e.t)}</textarea>${i === abierta ? `<div class="tiempos"><div class="caja"><span class="nota">Empieza</span><b class="num">${hora(e.a, true)}</b><div class="pasos"><button data-t="a,-.2">−0,2</button><button data-t="a,.2">+0,2</button></div><button class="ya" data-t="a,ya">Ahora</button></div><div class="caja"><span class="nota">Termina</span><b class="num">${hora(e.b, true)}</b><div class="pasos"><button data-t="b,-.2">−0,2</button><button data-t="b,.2">+0,2</button></div><button class="ya" data-t="b,ya">Ahora</button></div></div>` : ''}</article>`).join('') + '<button class="chico" id="le-mas" style="width:100%;margin-top:12px;min-height:52px">Agregar una estrofa</button>';
  $('le-lista').querySelectorAll('textarea').forEach(alto); sigueLetra(true);
}
let cantada = -2;
function sigueLetra(ya) { // marca la estrofa que está sonando
  if (vista !== 'letra' || !E || !E.pr.letra) return; $('le-t0').textContent = hora(E.t, !E.suena); const i = estrofaEn(E.pr.letra, E.t); if (i === cantada && !ya) return; cantada = i;
  $('le-lista').querySelectorAll('.estr').forEach((x, k) => x.classList.toggle('canta', k === i)); if (E.suena && i >= 0 && marcando < 0) { const el = $('le-lista').children[i]; if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}
const cambiarLetra = fn => { anotar(); fn(E.pr.letra.estrofas); verEstrofas(); };
$('le-lista').addEventListener('input', e => { const i = e.target.closest('.estr'); if (!i) return; if (altaT !== i.dataset.i) { anotar(); altaT = i.dataset.i; } conTexto(E.pr.letra.estrofas[+i.dataset.i], e.target.value); alto(e.target); });
$('le-lista').addEventListener('focusin', e => { if (e.target.tagName === 'TEXTAREA' && E.suena) parar(); altaT = 0; });
$('le-lista').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; toque(); if (b.id === 'le-mas') { const l = E.pr.letra.estrofas, u = l[l.length - 1], d = durProyecto(E.pr), a = Math.min(d - 1, u ? u.b : 0); cambiarLetra(q => q.push({ t: '', a: Math.max(0, a), b: Math.min(d, a + 6) })); const t = $('le-lista').querySelectorAll('textarea'); return t[t.length - 1].focus(); }
  const i = +b.closest('.estr').dataset.i, l = E.pr.letra.estrofas, x = l[i]; if ('ir' in b.dataset) { abierta = i; const s = E.suena; irA(x.a + .01); verEstrofas(); if (!s || true) tocar(); return; }
  if (b.dataset.t) { const [k, v] = b.dataset.t.split(','), t = v === 'ya' ? E.t : x[k] + +v, d = durProyecto(E.pr); return cambiarLetra(() => { if (k === 'a') { x.a = Math.max(0, Math.min(t, x.b - .3)); const p = l[i - 1]; if (p && p.b > x.a) p.b = Math.max(p.a + .2, x.a); } else { x.b = Math.min(d, Math.max(t, x.a + .3)); const s = l[i + 1]; if (s && s.a < x.b) s.a = Math.min(s.b - .2, x.b); } }); }
  if ('op' in b.dataset) opcionesEstrofa(i);
});
function opcionesEstrofa(i) {
  const l = E.pr.letra.estrofas, x = l[i], n = x.t.split('\n').length, ta = $('le-lista').children[i].querySelector('textarea'), cur = document.activeElement === ta ? ta.value.slice(0, ta.selectionStart).split('\n').length : 0;
  abrirHoja(`<h2>Estrofa ${i + 1}</h2><div style="margin-top:8px">${[...(n > 1 ? [['partir', 'Partirla en dos', '<path d="M4 12h16M8 6l4-3 4 3M8 18l4 3 4-3"/>']] : []), ...(i < l.length - 1 ? [['unir', 'Unirla con la que sigue', '<path d="M12 3v7m0 0L8.5 6.5M12 10l3.5-3.5M12 21v-7m0 0-3.5 3.5M12 14l3.5 3.5"/>']] : []), ['copia', 'Repetirla más adelante', HERR.duplicar[1]], ['borrar', 'Borrarla', HERR.borrar[1]]].map(([k, t, d]) => `<button class="op" data-k="${k}"><span><b>${t}</b></span>${svg(d)}</button>`).join('')}</div>`, b => {
    const k = b.dataset.k; if (!k) return; cerrarHoja();
    if (k === 'borrar') return cambiarLetra(q => { q.splice(i, 1); abierta = -1; }); if (k === 'unir') return cambiarLetra(q => { unirTam(x, q[i + 1]); x.b = q[i + 1].b; q.splice(i + 1, 1); });
    if (k === 'partir') return cambiarLetra(q => { const r = x.t.split('\n'), c = cur > 0 && cur < r.length ? cur : Math.ceil(r.length / 2), m = x.a + (x.b - x.a) * c / r.length, z = r.slice(0, c).join('\n').length; q.splice(i, 1, { ...pedazoTam(x, 0, z), b: m }, { ...pedazoTam(x, z + 1, x.t.length), a: m }); });
    if (k === 'copia') return cambiarLetra(q => { const d = durProyecto(E.pr), a = Math.min(d - 1, Math.max(E.t, x.b)); q.push({ ...clon(x), a, b: Math.min(d, a + x.b - x.a) }); q.sort((p, r) => p.a - r.a); });
  });
}
// Marcar mientras suena: un toque cuando empieza cada estrofa
function empezarMarcar() { if (!E.pr.letra.estrofas.length) return; anotar(); marcando = 0; irA(0); verMarca(); tocar(); }
function verMarca() { const l = E.pr.letra && E.pr.letra.estrofas, si = marcando >= 0 && l && marcando < l.length; $('le-mando').hidden = si; $('le-marca').hidden = !si; if (!si) return; $('le-sig').textContent = l[marcando].t.split('\n')[0]; $('le-cual').textContent = `Tocá cuando empiece la estrofa ${marcando + 1} de ${l.length}`; const el = $('le-lista').children[marcando]; if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
$('le-ya').onclick = () => { const l = E.pr.letra.estrofas, t = Math.max(0, E.t - .15); toque(); if (marcando) l[marcando - 1].b = Math.max(l[marcando - 1].a + .3, t); const x = l[marcando], d = durProyecto(E.pr); x.a = t; x.b = Math.min(d, Math.max(t + 3, l[marcando + 1] ? t + 8 : d)); marcando++; if (marcando >= l.length) { marcando = -1; verEstrofas(); cartel('Listo, quedó marcada'); } else for (let k = marcando; k < l.length; k++) { l[k].a = Math.max(l[k].a, t + .4); l[k].b = Math.max(l[k].b, l[k].a + .4); } verEstrofas(); verMarca(); };
$('le-deja').onclick = () => { marcando = -1; parar(); verMarca(); verEstrofas(); };
$('le-tocar').onclick = () => { if (E.suena) parar(); else tocar(); }; $('le-marcar').onclick = () => { toque(); hojaTiempos(); };
$('le-listo').onclick = () => atras();
volverDe.letra = () => { marcando = -1; if (E && E.pr.letra) { E.pr.letra.estrofas = E.pr.letra.estrofas.filter(e => e.t.trim()).sort((a, b) => a.a - b.a); if (!E.pr.letra.estrofas.length) E.pr.letra = null; } ir('editor'); if (E && E.pr.letra && E.base === 'audio' && !E.pr.fondo) { abrirPanel('fondo'); cartel('Elegí un fondo y se arma el video'); } };
alEntrar.letra = () => { abierta = -1; marcando = -1; cantada = -2; verMarca(); verEstrofas(); }; alSalir.letra = v => { parar(); if (v !== 'editor') soltarVideos(); document.activeElement && document.activeElement.blur(); };
addEventListener('resize', () => { const t = document.activeElement; if (vista === 'letra' && t && t.tagName === 'TEXTAREA') setTimeout(() => t.scrollIntoView({ block: 'center' }), 60); }); // al salir el teclado, la estrofa que se corrige queda a la vista
