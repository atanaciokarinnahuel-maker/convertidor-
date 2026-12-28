// Actualizar la app desde adentro. Las versiones salen de la publicación más nueva del repositorio, que es público:
// no hace falta cuenta. version.json dice cuál es la última, y el APK se comprueba antes de instalarlo.
const ENLACE = `https://github.com/${REPO}/releases/latest/download/Convertidor.apk`; // siempre la última, para compartir
let nueva = null, buscando = false, fase = '', bajado = 0, trajoVersion = null; // fase: '' | permiso | baja | lista | pone | no | mal
let camino = '', probo = {}, porque = '', esperaPone = 0; // cómo se está instalando, qué caminos ya fallaron y por qué
const mayor = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const esNueva = n => !!n && /^\d+(\.\d+){1,2}$/.test(n.v) && /^[0-9a-f]{64}$/i.test(n.sha) && mayor(n.v, arranque.version || '0');

oir('version', d => { if (trajoVersion) { trajoVersion(d); trajoVersion = null; } });
async function pedirVersion() {
  const d = await new Promise(ok => { trajoVersion = ok; setTimeout(ok, 45000, { ok: false }); A.mirarVersion(); });
  if (d.ok) { const j = JSON.parse(d.datos); return { v: j.version, url: `https://github.com/${REPO}/releases/download/v${j.version}/${j.archivo}`, sha: j.sha256, bytes: j.bytes, notas: j.notas || '' }; }
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) throw Error(r.status); // el otro camino, por si falta ese archivo
  const j = await r.json(), a = (j.assets || []).find(x => x.name.endsWith('.apk')); if (!a || !a.digest) throw Error('sin archivo');
  return { v: j.tag_name.replace(/^v/, ''), url: a.browser_download_url, sha: a.digest.replace('sha256:', ''), bytes: a.size, notas: j.body || '' };
}
async function buscarVersion(aMano) {
  if (buscando || fase === 'baja' || fase === 'pone') return; buscando = true; verNueva();
  try {
    const n = await pedirVersion(); guardar('miro', Date.now());
    if (esNueva(n)) { if (!nueva || nueva.v !== n.v) { fase = ''; probo = {}; } nueva = n; guardar('nueva', n); if (!aMano && vista === 'inicio' && guardado('avisada', '') !== n.v) { guardar('avisada', n.v); cartel(`Hay una versión nueva, la ${n.v}. Está en Ajustes`); } } else { nueva = null; guardar('nueva', null); if (aMano) cartel(`Ya tenés la última versión, la ${arranque.version}`); }
  } catch (e) { if (aMano) cartel('No se pudo consultar. Revisá la conexión a internet.'); }
  buscando = false; verNueva(); if (aMano && nueva) hojaNueva();
}

// ---------- el puntito, la pestaña Ajustes y la hoja ----------
const cuantoBajo = () => nueva && nueva.bytes ? Math.min(100, Math.floor(bajado / nueva.bytes * 100)) : 0;
const textoVersion = () => buscando ? 'Consultando si hay una más nueva' : !nueva ? 'Es la última que se conoce' : fase === 'baja' ? `Bajando la ${nueva.v}, ${cuantoBajo()} %` : fase === 'pone' ? `Instalando la ${nueva.v}` : fase === 'lista' || fase === 'no' ? `La ${nueva.v} está lista para instalar` : fase === 'mal' ? 'No se pudo actualizar. Tocá para probar de nuevo' : `Hay una versión nueva, la ${nueva.v}`;
function verNueva() {
  const p = cuantoBajo(); $('hay-nueva').hidden = !nueva; if ($('act') && fase === 'baja') $('act-e').textContent = textoVersion(); else verAjustes();
  const h = $('act-hoja'); if (!h || !nueva) return;
  h.querySelector('.barra').hidden = fase !== 'baja'; h.querySelector('.barra i').style.width = p + '%'; const y = $('act-ya'); y.disabled = fase === 'baja' || fase === 'pone';
  h.querySelector('[data-no]').textContent = fase === 'baja' || fase === 'pone' ? 'Cerrar' : 'Ahora no'; y.textContent = { baja: `Bajando ${p} %`, permiso: 'Dar permiso', lista: 'Instalar', pone: 'Instalando', no: 'Instalar', mal: 'Probar de nuevo' }[fase] || 'Actualizar';
  $('act-n').textContent = fase === 'permiso' ? 'Android pide un permiso, una sola vez: tocá el botón, activá "Permitir de esta fuente" y volvé acá. Sigue sola.' : fase === 'lista' ? 'Tu teléfono te va a preguntar: tocá "Actualizar" y esperá. Al terminar, tocá "Abrir".' : fase === 'pone' ? (camino === 'directa' ? 'Si te pregunta, tocá "Actualizar" y esperá sin tocar nada más. La app se cierra sola al terminar; después abrila de nuevo.' : 'Tocá "Actualizar" y esperá. Al terminar, tocá "Abrir".') : fase === 'no' ? porque : fase === 'mal' ? nueva.falla || '' : '';
  const o = $('act-otra'); o.hidden = fase !== 'no'; o.textContent = probo.directa ? 'Bajarla con el navegador' : 'Probar de otra forma';
}
const verNotas = t => String(t).split(/\n\s*\n/).filter(x => x.trim()).slice(0, 12).map(x => `<p>${esc(x.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, ' ')}</p>`).join('');
function hojaNueva() {
  abrirHoja(`<div id="act-hoja"><h2>Versión ${esc(nueva.v)}</h2><p class="nota" style="margin-top:6px">Tenés la ${esc(arranque.version || '')}. Son ${peso(nueva.bytes)} y no se borra nada de lo tuyo.</p>
    <div class="novedades">${verNotas(nueva.notas)}</div><div class="barra" style="height:8px" hidden><i></i></div><p class="nota" id="act-n" style="margin-top:10px"></p>
    <div class="par"><button class="chico" data-no>Ahora no</button><button class="grande" id="act-ya"></button></div><button class="chico" id="act-otra" hidden></button></div>`, b => { if (b.id === 'act-ya') seguirActualizando(); else if (b.id === 'act-otra') { if (probo.directa) conNavegador(); else ponerla('directa'); } else cerrarHoja(); });
  verNueva();
}

