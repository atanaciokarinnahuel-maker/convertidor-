// Proyectos: cada edición se guarda sola mientras se trabaja, y se puede volver a abrir otro día.
// En el teléfono es una carpeta por proyecto: proyecto.json, mini.jpg y los archivos que son solo de él.
const proyectos = () => { try { return JSON.parse(A.proyectos() || '[]').sort((a, b) => b.fecha - a.fecha); } catch (e) { return []; } };
const rutaProy = (id, n) => `${arranque.proyectos}/${id}/${n}`, webProy = (id, n) => `/proyectos/${id}/${n}`;
const imagenProy = n => webProy(E.id, n);

// Los archivos de paso se borran al cerrar la app: los que usa el proyecto pasan a su carpeta apenas entran
function adoptar(f) {
  if (!f.archivo || f.enProy) return; const n = f.archivo, r = A.aProyecto(n, E.id); if (!r) return;
  f.enProy = n; f.archivo = ''; f.ruta = r; f.web = webProy(E.id, n); f.vista = null;
}
const mediosUsados = pr => new Set([...pr.partes.map(p => p.m), ...(pr.musica ? [pr.musica.m] : []), ...(pr.fondo ? pr.fondo.l.filter(x => x.m).map(x => x.m) : []), ...(pr.capas || []).filter(c => c.m).map(c => c.m)]);
const imagenesUsadas = pr => new Set([...(pr.logo ? [pr.logo.archivo] : []), ...(pr.capas || []).filter(c => c.archivo).map(c => c.archivo), ...(pr.fondo ? pr.fondo.l.filter(x => x.a).map(x => x.a) : [])]);

function guardarProyecto() {
  if (!E || !A) return; const pr = JSON.stringify(E.pr); if (pr === E.guardado && E.enDisco) return; if (pr === E.guardado) return;
  const medios = [...mediosUsados(E.pr)].map(i => E.medios[i]).filter(Boolean).map(f => {
    if (!f.enProy && !f.uri) { // la primera vez se anota de dónde es, y si no se va a poder abrir otro día se guarda una copia
      let u = null; try { u = JSON.parse(A.uriDe(f.id) || 'null'); } catch (e) { } if (u) { f.uri = u.uri; if (!u.fijo && !f.copiando) { f.copiando = true; A.copiarAProyecto(f.id, E.id, f.id + '.' + (f.ext || 'mp4')); } }
    }
    return { id: f.id, nombre: f.nombre, ext: f.ext, bytes: f.bytes, datos: f.datos, uri: f.uri, enProy: f.enProy, sep: f.sep };
  });
  E.fecha = Date.now(); if (!A.guardarProyecto(E.id, JSON.stringify({ v: 1, id: E.id, nombre: E.nombre, fecha: E.fecha, dur: durProyecto(E.pr), tipo: E.tipo, pr: E.pr, medios, vista: { t: E.t, pps: E.pps } }))) return;
  E.guardado = pr; E.enDisco = true; if (performance.now() - (E.fotoMs || -1e5) > 6000) fotoProyecto();
}
function fotoProyecto() { // la portada: lo que se está viendo
  if (!E || !E.enDisco) return; E.fotoMs = performance.now(); const c = document.createElement('canvas'), x = c.getContext('2d'), [w, h] = E.tipo === 'audio' ? [16, 10] : lienzoDe(E.pr, E.medios); c.width = 360; c.height = Math.round(Math.min(480, 360 * h / w));
  try {
    if (E.tipo === 'audio') { const g = x.createLinearGradient(0, 0, 360, 0); g.addColorStop(0, TEMAS[tema].a1); g.addColorStop(1, TEMAS[tema].a2); x.fillStyle = '#10243c'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = g; const o = E.medios[E.pr.partes[0].m].onda; for (let i = 0; i < 36; i++) { const a = o ? o[Math.floor(i / 36 * o.length)] / 255 : .4; x.fillRect(i * 10 + 2, c.height / 2 - a * 80, 6, Math.max(4, a * 160)); } }
    else {
      x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); const v = V[E.cur];
      if (E.pr.fondo) x.drawImage($('esc-nuevo'), 0, 0, c.width, c.height);
      else if (v.readyState >= 2 && v.p != null) { const p = E.pr.partes[v.p], q = encuadre(p, E.medios[p.m].datos.video, E.pr.modo, c.width, c.height), ac = p.giro % 180, an = ac ? q.sh : q.sw, al = ac ? q.sw : q.sh; x.save(); x.translate(q.izq + q.sw / 2, q.arr + q.sh / 2); if (p.espejo) x.scale(-1, 1); x.rotate(p.giro * Math.PI / 180); x.drawImage(v, -an / 2, -al / 2, an, al); x.restore(); } else return void (E.fotoMs = 0);
      if ($('esc-textos').width > 1) x.drawImage($('esc-textos'), 0, 0, c.width, c.height);
    }
    A.escribirEnProyecto(E.id, 'mini.jpg', c.toDataURL('image/jpeg', .8).split(',')[1]);
  } catch (e) { }
}
oir('copiado', d => { if (!E || E.id !== d.proyecto) return; const f = E.medios[d.archivo]; if (!f) return; if (d.ok) { f.enProy = d.nombre; E.guardado = ''; } });
setInterval(() => { if (E && (vista === 'editor' || vista === 'letra') && !estira) guardarProyecto(); }, 1600);
oir('oculta', guardarProyecto);
// Al cerrar: se guarda, y se van los archivos de cosas que ya no están en la edición
function dejarProyecto() {
  if (!E) return; if (E.suena) parar(); E.atras = []; E.adel = []; guardarProyecto(); fotoProyecto();
  if (!E.enDisco) A.borrarProyecto(E.id); else { const u = mediosUsados(E.pr); for (const f of Object.values(E.medios)) if (f.enProy && !u.has(f.id)) A.borrarDeProyecto(E.id, f.enProy); const im = imagenesUsadas(E.pr); for (const n of E.imagenes || []) if (!im.has(n)) A.borrarDeProyecto(E.id, n); }
}

