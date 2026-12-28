// Separar una canción: sacar la voz o repartir todos los instrumentos, y mezclarlos a gusto.
const BAJA = `https://github.com/${REPO}/releases/download/modelo-3/`;
const MODELOS = { // lo que el separador aprendió: se baja una sola vez, y el de instrumentos solo si se usa
  voces: { archivo: 'voces.sep', sha: 'ebdff1a5592bb76a609ee9d682aa3f7dcf0a9602f02a8bf8d1ecf5337ea22e68', bytes: 102246400 },
  instrumentos: { archivo: 'instrumentos.sep', sha: '837ea805dd129ee2c6ab08d3ceaee1756a1c5273ff4339db41c46fa1cbff82b7', bytes: 55163904 }
};
const SEIS = [['voz', 'Voz'], ['bateria', 'Batería'], ['bajo', 'Bajo'], ['guitarra', 'Guitarra'], ['piano', 'Piano'], ['otros', 'El resto']]; // las separaciones de la versión 2.1 tienen solo estos
// "Restos" es lo dudoso: donde la voz y la música suenan en la misma nota. Va aparte para regularlo de oído
const TODOS = [...SEIS, ['restos', 'Restos']], TRES = [['pista', 'Pista'], ['restos', 'Restos'], ['voz', 'Voz']], RESTOS = 40;
const canalesDe = s => s.que === 'voz' ? TRES : s.que === 'todo' ? TODOS : SEIS; let CANALES = TODOS;
let sepF = null, bajando = '';

