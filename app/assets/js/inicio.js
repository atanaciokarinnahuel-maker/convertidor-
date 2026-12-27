// Inicio, ajustes, versiones nuevas y arranque de la app.
const IRA = { convertir: () => empezarConvertir('convertir'), musical: () => empezarConvertir('musical'), separar: empezarSeparar, editar: empezarEditar };
document.querySelector('.accesos').onclick = e => { const b = e.target.closest('[data-ir]'); if (b) { toque(); IRA[b.dataset.ir](); } };
alEntrar.inicio = () => { if (M) { A.mezCerrar(); mv.pause(); mv.removeAttribute('src'); mv.load(); M = null; pulso = 0; mezE.cerrar(); } if (E) { const x = E; E = null; Object.values(x.medios).forEach(soltar); V.forEach(v => { v.removeAttribute('src'); v.load(); v.de = null; v.p = null; }); } verUltimos(); };
function verUltimos() {
  const s = separadas(); $('mis-sep').hidden = !s.length;
  $('lista-sep').innerHTML = s.map((x, i) => `<div class="fila"><button class="mini ${x.video ? 'v' : ''}" data-s="${i}" aria-label="Abrir" style="width:52px;height:52px;${x.mini ? `background-image:url(${x.mini})` : ''}">${x.mini ? '' : IC.audio}</button><button class="txt" data-s="${i}"><b>${esc(x.nombre)}</b><span class="nota">${hora(x.dur)}, ocupa ${peso(x.bytes)}</span></button><button class="redondo" data-b="${i}" aria-label="Borrar ${esc(x.nombre)}">${IC.borrar}</button></div>`).join('');
  $('lista-sep').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s) return abrirMezcla(s[b.dataset.s]); const x = s[b.dataset.b];
    abrirHoja(`<h2>¿Borrar las pistas de ${esc(x.nombre)}?</h2><p class="nota" style="margin-top:8px">Lo que ya guardaste en el teléfono no se toca. Para volver a mezclarla vas a tener que separarla de nuevo.</p><div class="par"><button class="chico" data-si>Borrar</button><button class="grande" data-no>Dejar</button></div>`, c => { cerrarHoja(); if ('si' in c.dataset) { A.borrarSeparacion(x.id); verUltimos(); } }); };
  const l = guardado('ultimos', []); $('ultimos').hidden = !l.length;
  $('lista-ultimos').innerHTML = l.map((r, i) => `<div class="fila"><span class="sello ${r.clase === 'audio' ? '' : 'v'}">${esc(r.ext.toUpperCase())}</span><button class="txt" data-abrir="${i}"><b>${esc(r.nombre)}</b><span class="nota">${peso(r.bytes)}</span></button><button class="redondo" data-comp="${i}" aria-label="Compartir ${esc(r.nombre)}">${IC.comp}</button></div>`).join('');
}
$('lista-ultimos').onclick = e => { const b = e.target.closest('button'); if (!b) return; const l = guardado('ultimos', []); if (b.dataset.abrir) verGuardado(l[b.dataset.abrir]); else { const r = l[b.dataset.comp]; A.compartir(JSON.stringify([r.uri]), r.mime); } };
$('limpiar').onclick = () => { guardar('ultimos', []); verUltimos(); cartel('Lista vacía. Los archivos siguen en tu teléfono.'); };

// Archivos compartidos desde otra app: se pregunta qué hacer con ellos
let llegados = [];
esperan.compartido = (f, que) => {
  if (que === 'nuevo') { llegados.push(f); if (llegados.length === 1) setTimeout(preguntarQue, 250); }
  const d = f.destino; if (d) d(f, que);
};
function preguntarQue() {
  if (llegados.every(f => f.error)) { cartel(llegados[0].error); llegados = []; return; }
  const l = llegados.filter(f => !f.error), uno = l.length === 1; if (vista === 'editor' || vista === 'mezcla' || vista === 'fin') ir('inicio');
  if (vista === 'armar') { llegados = []; return l.forEach(f => { f.destino = llegaConvertir; llegaConvertir(f, 'nuevo'); if (f.datos || f.error) llegaConvertir(f, 'listo'); }); }
  const op4 = [['convertir', 'Convertir', 'A otro formato o más liviano.'], ...(uno ? [['separar', 'Quitar la voz o separar', 'Una pista para cantar, o cada instrumento.']] : []), ['editar', uno ? 'Editar' : 'Unir y editar', 'Cortar, girar, texto, música.'], ['musical', 'Video musical', 'Un audio con imagen y ondas.']];
  abrirHoja(`<h2>${uno ? esc(l[0].nombre) : l.length + ' archivos'}</h2><div style="margin-top:8px">${op4.map(([k, t, n]) => `<button class="op" data-q="${k}"><span><b>${t}</b><span class="nota">${n}</span></span>${svg('<path d="M9 5l7 7-7 7"/>')}</button>`).join('')}</div>`, b => {
    const q = b.dataset.q; if (!q) return; cerrarHoja(); llegados = []; let lote = [];
    if (q === 'convertir' || q === 'musical') { archivos.forEach(soltar); archivos = []; modo = q; if (q === 'musical') op.clase = 'video'; }
    const fn = q === 'separar' ? llegaSeparar : q === 'editar' ? (f, x) => llegaEditor(f, x, lote) : llegaConvertir;
    l.forEach(f => { f.destino = fn; fn(f, 'nuevo'); if (f.datos || f.error) fn(f, 'listo'); });
  });
}

