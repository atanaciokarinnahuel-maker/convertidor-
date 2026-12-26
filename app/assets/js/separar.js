// Separar una canción en instrumentos y mezclarlos a gusto.
const MODELO = { url: `https://github.com/${REPO}/releases/download/modelo-1/separador-6.onnx`, sha: '7ff28a5f4b0ce56253314ffd96dd35e5ea5705396641ecd96c03702f86674e04', bytes: '57801368' };
const CANALES = [['voz', 'Voz'], ['bateria', 'Batería'], ['bajo', 'Bajo'], ['guitarra', 'Guitarra'], ['piano', 'Piano'], ['otros', 'El resto']];
let sepF = null, bajando = '';

// ---------- elegir y preparar ----------
function empezarSeparar() { pedir('uno', 'separar', llegaSeparar); }
function llegaSeparar(f, que) {
  if (que === 'nuevo') { if (sepF && sepF !== f) soltar(sepF); sepF = f; if (vista !== 'separar') ir('separar'); }
  if (vista === 'separar' && f === sepF) verSeparar();
}
volverDe.separar = () => { if (bajando) { A.dejarDescarga(bajando); bajando = ''; } soltar(sepF); sepF = null; ir('inicio'); };
function verSeparar() {
  const f = sepF, d = f.datos, v = d && d.video, sin = d && !d.audio, hay = A.modelo(MODELO.bytes), poca = arranque.memoria && arranque.memoria < 5e9;
  $('sep-arch').innerHTML = `<div class="arch"><div class="mini ${v ? 'v' : ''}" ${f.mini ? `style="background-image:url(${f.mini})"` : ''}>${f.mini ? '' : IC[v ? 'video' : 'audio']}</div>
    <div><b>${esc(f.nombre)}</b><span class="nota">${f.error ? '' : d ? `<i>${hora(d.dur)}</i><i>${peso(f.bytes)}</i>` : f.parte < 1 ? 'Cargando ' + Math.round(f.parte * 100) + ' %' : 'Leyendo'}</span></div>
    <button class="redondo" id="sep-otro" aria-label="Elegir otro archivo">${svg('<path d="M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4"/>', 20)}</button>
    ${f.error || sin ? `<p class="aviso">${esc(f.error || 'Este video no tiene sonido.')}</p>` : ''}</div>`;
  $('sep-otro').onclick = empezarSeparar;
  $('sep-nota').textContent = bajando ? '' : !hay ? 'La primera vez hay que bajar el separador: son 58 MB, una sola vez. Después funciona sin internet.'
    : poca ? 'Tu teléfono tiene poca memoria: puede tardar bastante o cortarse. Cerrá las otras apps antes de empezar.'
      : d && d.dur > 720 ? 'Es largo: va a tardar bastante. Conviene tener el teléfono enchufado.' : 'Todo pasa dentro de tu teléfono. Podés seguir usando otras apps mientras tanto.';
  const b = $('sep-ya'); b.disabled = !d || sin || !!f.error || !!bajando; b.hidden = !!bajando; b.textContent = !d && !f.error ? 'Cargando' : hay ? 'Separar' : 'Bajar el separador y empezar';
  $('sep-baja').hidden = !bajando;
}
$('sep-ya').onclick = () => { if (A.modelo(MODELO.bytes)) return separarYa(); bajando = 'modelo'; verSeparar(); A.bajar('modelo', MODELO.url, MODELO.sha, 'modelo'); };
oir('bajando', d => { if (d.ficha !== 'modelo') return; const p = d.total > 0 ? d.bytes / d.total : 0; $('sep-baja').querySelector('i').style.width = p * 100 + '%'; $('sep-baja').querySelector('p').textContent = `Bajando el separador, ${peso(d.bytes)} de ${peso(d.total)}`; });
oir('bajado', d => { if (d.ficha !== 'modelo') return; bajando = ''; if (vista !== 'separar') return; if (d.ok) separarYa(); else { verSeparar(); if (!d.cancelada) $('sep-nota').textContent = 'No se pudo bajar. ' + d.error; } });