// ---------- elegir y preparar ----------
function empezarSeparar() { pedir('uno', 'separar', llegaSeparar); }
function llegaSeparar(f, que) {
  if (que === 'nuevo') { if (sepF && sepF !== f) soltar(sepF); sepF = f; if (vista !== 'separar') ir('separar'); }
  if (vista === 'separar' && f === sepF) verSeparar();
}
volverDe.separar = () => { const vu = sepF && sepF.vuelve; if (bajando) { A.dejarDescarga(bajando); bajando = ''; } soltar(sepF); sepF = null; if (vu) return abrirProyecto(vu.proy); ir('inicio'); };
const estaEl = k => A.modelo(MODELOS[k].archivo, '' + MODELOS[k].bytes), faltan = que => (que === 'todo' ? ['voces', 'instrumentos'] : ['voces']).filter(k => !estaEl(k));
// Cada tramo de voces dura 13,35 s y el siguiente empieza 11,35 s después; los de instrumentos duran 7,8 s y avanzan 5,85
const cuantoTarda = (dur, que) => {
  const v = guardado('ritmoVoz', 0), i = guardado('ritmoIns', 0); if (!v) return '';
  const t = Math.ceil(dur / 11.35) * v + (que === 'todo' ? Math.ceil(dur / 5.85) * (i || v / 12) : 0) + 2;
  return t < 50 ? 'unos ' + Math.max(5, Math.round(t / 5) * 5) + ' segundos' : t < 95 ? 'cerca de un minuto' : 'unos ' + Math.round(t / 60) + ' minutos';
};
function verSeparar() {
  const f = sepF, d = f.datos, v = d && d.video, sin = d && !d.audio, poca = arranque.memoria && arranque.memoria < 3.2e9;
  $('sep-arch').innerHTML = `<div class="arch"><button class="mini ${v ? 'v' : ''} ${d && !sin && !f.error ? 'toca' : ''}" id="sep-ver" aria-label="Escuchar" ${f.mini ? `style="background-image:url(${f.mini})"` : ''}>${f.mini ? '' : IC[v ? 'video' : 'audio']}</button>
    <div><b>${esc(f.nombre)}</b><span class="nota">${f.error ? '' : d ? `<i>${hora(d.dur)}</i><i>${peso(f.bytes)}</i>` : f.parte < 1 ? 'Cargando ' + Math.round(f.parte * 100) + ' %' : 'Leyendo'}</span></div>
    <button class="redondo" id="sep-otro" aria-label="Elegir otro archivo">${svg('<path d="M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4"/>', 20)}</button>
    ${f.error || sin ? `<p class="aviso">${esc(f.error || 'Este video no tiene sonido.')}</p>` : ''}</div>`;
  $('sep-otro').hidden = !!f.vuelve; $('sep-otro').onclick = empezarSeparar; $('sep-ver').onclick = () => { if (d && !sin && !f.error) abrirRepro(f); };
  const fv = faltan('voz'), no = !d || sin || !!f.error || !!bajando, mb = l => peso(l.reduce((a, k) => a + MODELOS[k].bytes, 0));
  $('sep-nota').textContent = bajando ? '' : fv.length ? `La primera vez hay que bajar lo que el separador aprendió: ${mb(fv)}, una sola vez. Después funciona sin internet.`
    : poca ? 'Tu teléfono tiene poca memoria: puede tardar bastante o cortarse. Cerrá las otras apps antes de empezar.' : 'Todo pasa dentro de tu teléfono. Podés seguir usando otras apps mientras tanto.';
  $('sep-modos').hidden = !!bajando;
  $('sep-modos').innerHTML = [['voz', 'Quitar la voz', 'Te deja la pista para cantar y la voz sola.', '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M4 4l16 16"/>'], ['todo', 'Todos los instrumentos', 'Saca la voz y reparte el resto: batería, bajo, guitarra, piano.', '<path d="M5 20V9M10 20V4M15 20v-8M20 20V7"/>']]
    .map(([k, n, t, i]) => { const l = d && !no ? faltan(k).filter(x => x === 'instrumentos') : []; return `<button class="modo ${k}" data-modo="${k}" ${no ? 'disabled' : ''}>${svg(i, 26)}<span><b>${n}</b><span class="nota">${t}${l.length && !fv.length ? ` Baja ${mb(l)} la primera vez.` : ''}</span></span><em>${d ? cuantoTarda(d.dur, k) : ''}</em></button>`; }).join('');
  $('sep-muestra').disabled = no; $('sep-muestra').hidden = !!bajando; $('sep-baja').hidden = !bajando;
}
let sepDespues = null, bajaDe = [], bajaYa = 0, bajaTot = 0; // qué hacer cuando termina de bajar todo lo que falta
function conModelo(que, fn) { bajaDe = faltan(que); if (!bajaDe.length) return fn(); sepDespues = fn; bajaYa = 0; bajaTot = bajaDe.reduce((a, k) => a + MODELOS[k].bytes, 0); seguirBajando(); verSeparar(); }
function seguirBajando() { const m = MODELOS[bajaDe[0]]; bajando = 'modelo'; A.bajar('modelo', BAJA + m.archivo, m.sha, m.archivo); }
$('sep-modos').onclick = e => { const b = e.target.closest('[data-modo]'); if (!b) return; toque(); const m = b.dataset.modo; conModelo(m, () => separarYa(m)); };
$('sep-muestra').onclick = () => { toque(); conModelo('voz', muestraSeparar); };
oir('bajando', d => { if (d.ficha !== 'modelo') return; const van = bajaYa + d.bytes; $('sep-baja').querySelector('i').style.width = van / bajaTot * 100 + '%'; $('sep-baja').querySelector('p').textContent = `Bajando el separador, ${peso(van)} de ${peso(bajaTot)}`; });
oir('bajado', d => {
  if (d.ficha !== 'modelo') return; if (d.ok && vista === 'separar') { bajaYa += MODELOS[bajaDe.shift()].bytes; if (bajaDe.length) return seguirBajando(); }
  bajando = ''; if (vista !== 'separar') return; verSeparar(); if (d.ok) sepDespues(); else if (!d.cancelada) $('sep-nota').textContent = 'No se pudo bajar. ' + d.error;
});
const anotarTramos = t => { for (const [k, r] of [['ritmoVoz', /ritmo voz: ([\d.]+) s/], ['ritmoIns', /ritmo instrumentos: ([\d.]+) s/]]) { const m = String(t).match(r); if (m) guardar(k, +m[1]); } };
const argsSeparar = (raw, dir, que) => { const v = estaEl('voces'); return [raw, dir, que, v, que === 'todo' ? estaEl('instrumentos') : '-', v.replace(/[^/]+$/, 'hilos-' + arranque.version)]; };

