// Pestañas, inicio, ajustes y arranque de la app.
$('pestanas').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.v !== vista) { toque(); ir(b.dataset.v); } else if (b) $(vista).scrollTo({ top: 0, behavior: 'smooth' }); };
const IRA = { convertir: () => empezarConvertir('convertir'), musical: () => empezarConvertir('musical'), separar: empezarSeparar, editar: empezarEditar, letra: () => { empezarEditar(); alAbrir = hojaLetra; } };
document.querySelector('.accesos').onclick = e => { const b = e.target.closest('[data-ir]'); if (b) { toque(); alAbrir = null; IRA[b.dataset.ir](); } };
$('ir-fotos').onclick = () => { toque(); empezarFotos(); };
$('traer').onclick = () => { toque(); hojaEnlace(); };
// Al llegar a una pestaña no queda nada abierto atrás
function soltarTodo() { if (M) { A.mezCerrar(); mv.pause(); mv.removeAttribute('src'); mv.load(); M = null; pulso = 0; mezE.cerrar(); } if (E) vaciarEditor(); }
alEntrar.inicio = () => { soltarTodo(); verSeguir(); };
function verSeguir() {
  const l = proyectos().slice(0, 8); $('seguir').hidden = !l.length; $('inicio').classList.toggle('solo', !l.length);
  $('seguir-l').innerHTML = l.map(p => `<button class="obra" data-p="${p.id}"><span class="tapa" ${p.mini ? `style="background-image:url(${webProy(p.id, 'mini.jpg')}?${p.fecha})"` : ''}><em>${hora(p.dur)}</em></span><b>${esc(p.nombre)}</b></button>`).join('');
}
$('seguir-l').onclick = e => { const b = e.target.closest('button'); if (b) { toque(); abrirProyecto(b.dataset.p); } };

// Archivos compartidos desde otra app: se pregunta qué hacer con ellos
let llegados = [];
esperan.compartido = (f, que) => {
  if (que === 'nuevo') { llegados.push(f); if (llegados.length === 1) setTimeout(preguntarQue, 250); }
  const d = f.destino; if (d) d(f, que);
};
function preguntarQue() {
  if (llegados.every(f => f.error)) { cartel(llegados[0].error); llegados = []; return; }
  const l = llegados.filter(f => !f.error), uno = l.length === 1; if (['editor', 'letra', 'mezcla', 'fin'].includes(vista)) ir('inicio');
  if (vista === 'armar') { llegados = []; return l.forEach(f => { f.destino = llegaConvertir; llegaConvertir(f, 'nuevo'); if (f.datos || f.error) llegaConvertir(f, 'listo'); }); }
  const op4 = [['convertir', 'Convertir', 'A otro formato o más liviano.'], ...(uno ? [['separar', 'Quitar la voz o separar', 'Una pista para cantar, o cada instrumento.']] : []), ['editar', uno ? 'Editar' : 'Unir y editar', 'Cortar, girar, texto, música.'], ...(uno ? [['letra', 'Himno con letra', 'Reconocer la letra y cambiar el fondo.']] : []), ['musical', 'Audio a video', 'Una canción con una imagen, para subirla o mandarla.']];
  abrirHoja(`<h2>${uno ? esc(l[0].nombre) : l.length + ' archivos'}</h2><div style="margin-top:8px">${op4.map(([k, t, n]) => `<button class="op" data-q="${k}"><span><b>${t}</b><span class="nota">${n}</span></span>${svg('<path d="M9 5l7 7-7 7"/>')}</button>`).join('')}</div>`, b => {
    const q = b.dataset.q; if (!q) return; cerrarHoja(); llegados = []; let lote = []; alAbrir = q === 'letra' ? hojaLetra : null;
    if (q === 'convertir' || q === 'musical') { archivos.forEach(soltar); archivos = []; modo = q; if (q === 'musical') op.clase = 'video'; }
    const fn = q === 'separar' ? llegaSeparar : q === 'editar' || q === 'letra' ? (f, x) => llegaEditor(f, x, lote) : llegaConvertir;
    l.forEach(f => { f.destino = fn; fn(f, 'nuevo'); if (f.datos || f.error) fn(f, 'listo'); });
  });
}