async function separarYa() {
  const f = sepF, id = 's' + Date.now(), dir = A.nuevaSeparacion(id), raw = f.id + '_entrada.f32', v = f.datos.video;
  const minutos = f.datos.dur / 60; if (+A.libre() < minutos * 90e6 + 2e8) { A.borrarSeparacion(id); return cartel('No hay lugar suficiente en el teléfono'); }
  const ext = f.archivo.split('.').pop(), orig = A.moverASeparacion(f.archivo, id, 'original.' + ext); if (!orig) return cartel('No se pudo preparar el archivo');
  const datos = { nombre: sinExt(f.nombre), dur: f.datos.dur, video: v ? 'original.' + ext : '', orig: 'original.' + ext, info: f.datos, fecha: Date.now(), mini: f.mini || '' };
  const hilos = Math.max(2, Math.min(6, (arranque.nucleos || 4) - 2));
  const t = [{ id, nombre: datos.nombre, clase: 'interno', salida: dir + '/voz.wav', durUs: f.datos.dur * 1e6, intentos: [[
    { prog: 'ffmpeg', peso: 3, args: ['-i', orig, '-map', '0:a:0', '-ac', '2', '-ar', '44100', '-f', 'f32le', trabajo(raw)] },
    { prog: 'separar', peso: 97, args: [A.modelo(MODELO.bytes), trabajo(raw), dir, String(hilos)] }]] }];
  sepF = null; delete mediosTodos[f.id];
  if (!await trabajar({ tipo: 'separar', verbo: 'Separando', cola: [{ id, nombre: datos.nombre, ext: '', clase: 'audio' }], sep: id, datos, limpiar: [raw] }, t)) A.borrarSeparacion(id);
}
alTerminar.separar = t => {
  const r = t.resultados[0] || {};
  if (r.ok) { A.anotarSeparacion(t.sep, JSON.stringify(t.datos)); podar(); return abrirMezcla({ ...t.datos, id: t.sep }); }
  A.borrarSeparacion(t.sep); ir('inicio');
  if (r.cancelado) cartel('Cancelado'); else { cartel('No se pudo separar'); verError((/137|Killed/.test(r.error || '') ? 'Al teléfono le faltó memoria. Cerrá otras apps y probá de nuevo.\n\n' : '') + (r.error || '')); }
};
const separadas = () => { try { return JSON.parse(A.separaciones()).sort((a, b) => b.fecha - a.fecha); } catch (e) { return []; } };
function podar() { separadas().slice(5).forEach(s => A.borrarSeparacion(s.id)); } // se guardan las últimas 5