async function separarYa(que) {
  const f = sepF, id = 's' + Date.now(), dir = A.nuevaSeparacion(id), raw = f.id + '_entrada.f32', v = f.datos.video;
  const minutos = f.datos.dur / 60; if (+A.libre() < minutos * 90e6 + 2e8 + (v && v.kbps ? v.kbps * 125 * f.datos.dur : 0)) { A.borrarSeparacion(id); return cartel('No hay lugar suficiente en el teléfono'); }
  // De los videos se guarda la imagen (copiada tal cual) para verla en la mezcladora y para armar el video final
  const vid = v ? (['h264', 'hevc', 'av1', 'mpeg4'].includes(v.codec) ? 'original.mp4' : 'original.mkv') : '', conVid = vid ? ['-map', '0:v:0', '-c:v', 'copy', ...(v.codec === 'hevc' ? ['-tag:v', 'hvc1'] : []), '-an', '-sn', '-dn', ...(vid.endsWith('mp4') ? ['-movflags', '+faststart'] : []), dir + '/' + vid] : [];
  const datos = { nombre: sinExt(f.nombre), dur: f.datos.dur, video: vid, info: f.datos, fecha: Date.now(), mini: f.mini || '', que, vuelve: f.vuelve };
  const son = ['-map', '0:a:0', '-ac', '2', '-ar', '44100', '-f', 'f32le', trabajo(raw)];
  const t = [{ id, nombre: datos.nombre, clase: 'interno', salida: dir + '/voz.wav', durUs: f.datos.dur * 1e6, intentos: [[
    { prog: 'ffmpeg', peso: 2, args: ['-i', f.ruta, ...son, ...conVid] },
    { prog: 'separar', peso: 97, args: argsSeparar(trabajo(raw), dir, que) }]] }];
  sepF = null; delete mediosTodos[f.id];
  if (!await trabajar({ tipo: 'separar', verbo: 'Separando', cola: [{ id, nombre: datos.nombre, ext: '', clase: 'audio' }], sep: id, datos, limpiar: [raw, f.archivo].filter(Boolean), soltar: f.archivo ? [] : [f.id] }, t)) A.borrarSeparacion(id);
}

// Separa solo unos segundos y deja comparar: sirve para decidir antes de esperar toda la canción
function muestraSeparar() {
  const f = sepF, d = f.datos, L = Math.min(8, d.dur); let nom = {};
  const pista = (k, n, l) => ({ k, n, async hacer() { return { wavs: l.map(([p, g]) => [nom[p], g]), archivos: l.map(([p]) => nom[p]) }; } });
  abrirComparar({ titulo: 'Muestra', onda: f, dur: d.dur, desde: 0, hasta: d.dur, largo: L, pos: d.dur * .4, video: null, sel: 'sinvoz',
    fuentes: [fuenteOriginal(f, 'Tu canción', null, false), pista('sinvoz', 'Sin voz', [['pista', 1], ['restos', RESTOS / 100]]), pista('limpia', 'Más limpia', [['pista', 1]]), pista('voz', 'Solo voz', [['voz', 1]])],
    async antes(t, Lm, id, atar) {
      const raw = id + '.f32', a = await consultar(['-ss', N(t), '-t', N(Lm), '-i', f.ruta, '-map', '0:a:0', '-ac', '2', '-ar', '44100', '-f', 'f32le', trabajo(raw)], atar); if (a.codigo) return a.registro;
      const r = await consultar({ prog: 'separar', args: argsSeparar(trabajo(raw), arranque.trabajo, 'voz') }, atar); A.borrar(raw); if (r.codigo) return r.registro; anotarTramos(r.registro);
      nom = {}; for (const [p] of TRES) { nom[p] = id + '_' + p + '.wav'; A.renombrar(p + '.wav', nom[p]); } return '';
    },
    nota: k => ({ src: 'Así suena tu canción entera.', sinvoz: 'El equilibrio recomendado. Después lo podés regular.', limpia: 'Queda menos voz, pero la música pierde algo de cuerpo.', voz: 'Lo que se reconoció como voz.' })[k], accion: () => 'Quitar la voz de la canción entera', alUsar() { ir('separar'); separarYa('voz'); }, volver: () => { ir('separar'); verSeparar(); } });
  verOnda(f);
}
alTerminar.separar = t => {
  const r = t.resultados[0] || {};
  if (r.ok) { anotarTramos(r.registro || ''); A.anotarSeparacion(t.sep, JSON.stringify(t.datos)); podar(); return abrirMezcla({ ...t.datos, id: t.sep }); }
  A.borrarSeparacion(t.sep); ir('inicio');
  if (r.cancelado) cartel('Cancelado'); else { cartel('No se pudo separar'); verError((/137|Killed/.test(r.error || '') ? 'Al teléfono le faltó memoria. Cerrá otras apps y probá de nuevo.\n\n' : '') + (r.error || '')); }
};
const separadas = () => { try { return JSON.parse(A.separaciones()).sort((a, b) => b.fecha - a.fecha); } catch (e) { return []; } };
function podar() { separadas().slice(5).forEach(s => A.borrarSeparacion(s.id)); } // se guardan las últimas 5