// ---------- permiso, descarga e instalación ----------
function seguirActualizando() {
  if (!nueva || fase === 'baja' || fase === 'pone') return; let c = null; try { c = JSON.parse(A.estado() || 'null'); } catch (e) { }
  if (c && c.activa) return cartel('Esperá a que termine el trabajo en curso');
  // El permiso va primero: algunos Android cierran la app al darlo, y así no se pierde la descarga
  if (!A.puedeInstalar()) { if (fase === 'permiso') { guardar('actSigue', Date.now()); A.instalar(''); } fase = 'permiso'; return verNueva(); }
  guardar('actSigue', 0); if (fase === 'lista' || fase === 'no') return ponerla('telefono');
  fase = 'baja'; bajado = 0; verNueva(); A.bajar('app', nueva.url, nueva.sha, 'app');
}
oir('bajando', d => { if (d.ficha === 'app' && nueva) { bajado = d.bytes; verNueva(); } });
oir('bajado', d => { if (d.ficha !== 'app' || !nueva) return; if (d.ok) { fase = 'lista'; if (document.hidden) verNueva(); else seguirActualizando(); } else { fase = 'mal'; nueva.falla = d.error; verNueva(); } });
// Cuando la versión nueva queda puesta, Android cierra la app. Si la app sigue acá después de la pregunta, es que no se instaló.
function ponerla(como) { camino = como; fase = 'pone'; clearTimeout(esperaPone); verNueva(); A.instalar(como); esperaPone = setTimeout(() => { if (document.hasFocus()) noEntro(); }, como === 'directa' ? 90000 : 20000); }
const MOTIVO = { 2: 'El teléfono bloqueó la instalación.', 3: 'El teléfono canceló la instalación.', 4: 'El archivo no sirve para este teléfono.', 5: 'La versión que tenés está firmada con otra llave, y así no se puede poner una encima de la otra.', 6: 'No hay lugar. Liberá un poco de espacio y probá de nuevo.', 7: 'Este teléfono no la admite.' };
function noEntro(estado, detalle) {
  if (!nueva || fase !== 'pone') return; clearTimeout(esperaPone); probo[camino] = true; fase = 'no';
  if (camino !== 'directa') porque = estado === -1 ? 'No se pudo abrir el instalador del teléfono. Probá de otra forma.' : 'No se terminó de instalar. Si tocaste "Cancelar", tocá "Instalar" de nuevo. Si no, probá de otra forma.';
  else porque = (MOTIVO[estado] || 'No se pudo instalar.') + (estado === 5 || estado === 6 ? '' : ' Bajala con el navegador y abrí el archivo.' + (/samsung/i.test(arranque.telefono) ? ' Si tampoco deja, mirá en Ajustes, Seguridad y privacidad, que el Bloqueador automático esté apagado.' : '')) + (detalle ? ` (${detalle.slice(0, 120)})` : '');
  if ($('act-hoja')) verNueva(); else hojaNueva();
}
oir('instalacion', d => noEntro(d.estado, d.detalle));
oir('frente', () => { if (fase === 'pone') { clearTimeout(esperaPone); esperaPone = setTimeout(noEntro, camino === 'directa' ? 90000 : 5000); } });
const conNavegador = () => { const a = document.createElement('a'); a.href = ENLACE; a.click(); };
const volvioDelPermiso = () => { if (nueva && Date.now() - guardado('actSigue', 0) < 6e5 && A.puedeInstalar()) { if (!$('act-hoja')) hojaNueva(); seguirActualizando(); } };
const mirarSolo = () => { if (Date.now() - guardado('miro', 0) > 18e5) setTimeout(() => buscarVersion(false), 1200); };
oir('visible', () => { if (!A || !arranque.version) return; volvioDelPermiso(); mirarSolo(); });

function arrancarActualizar() {
  const n = guardado('nueva', null), v = guardado('version', ''); if (esNueva(n)) nueva = n; else guardar('nueva', null);
  guardar('version', arranque.version); if (v && mayor(arranque.version, v)) cartel(`Listo, ya tenés la versión ${arranque.version}`);
  verNueva(); volvioDelPermiso(); mirarSolo();
}
const compartirApp = () => A.compartirTexto(`Convertidor: convierte, edita y le saca la voz a canciones y videos. Para Android 12 en adelante, se baja de acá: ${ENLACE}`);