// ---------- mezcladora ----------
let M = null; const mv = $('mez-video');
const RAPIDOS = [['Todo', null], ['Sin voz', ['voz'], 0], ['Solo voz', ['voz'], 1], ['Sin batería', ['bateria'], 0], ['Sin guitarra', ['guitarra'], 0], ['Sin bajo', ['bajo'], 0], ['Sin piano', ['piano'], 0], ['Solo batería y bajo', ['bateria', 'bajo'], 1]];
function abrirMezcla(s) {
  const ms = A.mezAbrir(s.id); if (!ms) return ir('inicio');
  M = { s, ms: +ms, pos: 0, suena: false, vol: CANALES.map(() => 100), mudo: CANALES.map(() => false), solo: -1, tocandoBarra: false };
  $('mez-t').textContent = s.nombre; $('mez-b').textContent = hora(M.ms / 1000);
  mv.hidden = !s.video; if (s.video) { mv.src = `/separaciones/${s.id}/${s.video}`; mv.onerror = () => { mv.hidden = true; }; }
  $('rapidos').innerHTML = RAPIDOS.map(([n], i) => `<button data-i="${i}" aria-pressed="${!i}">${n}</button>`).join('');
  $('canales').innerHTML = CANALES.map(([k, n], i) => `<div class="canal" data-i="${i}" style="--c:var(--${k})"><button class="nom" aria-pressed="true" aria-label="Encender o apagar ${n}"><span>${n}</span></button><input type="range" min="0" max="150" step="5" value="100" style="--p:66.6%;--c:var(--${k})" aria-label="Volumen de ${n}"><button class="solo" aria-pressed="false" aria-label="Escuchar solo ${n}">Solo</button></div>`).join('');
  ir('mezcla'); botonMez(); posMez(0);
}
alSalir.mezcla = v => { if (!M || v === 'proceso') { if (M && M.suena) { A.mezPausa(); mv.pause(); M.suena = false; } return; } A.mezCerrar(); mv.pause(); mv.removeAttribute('src'); mv.load(); M = null; pulso = 0; };
const nivelDe = i => M.solo >= 0 ? (i === M.solo ? M.vol[i] / 100 : 0) : M.mudo[i] ? 0 : M.vol[i] / 100;
function aplicarMez(rapido) {
  CANALES.forEach((c, i) => {
    A.mezNivel(i, nivelDe(i)); const el = $('canales').children[i], r = el.querySelector('input');
    el.classList.toggle('mudo', nivelDe(i) === 0); r.value = M.vol[i]; relleno(r); el.querySelector('.solo').setAttribute('aria-pressed', M.solo === i);
  });
  if (rapido !== -2) [...$('rapidos').children].forEach((b, i) => b.setAttribute('aria-pressed', i === rapido));
}
$('rapidos').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i, [, q, solo] = RAPIDOS[i]; M.solo = -1; M.vol = CANALES.map(() => 100);
  M.mudo = CANALES.map(([k]) => q ? (solo ? !q.includes(k) : q.includes(k)) : false); toque(); aplicarMez(i); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
};
$('canales').addEventListener('click', e => {
  const c = e.target.closest('.canal'), b = e.target.closest('button'); if (!b) return; const i = +c.dataset.i;
  if (b.classList.contains('solo')) M.solo = M.solo === i ? -1 : i; else { if (M.solo >= 0) { M.mudo = CANALES.map((_, k) => k !== M.solo); M.solo = -1; } M.mudo[i] = !M.mudo[i]; if (!M.mudo[i] && !M.vol[i]) M.vol[i] = 100; }
  toque(); aplicarMez(-1);
});
$('canales').addEventListener('input', e => { const i = +e.target.closest('.canal').dataset.i; let v = +e.target.value; if (Math.abs(v - 100) < 5) v = 100; M.vol[i] = v; M.mudo[i] = false; if (M.solo >= 0 && M.solo !== i) M.solo = -1; aplicarMez(-1); });
function botonMez() { $('mez-tocar').innerHTML = M.suena ? IC.pausa : IC.tocar; $('mez-tocar').setAttribute('aria-label', M.suena ? 'Pausar' : 'Reproducir'); }
function posMez(ms) { M.pos = ms; $('mez-a').textContent = hora(ms / 1000); if (!M.tocandoBarra) { $('mez-pos').value = ms / M.ms * 1000; relleno($('mez-pos')); } }
$('mez-tocar').onclick = () => { M.suena = !M.suena; if (M.suena) { A.mezTocar(); if (M.s.video) { mv.currentTime = M.pos / 1000; mv.play().catch(() => { }); } } else { A.mezPausa(); mv.pause(); } botonMez(); };
$('mez-pos').oninput = () => { M.tocandoBarra = true; relleno($('mez-pos')); $('mez-a').textContent = hora($('mez-pos').value / 1000 * M.ms / 1000); if (M.s.video && !mv.seeking) mv.currentTime = $('mez-pos').value / 1000 * M.ms / 1000; };
$('mez-pos').onchange = () => { const ms = Math.round($('mez-pos').value / 1000 * M.ms); M.tocandoBarra = false; A.mezIr(ms); if (M.s.video) mv.currentTime = ms / 1000; posMez(ms); };
oir('mezcla', d => {
  if (!M) return;
  d.niveles.forEach((n, i) => { const e = $('canales').children[i]; if (e) e.querySelector('.nom').style.setProperty('--n', d.fin ? 0 : Math.min(1, Math.sqrt(n))); });
  pulso = d.fin ? 0 : Math.min(1, Math.max(...d.niveles) * 1.1);
  if (d.fin) { M.suena = false; mv.pause(); posMez(0); return botonMez(); }
  if (!M.suena) return; posMez(d.ms);
  if (M.s.video && !mv.seeking && Math.abs(mv.currentTime - d.ms / 1000) > .12) mv.currentTime = d.ms / 1000 + .04;
});
oir('oculta', () => { if (M && M.suena) { M.suena = false; mv.pause(); botonMez(); } });