// ---------- mezcladora ----------
let M = null; const mv = $('mez-video');
// Combinaciones de un toque: a qué volumen va cada canal nombrado (los demás a 100), o qué canal queda solo
const RAPIDOS_3 = [['Sin voz', { voz: 0, restos: RESTOS }], ['Más limpia', { voz: 0, restos: 0 }], ['Más llena', { voz: 0, restos: 100 }], ['Solo voz', ['voz']], ['Todo', {}]];
const RAPIDOS_7 = [['Todo', {}], ['Sin voz', { voz: 0, restos: RESTOS }], ['Solo voz', ['voz']], ['Sin batería', { bateria: 0 }], ['Sin guitarra', { guitarra: 0 }], ['Sin bajo', { bajo: 0 }], ['Sin piano', { piano: 0 }], ['Solo batería y bajo', ['bateria', 'bajo']]]; let RAPIDOS = RAPIDOS_7;
function ponerRapido(i) { const q = RAPIDOS[i][1], de = k => Array.isArray(q) ? (q.includes(k) ? 100 : 0) : q[k] ?? 100; M.solo = -1; M.vol = CANALES.map(([k]) => de(k) || 100); M.mudo = CANALES.map(([k]) => !de(k)); }
let mezDesde = 'inicio'; volverDe.mezcla = () => { if (mezDesde === 'proyectos') pesProy = 'sep'; ir(mezDesde); };
function abrirMezcla(s) {
  CANALES = canalesDe(s); RAPIDOS = s.que === 'voz' ? RAPIDOS_3 : RAPIDOS_7; mezDesde = vista === 'proyectos' ? 'proyectos' : 'inicio'; const ms = A.mezAbrir(s.id, CANALES.map(c => c[0]).join()); if (!ms) return ir('inicio');
  M = { s, ms: +ms, pos: 0, suena: false, vel: 1, cuando: 0, solo: -1 }; ponerRapido(0);
  $('mez-t').textContent = s.nombre;
  mv.hidden = !s.video; if (s.video) { mv.src = `/separaciones/${s.id}/${s.video}`; mv.onerror = () => { if (mv.error) mv.hidden = true; }; mv.onloadeddata = () => { if (!mv.currentTime) mv.currentTime = .001; }; }
  $('rapidos').innerHTML = RAPIDOS.map(([n], i) => `<button data-i="${i}" aria-pressed="${!i}">${n}</button>`).join('');
  $('canales').innerHTML = CANALES.map(([k, n], i) => `<div class="canal" data-i="${i}" style="--c:var(--${k})"><button class="nom" aria-pressed="true" aria-label="Encender o apagar ${n}"><span>${n}</span></button><div class="cv desl"><canvas></canvas><input type="range" min="0" max="150" step="5" value="100" style="--p:66.6%;--c:var(--${k})" aria-label="Volumen de ${n}"></div><button class="solo" aria-pressed="false" aria-label="Escuchar solo ${n}">Solo</button></div>`).join('');
  $('mez-nota').hidden = !CANALES.some(c => c[0] === 'restos');
  ir('mezcla'); if (!mezE) mezE = new Estudio($('mez-est'), FM); M.total = { onda: null, ondaVa: 0 }; mezE.abrir(M.total, M.ms / 1000); ondasMez();
}
alSalir.mezcla = v => { if (!M || v === 'proceso') { if (M && M.suena) { A.mezPausa(); mv.pause(); M.suena = false; } return; } A.mezCerrar(); mv.pause(); mv.removeAttribute('src'); mv.load(); M = null; pulso = 0; mezE.cerrar(); };
const nivelDe = i => M.solo >= 0 ? (i === M.solo ? M.vol[i] / 100 : 0) : M.mudo[i] ? 0 : M.vol[i] / 100;
function aplicarMez(rapido) {
  CANALES.forEach((c, i) => {
    A.mezNivel(i, nivelDe(i)); const el = $('canales').children[i], r = el.querySelector('input');
    el.classList.toggle('mudo', nivelDe(i) === 0); r.value = M.vol[i]; relleno(r); el.querySelector('.solo').setAttribute('aria-pressed', M.solo === i);
  });
  sumaMez(); if (rapido !== -2) [...$('rapidos').children].forEach((b, i) => b.setAttribute('aria-pressed', i === rapido));
}
$('rapidos').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; ponerRapido(i); toque(); aplicarMez(i); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
};
$('canales').addEventListener('click', e => {
  const c = e.target.closest('.canal'), b = e.target.closest('button'); if (!b) return; const i = +c.dataset.i;
  if (b.classList.contains('solo')) M.solo = M.solo === i ? -1 : i; else { if (M.solo >= 0) { M.mudo = CANALES.map((_, k) => k !== M.solo); M.solo = -1; } M.mudo[i] = !M.mudo[i]; if (!M.mudo[i] && !M.vol[i]) M.vol[i] = 100; }
  toque(); aplicarMez(-1);
});
$('canales').addEventListener('input', e => { const i = +e.target.closest('.canal').dataset.i; let v = +e.target.value; if (Math.abs(v - 100) < 5) v = 100; M.vol[i] = v; M.mudo[i] = false; if (M.solo >= 0 && M.solo !== i) M.solo = -1; aplicarMez(-1); });
let mezE = null;
// La mezcladora suena en la parte nativa: acá se sigue su reloj entre un aviso y el siguiente
const FM = {
  t: () => !M ? 0 : M.suena ? Math.min(M.ms, M.pos + Math.min(400, performance.now() - M.cuando) * M.vel) / 1000 : M.pos / 1000, suena: () => !!M && M.suena,
  tocar() { M.suena = true; M.cuando = performance.now(); A.mezTocar(); if (M.s.video) { mv.currentTime = M.pos / 1000; mv.play().catch(() => { }); } },
  pausar() { if (!M || !M.suena) return; M.pos = this.t() * 1000; M.suena = false; A.mezPausa(); mv.pause(); },
  ir(t) { const ms = Math.round(t * 1000); M.pos = ms; M.cuando = performance.now(); M.espera = performance.now() + 130; A.mezIr(ms); if (M.s.video && !mv.seeking) mv.currentTime = t; },
  vel(v) { if (!M) return; M.vel = v; A.mezVelocidad(v); mv.playbackRate = v; }
};
async function ondasMez() { // una onda por instrumento, y arriba la suma de lo que está encendido
  const m = M, dir = '/separaciones', n = 420, dur = m.ms / 1000; m.ondas = CANALES.map(() => ({}));
  const pintar = () => { if (M !== m) return; sumaMez(); m.ondas.forEach((o, i) => { const c = $('canales').children[i]; if (c) dibujarOnda(c.querySelector('canvas'), { onda: o.onda, va: o.ondaVa || 0, p: 1, a: 0, b: 1, v0: 0, v1: 1, paso: 3.4, color: getComputedStyle(document.documentElement).getPropertyValue('--' + CANALES[i][0]).trim() }); }); };
  const fn = o => { if (m.ondas.includes(o)) pintar(); }; alOir.add(fn); await Promise.all(CANALES.map(([k], i) => ondaDe(m.ondas[i], arranque.separaciones + '/' + m.s.id + '/' + k + '.wav', dur, n))); alOir.delete(fn); pintar();
}
function sumaMez() { const O = M.ondas; if (!O || !O[0].onda) return; const n = O[0].onda.length, t = M.total, g = CANALES.map((_, i) => nivelDe(i)); t.ondaVa = Math.min(...O.map(o => o.ondaVa || 0)); const u = new Uint8Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < O.length; k++) { const v = (O[k].onda ? O[k].onda[i] : 0) / 255; s += v * v * v * v * g[k] * g[k]; } u[i] = Math.min(255, Math.sqrt(Math.sqrt(s)) * 255); } t.onda = u; if (mezE) mezE.visto = ''; }
oir('mezcla', d => {
  if (!M) return;
  d.niveles.forEach((n, i) => { const e = $('canales').children[i]; if (e) e.querySelector('.nom').style.setProperty('--n', d.fin ? 0 : Math.min(1, Math.sqrt(n))); });
  pulso = d.fin ? 0 : Math.min(1, Math.max(...d.niveles) * 1.1);
  if (d.fin) { M.suena = false; mv.pause(); M.pos = 0; return; }
  if (!M.suena || performance.now() < (M.espera || 0)) return; M.pos = d.ms; M.cuando = performance.now();
  if (M.s.video && !mv.seeking && Math.abs(mv.currentTime - d.ms / 1000) > .12) mv.currentTime = d.ms / 1000 + .04;
});