// ---------- volver a abrir ----------
async function abrirProyecto(id, luego) {
  let j; try { j = JSON.parse(A.leerProyecto(id)); } catch (e) { return cartel('No se pudo abrir ese proyecto'); }
  const fs = j.medios.map(m => {
    const f = mediosTodos[m.id] = { ...m, parte: 1, archivo: '', t0: 0, t1: m.datos.dur, fuera: false }; delete f.vista;
    if (m.enProy) { f.ruta = rutaProy(id, m.enProy); f.web = webProy(id, m.enProy); }
    else { const b = m.uri ? A.reabrir(m.id, m.uri) : ''; if (!b) f.falta = true; else { f.ruta = 'arch:' + m.id; f.web = A.webDe(m.id, m.ext || 'mp4'); f.bytes = +b; } } return f;
  });
  const faltan = fs.filter(f => f.falta);
  if (faltan.length) return abrirHoja(`<h2>No encuentro ${faltan.length === 1 ? esc(faltan[0].nombre) : faltan.length + ' archivos'}</h2><p class="nota" style="margin-top:8px">Se borró o se movió del teléfono. Buscalo y el proyecto sigue como estaba.</p><div class="par"><button class="chico" data-no>Ahora no</button><button class="grande" data-si>Buscarlo</button></div>`, b => {
    cerrarHoja(); if (!('si' in b.dataset)) return fs.forEach(f => { if (!f.falta) soltar(f); });
    const f = faltan[0]; pedir('uno', 'falta', (g, q) => { if (q !== 'listo') return; if (g.error || !g.datos) return cartel(g.error || 'No se pudo leer'); if (g.datos.dur + .5 < f.datos.dur || !!g.datos.video !== !!f.datos.video) return cartel('Ese archivo no es el mismo: no coincide la duración');
      let u = null; try { u = JSON.parse(A.uriDe(g.id) || 'null'); } catch (e) { } if (!u) return cartel('No se pudo leer'); const m = j.medios.find(x => x.id === f.id); m.uri = u.uri; A.guardarProyecto(id, JSON.stringify(j)); soltar(g); fs.forEach(x => { if (!x.falta) soltar(x); }); abrirProyecto(id, luego); });
  });
  const logos = {}; await Promise.all([...imagenesUsadas(j.pr)].map(n => imagenDe(webProy(id, n)).then(im => { if (im) logos[n] = im; })));
  alDia(j.pr); j.pr.capas = j.pr.capas.filter(c => c.m || logos[c.archivo]); if (j.pr.fondo) { j.pr.fondo.l = j.pr.fondo.l.filter(x => !x.a || logos[x.a]); if (!j.pr.fondo.l.length) j.pr.fondo = null; }
  abrirEditor(fs, { ...j, logos }); if (faltaMascara(j.pr).length) cargarMascaras(E.pr).then(() => E && E.id === id && verCapas()); if (luego) luego();
}