// ---------- versiones nuevas ----------
let nueva = null;
const mayor = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function buscarVersion(aMano) {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } }); if (r.status === 404) { if (aMano) cartel('Tenés la última versión'); return; } if (!r.ok) throw 0;
    const d = await r.json(), v = d.tag_name.replace(/^v/, ''), a = (d.assets || []).find(x => x.name.endsWith('.apk')); guardar('miro', Date.now());
    if (!a || !a.digest || !mayor(v, arranque.version || '0')) { if (aMano) cartel('Tenés la última versión'); return; }
    nueva = { v, url: a.browser_download_url, sha: a.digest.replace('sha256:', ''), bytes: a.size, notas: d.body || '' }; verNueva();
  } catch (e) { if (aMano) cartel('No se pudo consultar. Revisá la conexión.'); }
}
function verNueva(t, n) { $('nueva').hidden = !nueva; if (!nueva) return; $('nueva-t').textContent = t || 'Hay una versión nueva, la ' + nueva.v; $('nueva-n').textContent = n || `Tocá para actualizar, ${peso(nueva.bytes)}`; }
$('nueva').onclick = () => { if (nueva.lista) { if (!A.instalar()) cartel('Permitile a Convertidor instalar y volvé a tocar'); return; } if (nueva.baja) return; nueva.baja = true; A.bajar('app', nueva.url, nueva.sha, 'app'); };
oir('bajando', d => { if (d.ficha === 'app' && nueva) verNueva('Bajando la versión ' + nueva.v, `${peso(d.bytes)} de ${peso(d.total)}`); });
oir('bajado', d => { if (d.ficha !== 'app' || !nueva) return; nueva.baja = false; if (d.ok) { nueva.lista = true; verNueva('Lista para instalar', 'Tocá y confirmá. No perdés nada.'); $('nueva').onclick(); } else verNueva('No se pudo bajar', d.error); });
oir('instalacion', d => { verNueva('No se instaló', 'Tocá para probar de nuevo'); if (d.estado !== 3) verError('Instalación: ' + d.estado + ' ' + d.detalle); });

// ---------- ajustes ----------
$('ajustes-ab').onclick = hojaAjustes;
function hojaAjustes() {
  abrirHoja(`<h2>Colores de la app</h2><div class="temas">${Object.entries(PALETAS).map(([k, p]) => { const c = p.colores.map(x => `rgb(${x.map(y => Math.round(y * 225))})`); return `<button data-t="${k}" aria-pressed="${k === tema}" style="background:linear-gradient(200deg,${c.join(',')} 62%,${TEMAS[k].noche})">${p.n}</button>`; }).join('')}</div>
    ${llave('aj-chip', 'Acelerar con el chip de video', 'Convierte varias veces más rápido. Apagalo si algún video sale con problemas.', acelerar()).replace('class="op"', 'class="op" style="margin-top:14px"')}
    <button class="op" data-ver><span><b>Buscar una versión nueva</b><span class="nota">Tenés la ${esc(arranque.version || '')}</span></span>${svg('<path d="M20 11a8 8 0 1 0-2.3 6M20 5v6h-6"/>')}</button>
    <button class="op" data-lic><span><b>Con qué está hecha</b><span class="nota">Programas libres y sus licencias.</span></span>${svg('<path d="M9 5l7 7-7 7"/>')}</button>`, b => {
    if (b.id === 'aj-chip') { guardar('acelerar', !acelerar()); b.setAttribute('aria-checked', acelerar()); toque(); } else if (b.dataset.t) { ponerTema(b.dataset.t); op.paleta = b.dataset.t; hojaAjustes(); $('hoja-c').style.animation = 'none'; } else if ('ver' in b.dataset) { cerrarHoja(); buscarVersion(true); }
    else if ('lic' in b.dataset) abrirHoja(`<h2>Con qué está hecha</h2><p class="nota" style="margin-top:10px">FFmpeg con x264, x265 y Rubber Band (GPL 2 o posterior), LAME, Opus, Vorbis, VP9, dav1d y zimg. El separador es un programa propio. Lo que sabe de voces viene de BS PolarFormer, de Roman Solovyev, publicado con licencia MIT. Lo que sabe de instrumentos viene de HT-Demucs, de Meta (MIT). Letra Red Hat (OFL).</p><p class="nota" style="margin-top:10px">El código completo de esta app está en github.com/${REPO}</p><button class="grande" style="margin-top:16px" data-x>Cerrar</button>`, () => cerrarHoja());
  });
}

// ---------- arranque ----------
ponerTema(guardado('tema', 'boreal'));
if (quieto) cieloFijo(); else enPantalla(true);
mostrar('inicio');
if (A) {
  arranque = JSON.parse(A.inicio() || '{}');
  if (arranque.error) verError(arranque.error);
  const c = arranque.cola, t = guardado('tarea', null); // se volvió a abrir en medio de un trabajo, o cuando ya había terminado
  if (c && t) {
    tarea = t; t.resultados = c.resultados; t.resultados.forEach(r => { const x = t.cola.find(y => y.id === r.id); if (x) x.est = r.ok ? 'ok' : 'mal'; });
    if (c.activa) { empezarProceso(); cual = c.indice; parte = c.avance; if (t.cola[cual]) t.cola[cual].est = 'va'; verProceso(); verCola(); } else terminar();
  } else { guardar('tarea', null); verUltimos(); }
  A.listo();
  if (Date.now() - guardado('miro', 0) > 6 * 36e5) setTimeout(() => buscarVersion(false), 1500);
}
