// Mi estilo: el logo, la fuente, el fondo y el filtro de un video, guardados para ponerlos en otro con un toque.
// Cada estilo es una carpeta como la de un proyecto, con sus propias imágenes: sigue entero aunque se borre el video de donde salió.
const estilos = () => guardadas().filter(p => p.tipo === 'estilo'), letraDe = pr => pr.letra ? estiloDe(pr.letra) : pr.estLetra || null;
const filtrado = pr => pr.fx.k !== 'no' || !!(pr.fx.nit || pr.fx.des || pr.fx.bor) || !!colorLut(pr.color);
const nombreFuente = f => (FUENTES.find(x => x[0] === f) || [, 'Clara'])[1];
function queTiene(pr) { // lo que se puede guardar de este video
  const lo = pr.capas.filter(c => c.archivo).length, L = letraDe(pr), F = pr.fondo; return [...(lo ? [['logos', lo > 1 ? 'Los logos' : 'El logo', 'En el mismo lugar y con sus arreglos.']] : []), ...(L ? [['letra', 'La letra', `${nombreFuente(L.fuente)}, con su tamaño y color.`]] : []),
    ...(F ? [['fondo', F.l.length > 1 ? 'Los fondos' : 'El fondo', F.l.some(x => x.m) ? 'Con el video de atrás.' : F.l.some(x => x.a) ? 'Con la foto de atrás.' : 'El color de atrás.']] : []), ...(filtrado(pr) ? [['fx', 'El filtro', pr.fx.k !== 'no' ? FILTROS[pr.fx.k][0] : 'Brillo, color y nitidez.']] : [])];
}
const webEst = e => `/proyectos/${e.id}/mini.jpg?${e.fecha}`;
function hojaEstilo() {
  const l = estilos(), q = queTiene(E.pr);
  abrirHoja(`<h2>Mi estilo</h2>${l.length ? `<p class="nota" style="margin-top:6px">Tocá uno y se pone en este video.</p><div class="obras">${l.map(e => `<article class="obra"><button data-e="${e.id}"><span class="tapa" style="background-image:url(${webEst(e)})"></span><b>${esc(e.nombre)}</b></button><button class="mas" data-m="${e.id}" aria-label="Opciones de ${esc(e.nombre)}">${PUNTOS}</button></article>`).join('')}</div>`
    : '<p class="nota" style="margin-top:8px">Poné tu logo, la fuente y el fondo como te gustan, y guardalos. Después los ponés en otro himno con un toque.</p>'}
    ${q.length ? `<button class="${l.length ? 'chico ancho' : 'grande'}" data-g style="margin-top:16px">Guardar el de este video</button>` : l.length ? '' : '<p class="aviso" style="margin-top:12px">Este video todavía no tiene logo, letra ni fondo para guardar.</p>'}`, b => {
    const d = b.dataset; toque(); if (d.e) { cerrarHoja(); return ponerEstilo(d.e); } if (d.m) return opcionesEstilo(l.find(e => e.id === d.m)); if ('g' in d) hojaGuardarEstilo();
  });
}
function hojaGuardarEstilo(sobre) { // sobre: el estilo que se reemplaza
  const q = queTiene(E.pr), van = new Set(q.map(x => x[0])), n = estilos().length; if (!q.length) { cerrarHoja(); return cartel('Este video no tiene logo, letra ni fondo para guardar'); }
  abrirHoja(`<h2>${sobre ? 'Cambiar ' + esc(sobre.nombre) : 'Guardar el estilo'}</h2>${sobre ? '<p class="nota" style="margin-top:6px">Queda como está este video.</p>' : `<input class="texto" id="es-n" maxlength="40" value="Mi estilo${n ? ' ' + (n + 1) : ''}" aria-label="Nombre" autocomplete="off" style="margin-top:14px">`}<div style="margin-top:8px">${q.map(([k, t, x]) => llave('es-' + k, t, x, true)).join('')}</div><div class="par"><button class="chico" data-no>Cancelar</button><button class="grande" data-si>Guardar</button></div>`, b => {
    if (b.id.startsWith('es-')) { const k = b.id.slice(3), si = !van.has(k); van[si ? 'add' : 'delete'](k); return b.setAttribute('aria-checked', si); } if ('no' in b.dataset) return cerrarHoja(); if (!('si' in b.dataset)) return; if (!van.size) return cartel('Elegí qué guardar');
    const nombre = sobre ? sobre.nombre : $('es-n').value.trim() || 'Mi estilo'; cerrarHoja(); guardarEstilo(nombre, van, sobre);
  });
}
function guardarEstilo(nombre, van, sobre) {
  E.guardado = ''; guardarProyecto(); /* así los archivos del fondo ya están anotados */ const pr = clon(E.pr), id = 'estilo' + Date.now(), p = {}, L = letraDe(pr); if (van.has('logos')) p.logos = pr.capas.filter(c => c.archivo); if (van.has('letra') && L) p.letra = L; if (van.has('fondo')) p.fondo = pr.fondo; if (van.has('fx')) { p.fx = pr.fx; p.color = pr.color; }
  const ims = [...(p.logos || []).map(c => c.archivo), ...(p.fondo ? p.fondo.l.filter(x => x.a).map(x => x.a) : [])], ms = (p.fondo ? p.fondo.l.filter(x => x.m) : []).map(x => E.medios[x.m]); preparando('Guardando el estilo');
  setTimeout(() => {
    let bien = ims.every(n => A.copiarEntreProyectos(E.id, n, id)); for (const f of ms) bien = bien && !!(f.enProy ? A.copiarEntreProyectos(E.id, f.enProy, id) : f.uri); if (bien) { A.escribirEnProyecto(id, 'mini.jpg', posterEstilo(p).toDataURL('image/jpeg', .86).split(',')[1]); bien = A.guardarProyecto(id, JSON.stringify({ v: 1, tipo: 'estilo', id, nombre, fecha: Date.now(), dur: 0, p, medios: ms.map(f => ({ id: f.id, nombre: f.nombre, ext: f.ext, bytes: f.bytes, datos: f.datos, mini: f.mini, uri: f.uri, enProy: f.enProy })) })); }
    preparando(''); if (!bien) { A.borrarProyecto(id); return cartel('No se pudo guardar: puede faltar lugar'); } if (sobre) A.borrarProyecto(sobre.id); cartel(`Guardado. Está en la herramienta Mi estilo`);
  }, 30);
}
function posterEstilo(p) { // cómo se ve, en chiquito
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = 400, H = c.height = 225, f = p.fondo && p.fondo.l[0], v = V[E.cur]; x.fillStyle = '#10243c'; x.fillRect(0, 0, W, H);
  if (f && !f.m) x.drawImage(fondoFijo(f, W, H, p.fondo), 0, 0); else if (f && !$('esc-nuevo').hidden) cubrir(x, $('esc-nuevo'), 0, 0, W, H); else if (v && v.readyState >= 2 && v.p != null && E.base === 'video') { const g = document.createElement('canvas'); g.width = SW; g.height = SH; pintarParte(g.getContext('2d'), v, SW, SH); x.filter = 'brightness(.55)'; cubrir(x, g, 0, 0, W, H); x.filter = 'none'; }
  for (const q of p.logos || []) dibujarCapa(x, q, W, H, null, 1, 400); if (p.letra) dibujarEstrofa(x, { ...p.letra, estrofas: [] }, { t: 'Cantad alegres\na Dios', a: 0, b: 1 }, W, H, null); return c;
}
function opcionesEstilo(e) {
  const hay = queTiene(E.pr).length; abrirHoja(`<h2>${esc(e.nombre)}</h2><div style="margin-top:8px">${[['poner', 'Ponerlo en este video', '<path d="M5 12.5 10 17.500 19 7"/>'], ...(hay ? [['cambiar', 'Cambiarlo por el de este video', '<path d="M4 12a8 8 0 0 1 14-5.300M20 12a8 8 0 0 1-14 5.300M18 3v4h-4M6 21v-4h4"/>']] : []), ['nombre', 'Cambiar el nombre', '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>'], ['borrar', 'Borrar', HERR.borrar[1]]].map(([k, t, i]) => `<button class="op" data-k="${k}"><span><b>${t}</b></span>${svg(i)}</button>`).join('')}</div>`, b => {
    const k = b.dataset.k; if (k === 'poner') { cerrarHoja(); return ponerEstilo(e.id); } if (k === 'cambiar') return hojaGuardarEstilo(e);
    if (k === 'nombre') { abrirHoja(`<h2>Nombre del estilo</h2><input class="texto" id="en" maxlength="40" value="${esc(e.nombre)}" autocomplete="off" style="margin-top:14px"><div class="par"><button class="chico" data-no>Cancelar</button><button class="grande" data-si>Guardar</button></div>`, c => { const n = $('en').value.trim(); if ('si' in c.dataset && n) { const j = JSON.parse(A.leerProyecto(e.id)); j.nombre = n; A.guardarProyecto(e.id, JSON.stringify(j)); } hojaEstilo(); }); return $('en').focus(); }
    if (k === 'borrar') abrirHoja(`<h2>¿Borrar ${esc(e.nombre)}?</h2><p class="nota" style="margin-top:8px">Los videos donde ya lo pusiste quedan igual.</p><div class="par"><button class="chico" data-si>Borrar</button><button class="grande" data-no>Dejar</button></div>`, c => { if ('si' in c.dataset) A.borrarProyecto(e.id); hojaEstilo(); });
  });
}
async function ponerEstilo(id) {
  let j; try { j = JSON.parse(A.leerProyecto(id)); } catch (e) { return cartel('No se pudo abrir ese estilo'); } const p = j.p, mio = E.id, d = durProyecto(E.pr); preparando('Poniendo tu estilo'); await new Promise(ok => setTimeout(ok, 30));
  const logos = p.logos ? alDia({ capas: clon(p.logos), partes: [], fx: fx0() }).capas : null, traer = async n => { if (E.logos[n]) return true; if (!A.copiarEntreProyectos(id, n, mio)) return false; const im = await imagenDe(webProy(mio, n)); if (!im || !E || E.id !== mio) return false; E.logos[n] = im; E.imagenes.push(n); return true; };
  const van = []; for (const c of logos || []) if (await traer(c.archivo)) { if (c.a >= d - .5) { c.a = 0; c.b = null; } c.est = true; van.push(c); } if (!E || E.id !== mio) return; let falta = false, F = p.fondo ? clon(p.fondo) : null, nuevos = [];
  if (F) { const l = []; for (const x of F.l) { if (x.a ? await traer(x.a) : x.m ? fondoVideo(j.medios.find(m => m.id === x.m), id, nuevos) : true) l.push(x); else falta = true; } F.l = l; if (!l.length) F = null; } if (!E || E.id !== mio) return;
  cambiar(pr => { if (logos) pr.capas = [...pr.capas.filter(c => !c.est), ...van]; if (p.letra) { pr.estLetra = p.letra; if (pr.letra) Object.assign(pr.letra, p.letra); } if (F) pr.fondo = F; if (p.fx) { pr.fx = { ...fx0(), ...p.fx }; pr.color = p.color; } }); if (F) E.varios = F.l.length > 1; fondoVisto = ''; fijos = {}; preparando('');
  cargarFuentes(E.pr).then(() => E && E.id === mio && verCapas()); nuevos.forEach(f => hacerVisible(f).then(() => { if (E && E.id === mio) { fondoVisto = ''; verFondo(true); } })); cargarMascaras(E.pr).then(() => E && E.id === mio && verCapas()); escena(); if (E.panel) cerrarPanel(); cartel(falta ? 'Listo, pero el video de fondo ya no está en el teléfono' : p.letra && !E.pr.letra ? 'Listo. La letra va a salir con tu fuente' : 'Listo, quedó con tu estilo');
}
function fondoVideo(m, de, nuevos) { // el video que va de fondo entra al proyecto como cualquier otro
  if (!m) return false; if (E.medios[m.id]) return true; const f = { ...m, parte: 1, archivo: '', t0: 0, t1: m.datos.dur, fuera: false }; delete f.vista;
  if (m.enProy) { if (!A.copiarEntreProyectos(de, m.enProy, E.id)) return false; f.ruta = rutaProy(E.id, m.enProy); f.web = webProy(E.id, m.enProy); } else { const b = m.uri ? A.reabrir(m.id, m.uri) : ''; if (!b) return false; f.ruta = 'arch:' + m.id; f.web = A.webDe(m.id, m.ext || 'mp4'); f.bytes = +b; }
  mediosTodos[m.id] = E.medios[m.id] = f; nuevos.push(f); return true;
}