// ---------- guardar ----------
let gu = { que: 'mezcla', fmt: 'mp3' };
$('mez-guardar').onclick = () => { gu = { que: M.s.video ? 'video' : 'mezcla', fmt: gu.fmt }; hojaGuardar(); };
function hojaGuardar() {
  const q = [...(M.s.video ? [['video', 'El video con esta mezcla', 'La imagen queda igual y cambia el sonido.']] : []), ['mezcla', 'Solo el sonido', 'Un archivo de audio con la mezcla como la escuchás.'], M.s.que === 'voz' ? ['pistas', 'La pista y la voz, cada una aparte', 'Dos archivos. La pista va con los restos como los dejaste.'] : ['pistas', 'Cada instrumento por separado', 'Un archivo para cada uno de los que están encendidos.']];
  const f = [['mp3', 'MP3'], ['m4a', 'M4A'], ['wav', 'WAV'], ['flac', 'FLAC']];
  abrirHoja(`<h2>¿Qué querés guardar?</h2><div style="margin-top:8px">${q.map(([k, t, n]) => `<button class="op" data-q="${k}" role="radio" aria-checked="${gu.que === k}"><span><b>${t}</b><span class="nota">${n}</span></span><i class="llave"></i></button>`).join('')}</div>
    ${gu.que === 'video' ? '' : grupo('gu-f', f, gu.fmt)}<div class="par"><button class="chico" data-edi>Seguir en el editor</button><button class="grande" data-ok>Guardar</button></div>`, b => {
    if (b.dataset.q) { gu.que = b.dataset.q; hojaGuardar(); } else if (b.dataset.v) { gu.fmt = b.dataset.v; hojaGuardar(); }
    else if ('ok' in b.dataset) { cerrarHoja(); guardarMezcla(); } else if ('edi' in b.dataset) { cerrarHoja(); guardarMezcla(true); }
  });
}
// Las pistas encendidas, cada una con su volumen, sumadas
function mezclaArgs(s) {
  const van = CANALES.map(([k], i) => [k, nivelDe(i)]).filter(x => x[1] > 0), dir = arranque.separaciones + '/' + s.id;
  return { van, ent: van.flatMap(([k]) => ['-i', `${dir}/${k}.wav`]), g: van.map(([, v], i) => `[${i}:a]volume=${N(v)}[p${i}]`).join(';') + ';' + van.map((_, i) => `[p${i}]`).join('') + `amix=inputs=${van.length}:normalize=0:duration=longest,alimiter=limit=0.97:level=disabled[m]` };
}
async function guardarMezcla(alEditor) {
  const s = M.s, { van, ent, g } = mezclaArgs(s); if (!van.length) return cartel('Encendé al menos un instrumento');
  const firmes = CANALES.filter(c => c[0] !== 'restos'), on = firmes.filter(c => van.some(x => x[0] === c[0])), quita = firmes.filter(c => !on.includes(c)).map(c => c[1].toLowerCase());
  const nom = limpio(s.nombre + '.x') + (!on.length ? ' (restos)' : !quita.length ? ' (mezcla)' : on.length === 1 && on[0][0] === 'pista' ? ' (pista)' : on.length === 1 ? ` (solo ${on[0][1].toLowerCase()})` : quita.length <= 2 ? ' (sin ' + quita.join(' ni ') + ')' : ' (mezcla)');
  const orig = arranque.separaciones + '/' + s.id + '/' + s.video, v = s.info.video, dur = { durUs: s.dur * 1e6 };
  if (alEditor) {
    const id = 'e' + Date.now(), n = id + (s.video ? '.mp4' : '.wav'); cartel('Preparando para el editor');
    const r = await consultar([...ent, ...(s.video ? ['-i', orig] : []), '-filter_complex', g, ...(s.video ? ['-map', `${van.length}:v:0`] : []), '-map', '[m]', ...(s.video ? (['h264', 'hevc'].includes(v.codec) ? ['-c:v', 'copy', ...(v.codec === 'hevc' ? ['-tag:v', 'hvc1'] : [])] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p']) : []), ...(s.video ? ['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'] : ['-c:a', 'pcm_s16le']), trabajo(n)]);
    if (r.codigo) return verError(r.registro);
    const f = mediosTodos[id] = { id, nombre: nom + (s.video ? '.mp4' : '.wav'), archivo: n, ruta: trabajo(n), web: enWeb(n), bytes: 0, parte: 1, ext: s.video ? 'mp4' : 'wav', sep: s.id, mini: s.mini || '' };
    f.datos = leerDatos((await consultar(['-i', f.ruta])).registro); const vu = s.vuelve;
    if (vu && proyectos().some(p => p.id === vu.proy)) { // salió del editor: vuelve al mismo proyecto, con los mismos cortes
      await abrirProyecto(vu.proy); if (E && E.medios[vu.m]) { adoptar(f); E.medios[id] = f; cambiar(pr => { pr.partes.forEach(p => { if (p.m === vu.m) p.m = id; }); }); prepararMedio(f); irA(E.t); return cartel('Listo: el proyecto quedó con esta mezcla'); }
    }
    return abrirEditor([f]);
  }
  let tr;
  const re = CANALES.findIndex(c => c[0] === 'restos'), conRestos = ['-i', `${arranque.separaciones}/${s.id}/pista.wav`, '-i', `${arranque.separaciones}/${s.id}/restos.wav`, '-filter_complex', `[1:a]volume=${N(re < 0 ? 0 : nivelDe(re) || (M.solo >= 0 ? RESTOS / 100 : 0))}[r];[0:a][r]amix=inputs=2:normalize=0,alimiter=limit=0.97:level=disabled[m]`, '-map', '[m]'];
  if (gu.que === 'pistas') tr = (s.que === 'voz' ? [['pista'], ['voz']] : van).map(([k]) => { const id = k + Date.now(), out = trabajo(id + '.' + gu.fmt); return { id, nombre: limpio(s.nombre + '.x') + ' - ' + CANALES.find(c => c[0] === k)[1], ext: gu.fmt, clase: 'audio', salida: out, ...dur, intentos: [[[...(k === 'pista' ? conRestos : ['-i', `${arranque.separaciones}/${s.id}/${k}.wav`]), ...codecAudio(gu.fmt, 'alta'), out]]] }; });
  else {
    const vid = gu.que === 'video', ext = vid ? 'mp4' : gu.fmt, id = 'm' + Date.now(), out = trabajo(id + '.' + ext);
    const arg = c => [...ent, ...(vid ? ['-i', orig] : []), '-filter_complex', g, ...(vid ? ['-map', `${van.length}:v:0`] : []), '-map', '[m]', ...(vid ? c : []), ...(vid ? ['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'] : codecAudio(gu.fmt, 'alta')), out];
    const rec = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p'], copia = ['-c:v', 'copy', ...(v && v.codec === 'hevc' ? ['-tag:v', 'hvc1'] : [])];
    tr = [{ id, nombre: nom, ext, clase: vid ? 'video' : 'audio', salida: out, ...dur, intentos: vid ? (['h264', 'hevc'].includes(v.codec) ? [[arg(copia)], [arg(rec)]] : [[arg(rec)]]) : [[arg()]] }];
  }
  trabajar({ tipo: 'mezcla', verbo: 'Guardando', sep: s, cola: tr.map(t => ({ id: t.id, nombre: t.nombre, ext: t.ext, clase: t.clase, antes: 0 })) }, tr);
}
alTerminar.mezcla = t => verResultados(t, 'Volver a la mezcla', M ? 'mezcla' : 'inicio');
alEntrar.mezcla = () => { if (M) aplicarMez(-2); };