// ---------- guardar ----------
let gu = { que: 'mezcla', fmt: 'mp3' };
$('mez-guardar').onclick = () => { gu = { que: M.s.video ? 'video' : 'mezcla', fmt: gu.fmt }; hojaGuardar(); };
function hojaGuardar() {
  const q = [...(M.s.video ? [['video', 'El video con esta mezcla', 'La imagen queda igual y cambia el sonido.']] : []), ['mezcla', 'Solo el sonido', 'Un archivo de audio con la mezcla como la escuchás.'], ['pistas', 'Cada instrumento por separado', 'Un archivo para cada uno de los que están encendidos.']];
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
  const quita = CANALES.filter((c, i) => nivelDe(i) === 0).map(c => c[1].toLowerCase()), nom = limpio(s.nombre + '.x') + (quita.length === 0 ? ' (mezcla)' : quita.length <= 2 ? ' (sin ' + quita.join(' ni ') + ')' : van.length === 1 ? ` (solo ${CANALES.find(c => c[0] === van[0][0])[1].toLowerCase()})` : ' (mezcla)');
  const orig = arranque.separaciones + '/' + s.id + '/' + s.video, v = s.info.video, dur = { durUs: s.dur * 1e6 };
  if (alEditor) {
    const id = 'e' + Date.now(), n = id + (s.video ? '.mp4' : '.wav'); cartel('Preparando para el editor');
    const r = await consultar([...ent, ...(s.video ? ['-i', orig] : []), '-filter_complex', g, ...(s.video ? ['-map', `${van.length}:v:0`] : []), '-map', '[m]', ...(s.video ? (['h264', 'hevc'].includes(v.codec) ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p']) : []), ...(s.video ? ['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'] : ['-c:a', 'pcm_s16le']), trabajo(n)]);
    if (r.codigo) return verError(r.registro);
    const f = mediosTodos[id] = { id, nombre: nom + (s.video ? '.mp4' : '.wav'), archivo: n, ruta: trabajo(n), bytes: 0, parte: 1 };
    f.datos = leerDatos((await consultar(['-i', f.ruta])).registro); return abrirEditor([f]);
  }
  let tr;
  if (gu.que === 'pistas') tr = van.map(([k]) => { const id = k + Date.now(), out = trabajo(id + '.' + gu.fmt); return { id, nombre: limpio(s.nombre + '.x') + ' - ' + CANALES.find(c => c[0] === k)[1], ext: gu.fmt, clase: 'audio', salida: out, ...dur, intentos: [[['-i', `${arranque.separaciones}/${s.id}/${k}.wav`, ...codecAudio(gu.fmt, 'alta'), out]]] }; });
  else {
    const vid = gu.que === 'video', ext = vid ? 'mp4' : gu.fmt, id = 'm' + Date.now(), out = trabajo(id + '.' + ext);
    const arg = c => [...ent, ...(vid ? ['-i', orig] : []), '-filter_complex', g, ...(vid ? ['-map', `${van.length}:v:0`] : []), '-map', '[m]', ...(vid ? c : []), ...(vid ? ['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'] : codecAudio(gu.fmt, 'alta')), out];
    const rec = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p'], copia = ['-c:v', 'copy', ...(v && v.codec === 'hevc' ? ['-tag:v', 'hvc1'] : [])];
    tr = [{ id, nombre: nom, ext, clase: vid ? 'video' : 'audio', salida: out, ...dur, intentos: vid ? (['h264', 'hevc'].includes(v.codec) ? [[arg(copia)], [arg(rec)]] : [[arg(rec)]]) : [[arg()]] }];
  }
  trabajar({ tipo: 'mezcla', verbo: 'Guardando', sep: s, cola: tr.map(t => ({ id: t.id, nombre: t.nombre, ext: t.ext, clase: t.clase, antes: 0 })) }, tr);
}
alTerminar.mezcla = t => verResultados(t, 'Volver a la mezcla', M ? 'mezcla' : 'inicio');
alEntrar.mezcla = () => { if (M) { botonMez(); aplicarMez(-2); } };