// ---------- ajustes ----------
const bajados = () => { try { return JSON.parse(A.modelos() || '[]'); } catch (e) { return []; } };
const NOMBRE_MODELO = { 'voces.sep': 'Para quitar la voz', 'instrumentos.sep': 'Para separar instrumentos', [OIDO.archivo]: 'Para escuchar la letra' };
function verAjustes() {
  if (vista !== 'ajustes') return; const m = bajados().filter(x => NOMBRE_MODELO[x.nombre]), oc = m.reduce((a, x) => a + x.bytes, 0), hay = !!nueva;
  $('aju').innerHTML = `<section class="panel act ${hay ? 'hay' : ''}"><div><b>Convertidor ${esc(arranque.version || '')}</b><span class="nota" id="act-e">${textoVersion()}</span></div><button class="chico ${hay ? 'si' : ''}" id="act">${buscando ? 'Buscando' : hay ? 'Actualizar' : 'Buscar'}</button></section>
    <section class="panel"><h2>Colores</h2><div class="temas">${Object.entries(PALETAS).map(([k, p]) => { const c = p.colores.map(x => `rgb(${x.map(y => Math.round(y * 225))})`); return `<button data-t="${k}" ${k === 'anio' ? 'class="anio"' : ''} aria-pressed="${k === tema}" style="background:linear-gradient(200deg,${c.join(',')} 62%,${TEMAS[k].noche})">${p.n}${k === 'anio' ? ' 2027' : ''}</button>`; }).join('')}</div></section>
    <section class="panel" style="padding-block:4px">${llave('aj-chip', 'Acelerar con el chip de video', 'Convierte varias veces más rápido. Apagalo si algún video sale con problemas.', acelerar())}
      <button class="op" data-guia><span><b>Ver la guía de nuevo</b><span class="nota">Las burbujas que explican cada cosa.</span></span>${svg('<path d="M9 5l7 7-7 7"/>')}</button>
      <button class="op" data-pasar><span><b>Compartir la app</b><span class="nota">Manda el enlace para bajarla. No hace falta tener cuenta.</span></span>${IC.comp}</button>
      ${m.length ? `<button class="op" data-mod><span><b>Lo que se bajó</b><span class="nota">Ocupa ${peso(oc)}</span></span>${svg('<path d="M9 5l7 7-7 7"/>')}</button>` : ''}
      <button class="op" data-lic><span><b>Con qué está hecha</b><span class="nota">Programas libres y sus licencias.</span></span>${svg('<path d="M9 5l7 7-7 7"/>')}</button></section>`;
}
alEntrar.ajustes = () => { soltarTodo(); verAjustes(); mirarSolo(); };
$('aju').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; toque();
  if (b.id === 'act') { if (nueva) hojaNueva(); else buscarVersion(true); } else if (b.id === 'aj-chip') { guardar('acelerar', !acelerar()); b.setAttribute('aria-checked', acelerar()); } else if (b.dataset.t) { ponerTema(b.dataset.t); guardar('temaAntes', 'mio'); op.paleta = b.dataset.t; verAjustes(); } else if ('guia' in b.dataset) { guardar('guia', {}); ir('inicio'); } else if ('pasar' in b.dataset) compartirApp(); else if ('mod' in b.dataset) hojaBajados();
  else if ('lic' in b.dataset) abrirHoja(`<h2>Con qué está hecha</h2><p class="nota" style="margin-top:10px">FFmpeg con x264, x265 y Rubber Band (GPL 2 o posterior), LAME, Opus, Vorbis, VP9, dav1d y zimg. El separador es un programa propio. Lo que sabe de voces viene de BS PolarFormer, de Roman Solovyev (MIT), y lo que sabe de instrumentos, de HT-Demucs, de Meta (MIT).</p><p class="nota" style="margin-top:10px">Para leer la letra escrita usa PP-OCRv6, de PaddlePaddle, con el motor MNN, de Alibaba (los dos Apache 2.0). Para escuchar la cantada, Whisper, de OpenAI, con whisper.cpp (los dos MIT). Para quitarle el fondo a una imagen, U-2-Net, de Xuebin Qin (Apache 2.0). Los versículos del saludo son frases de la Reina-Valera 1960, © Sociedades Bíblicas en América Latina. Las letras son de Google Fonts, con licencias OFL y Apache.</p><p class="nota" style="margin-top:10px">El código completo de esta app está en github.com/${REPO}</p><button class="grande" style="margin-top:16px" data-x>Cerrar</button>`, () => cerrarHoja());
};
function hojaBajados() {
  const m = bajados().filter(x => NOMBRE_MODELO[x.nombre]); if (!m.length) { cerrarHoja(); return verAjustes(); }
  abrirHoja(`<h2>Lo que se bajó</h2><p class="nota" style="margin-top:6px">Si borrás algo, la app lo vuelve a bajar la próxima vez que haga falta.</p><div style="margin-top:6px">${m.map(x => `<div class="fila"><div class="txt"><b>${NOMBRE_MODELO[x.nombre]}</b><span class="nota">${peso(x.bytes)}</span></div><button class="redondo" data-b="${x.nombre}" aria-label="Borrar">${IC.borrar}</button></div>`).join('')}</div><button class="grande" style="margin-top:14px" data-x>Cerrar</button>`, b => { if (b.dataset.b) { A.borrarModelo(b.dataset.b); hojaBajados(); $('hoja-c').style.animation = 'none'; } else cerrarHoja(); verAjustes(); });
}

// ---------- arranque ----------
ponerTema(temaDelAnio());
if (quieto) cieloFijo(); else enPantalla(true);
mostrar('inicio');
if (A) {
  arranque = JSON.parse(A.inicio() || '{}');
  if (arranque.error) verError(arranque.error);
  const c = arranque.cola, t = guardado('tarea', null); // se volvió a abrir en medio de un trabajo, o cuando ya había terminado
  if (c && t) {
    tarea = t; t.resultados = c.resultados; t.resultados.forEach(r => { const x = t.cola.find(y => y.id === r.id); if (x) x.est = r.ok ? 'ok' : 'mal'; });
    if (c.activa) { empezarProceso(); cual = c.indice; parte = c.avance; if (t.cola[cual]) t.cola[cual].est = 'va'; verProceso(); verCola(); } else terminar();
  } else { guardar('tarea', null); verSeguir(); }
  A.listo();
  arrancarActualizar(); if (vista === 'inicio') nativo('vista', 'inicio');
}