// ---------- la pestaña ----------
const cuando = ms => { const h = new Date(), d = new Date(ms), a = new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime(), dias = Math.ceil((a - ms) / 864e5); return ms >= a ? 'Hoy' : dias <= 1 ? 'Ayer' : dias < 7 ? `Hace ${dias} días` : d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', ''); };
const vacio = (dib, t, n, b, d) => `<div class="vacio">${svg(dib, 40)}<h2>${t}</h2><p class="nota">${n}</p>${b ? `<button class="chico" data-${d}>${b}</button>` : ''}</div>`;
let pesProy = 'edi';
function verProyectos() {
  const l = proyectos(), s = separadas(); $('pro-cual').innerHTML = [['edi', 'Ediciones', l.length], ['sep', 'Separadas', s.length]].map(([k, n, c]) => `<button data-v="${k}" aria-pressed="${pesProy === k}">${n}${c ? ` <i>${c}</i>` : ''}</button>`).join('');
  $('pro-lista').innerHTML = pesProy === 'edi'
    ? (l.length ? '<div class="obras">' + l.map(p => `<article class="obra"><button data-p="${p.id}" aria-label="Abrir ${esc(p.nombre)}"><span class="tapa" ${p.mini ? `style="background-image:url(${webProy(p.id, 'mini.jpg')}?${p.fecha})"` : ''}><em>${hora(p.dur)}</em></span><b>${esc(p.nombre)}</b><small>${cuando(p.fecha)}</small></button><button class="mas" data-mas="${p.id}" aria-label="Opciones de ${esc(p.nombre)}">${PUNTOS}</button></article>`).join('') + '</div>'
      : vacio(HERR.dividir[1], 'Todavía no hay ediciones', 'Lo que edites se guarda acá solo, para seguir cuando quieras.', 'Empezar una', 'nueva'))
    : (s.length ? '<section class="panel" style="padding-block:4px">' + s.map((x, i) => `<div class="fila"><button class="mini ${x.video ? 'v' : ''}" data-s="${i}" aria-label="Abrir" style="width:56px;height:56px;${x.mini ? `background-image:url(${x.mini})` : ''}">${x.mini ? '' : IC.audio}</button><button class="txt" data-s="${i}"><b>${esc(x.nombre)}</b><span class="nota">${hora(x.dur)}, ocupa ${peso(x.bytes)}</span></button><button class="redondo" data-b="${i}" aria-label="Opciones de ${esc(x.nombre)}">${PUNTOS}</button></div>`).join('') + '</section><p class="nota" style="margin:12px 4px 0">Se guardan las últimas cinco, porque ocupan bastante.</p>'
      : vacio('<path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/>', 'Ninguna canción separada', 'Cuando le saques la voz a un himno, las pistas quedan acá para mezclarlas de nuevo.', 'Separar una', 'separa'));
}
const PUNTOS = svg('<circle cx="12" cy="5.5" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="12" cy="18.5" r=".9"/>', 20);
$('pro-cual').onclick = e => { const b = e.target.closest('button'); if (b) { pesProy = b.dataset.v; toque(); verProyectos(); } };
$('pro-lista').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, s = separadas(); toque();
  if ('nueva' in d) return empezarEditar(); if ('separa' in d) return empezarSeparar(); if (d.p) return abrirProyecto(d.p); if (d.s) return abrirMezcla(s[d.s]); if (d.mas) return opcionesProyecto(d.mas); if (d.b) return borrarSeparada(s[d.b]);
};
function opcionesProyecto(id) {
  const p = proyectos().find(x => x.id === id); if (!p) return;
  abrirHoja(`<h2>${esc(p.nombre)}</h2><p class="nota" style="margin-top:4px">${cuando(p.fecha)}, ${hora(p.dur)}. Ocupa ${peso(p.bytes)}.</p><div style="margin-top:8px">${[['abrir', 'Abrir', '<path d="M8 5l8 7-8 7"/>'], ['nombre', 'Cambiar el nombre', '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>'], ['copia', 'Hacer una copia', HERR.duplicar[1]], ['borrar', 'Borrar', HERR.borrar[1]]].map(([k, t, i]) => `<button class="op" data-k="${k}"><span><b>${t}</b></span>${svg(i)}</button>`).join('')}</div>`, b => {
    const k = b.dataset.k; if (k === 'abrir') { cerrarHoja(); return abrirProyecto(id); }
    if (k === 'copia') { cerrarHoja(); const n = 'p' + Date.now(); return A.duplicarProyecto(id, n, p.nombre + ' (copia)'); }
    if (k === 'nombre') { abrirHoja(`<h2>Nombre del proyecto</h2><input class="texto" id="pn" maxlength="90" value="${esc(p.nombre)}" autocomplete="off" style="margin-top:14px"><div class="par"><button class="chico" data-no>Cancelar</button><button class="grande" data-si>Guardar</button></div>`, c => { const n = $('pn').value.trim(); cerrarHoja(); if ('si' in c.dataset && n) { const j = JSON.parse(A.leerProyecto(id)); j.nombre = n; A.guardarProyecto(id, JSON.stringify(j)); verProyectos(); } }); return $('pn').focus(); }
    if (k === 'borrar') abrirHoja(`<h2>¿Borrar ${esc(p.nombre)}?</h2><p class="nota" style="margin-top:8px">Se borra la edición. Tus videos originales y lo que ya exportaste no se tocan.</p><div class="par"><button class="chico" data-si>Borrar</button><button class="grande" data-no>Dejar</button></div>`, c => { cerrarHoja(); if ('si' in c.dataset) { A.borrarProyecto(id); verProyectos(); } });
  });
}
function borrarSeparada(x) { abrirHoja(`<h2>¿Borrar las pistas de ${esc(x.nombre)}?</h2><p class="nota" style="margin-top:8px">Lo que ya guardaste en el teléfono no se toca. Para volver a mezclarla vas a tener que separarla de nuevo.</p><div class="par"><button class="chico" data-si>Borrar</button><button class="grande" data-no>Dejar</button></div>`, c => { cerrarHoja(); if ('si' in c.dataset) { A.borrarSeparacion(x.id); verProyectos(); } }); }
oir('proyecto', d => { cartel(d.ok ? 'Copia lista' : 'No se pudo copiar: puede faltar lugar'); if (vista === 'proyectos') verProyectos(); });
alEntrar.proyectos = () => { soltarTodo(); verProyectos(); };

// ---------- guardados: lo que la app exportó, directo de la galería del teléfono ----------
let filtroG = 'todo', listaG = []; const minisG = {};
oir('miniatura', d => { minisG[d.uri] = 'data:image/jpeg;base64,' + d.b64; const e = $('gua-lista').querySelector(`[data-u="${CSS.escape(d.uri)}"]`); if (e) { e.style.backgroundImage = `url(${minisG[d.uri]})`; e.textContent = ''; } });
function verGuardados() {
  try { listaG = JSON.parse(A.guardados() || '[]').sort((a, b) => b.fecha - a.fecha); } catch (e) { listaG = []; }
  const van = listaG.filter(r => filtroG === 'todo' || r.clase === filtroG), hay = k => listaG.some(r => r.clase === k); if (filtroG !== 'todo' && !van.length) { filtroG = 'todo'; return verGuardados(); }
  $('gua-cual').hidden = !(hay('video') && hay('audio')); $('gua-cual').innerHTML = [['todo', 'Todo'], ['video', 'Videos'], ['audio', 'Audios']].map(([k, n]) => `<button data-v="${k}" aria-pressed="${filtroG === k}">${n}</button>`).join('');
  let dia = '', h = ''; for (const r of van.slice(0, 200)) { const d = cuando(r.fecha), i = listaG.indexOf(r), ext = (r.nombre.split('.').pop() || '').toUpperCase(); if (d !== dia) { h += (dia ? '</section>' : '') + `<h3 class="dia">${d}</h3><section class="panel" style="padding-block:4px;margin-top:6px">`; dia = d; }
    h += `<div class="fila"><button class="mini ${r.clase === 'audio' ? '' : 'v'}" data-a="${i}" data-u="${r.uri}" aria-label="Abrir" style="width:56px;height:56px;font:800 13px Titulos;${minisG[r.uri] ? `background-image:url(${minisG[r.uri]})` : ''}">${minisG[r.uri] ? '' : esc(ext)}</button><button class="txt" data-a="${i}"><b>${esc(sinExt(r.nombre))}</b><span class="nota">${[ext, r.dur ? hora(r.dur) : '', peso(r.bytes)].filter(Boolean).join(', ')}</span></button><button class="redondo" data-m="${i}" aria-label="Opciones de ${esc(r.nombre)}">${PUNTOS}</button></div>`; }
  $('gua-lista').innerHTML = van.length ? h + '</section>' : vacio('<path d="M12 3v12m0 0 5-5m-5 5-5-5M4 21h16"/>', 'Todavía no guardaste nada', 'Acá va a aparecer cada archivo que la app convierta o exporte.', '', '');
  for (const r of van.slice(0, 60)) if (r.clase !== 'audio' && !minisG[r.uri]) A.miniatura(r.uri);
}
$('gua-cual').onclick = e => { const b = e.target.closest('button'); if (b) { filtroG = b.dataset.v; toque(); verGuardados(); } };
$('gua-lista').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; toque(); if (b.dataset.a) return verGuardado({ ...listaG[b.dataset.a], ext: listaG[b.dataset.a].nombre.split('.').pop() }); const r = listaG[b.dataset.m];
  abrirHoja(`<h2>${esc(r.nombre)}</h2><div style="margin-top:8px">${[['comp', 'Compartir', '<path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'], ['otra', 'Abrir con otra app', '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'], ['borrar', 'Borrar del teléfono', HERR.borrar[1]]].map(([k, t, i]) => `<button class="op" data-k="${k}"><span><b>${t}</b></span>${svg(i)}</button>`).join('')}</div>`, c => {
    const k = c.dataset.k; if (k === 'comp') { cerrarHoja(); A.compartir(JSON.stringify([r.uri]), r.mime); } else if (k === 'otra') { cerrarHoja(); A.abrir(r.uri, r.mime); }
    else if (k === 'borrar') abrirHoja(`<h2>¿Borrar ${esc(r.nombre)}?</h2><p class="nota" style="margin-top:8px">Se borra del teléfono y no se puede recuperar desde la app.</p><div class="par"><button class="chico" data-si>Borrar</button><button class="grande" data-no>Dejar</button></div>`, d => { cerrarHoja(); if ('si' in d.dataset) { cartel(A.borrarGuardado(r.uri) ? 'Borrado' : 'No se pudo borrar'); verGuardados(); } });
  });
};
alEntrar.guardados = () => { soltarTodo(); verGuardados(); };
