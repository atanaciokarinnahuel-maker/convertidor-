// Actualizar la app desde adentro. Las versiones salen de la publicación más nueva del repositorio, que es público:
// no hace falta cuenta. version.json dice cuál es la última, y el APK se comprueba antes de instalarlo.
const ENLACE = `https://github.com/${REPO}/releases/latest/download/Convertidor.apk`; // siempre la última, para compartir
let nueva = null, buscando = false, fase = '', bajado = 0, trajoVersion = null; // fase: '' | permiso | baja | lista | mal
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
  if (buscando || fase === 'baja') return; buscando = true; verNueva();
  try {
    const n = await pedirVersion(); guardar('miro', Date.now());
    if (esNueva(n)) { if (!nueva || nueva.v !== n.v) fase = ''; nueva = n; guardar('nueva', n); } else { nueva = null; guardar('nueva', null); if (aMano) cartel(`Ya tenés la última versión, la ${arranque.version}`); }
  } catch (e) { if (aMano) cartel('No se pudo consultar. Revisá la conexión a internet.'); }
  buscando = false; verNueva(); if (aMano && nueva) hojaNueva();
}

// ---------- el botón de arriba, el aviso del inicio y la hoja ----------
function verNueva() {
  const b = $('act'), p = nueva && nueva.bytes ? Math.min(100, Math.floor(bajado / nueva.bytes * 100)) : 0;
  b.classList.toggle('hay', !!nueva); b.classList.toggle('busca', buscando); $('act-t').textContent = buscando ? 'Buscando' : fase === 'baja' ? `Bajando ${p} %` : 'Actualizar';
  $('nueva').hidden = !nueva; if (!nueva) return;
  $('nueva-t').textContent = fase === 'baja' ? 'Bajando la versión ' + nueva.v : fase === 'lista' ? 'Lista para instalar' : fase === 'mal' ? 'No se pudo actualizar' : 'Hay una versión nueva, la ' + nueva.v;
  $('nueva-n').textContent = fase === 'baja' ? `${peso(bajado)} de ${peso(nueva.bytes)}` : fase === 'mal' ? 'Tocá para probar de nuevo' : 'Tocá para ver qué trae y actualizar';
  const h = $('act-hoja'); if (!h) return;
  h.querySelector('.barra').hidden = fase !== 'baja'; h.querySelector('.barra i').style.width = p + '%'; const y = $('act-ya'); y.disabled = fase === 'baja';
  h.querySelector('[data-no]').textContent = fase === 'baja' ? 'Cerrar' : 'Ahora no'; y.textContent = { baja: `Bajando ${p} %`, permiso: 'Dar permiso', lista: 'Instalar', mal: 'Probar de nuevo' }[fase] || 'Actualizar';
  $('act-n').textContent = fase === 'permiso' ? 'Android pide un permiso, una sola vez: tocá el botón, activá "Permitir de esta fuente" y volvé acá. Sigue sola.' : fase === 'lista' ? 'Android te va a pedir que confirmes. Cuando termine, abrí la app de nuevo.' : fase === 'mal' ? nueva.falla || '' : '';
}
const verNotas = t => String(t).split(/\n\s*\n/).filter(x => x.trim()).slice(0, 12).map(x => `<p>${esc(x.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, ' ')}</p>`).join('');
function hojaNueva() {
  abrirHoja(`<div id="act-hoja"><h2>Versión ${esc(nueva.v)}</h2><p class="nota" style="margin-top:6px">Tenés la ${esc(arranque.version || '')}. Son ${peso(nueva.bytes)} y no se borra nada de lo tuyo.</p>
    <div class="novedades">${verNotas(nueva.notas)}</div><div class="barra" style="height:8px" hidden><i></i></div><p class="nota" id="act-n" style="margin-top:10px"></p>
    <div class="par"><button class="chico" data-no>Ahora no</button><button class="grande" id="act-ya"></button></div></div>`, b => { if (b.id === 'act-ya') seguirActualizando(); else cerrarHoja(); });
  verNueva();
}
$('act').onclick = () => { toque(); if (nueva) hojaNueva(); else buscarVersion(true); };
$('nueva').onclick = () => { toque(); hojaNueva(); };

// ---------- permiso, descarga e instalación ----------
function seguirActualizando() {
  if (!nueva) return; let c = null; try { c = JSON.parse(A.estado() || 'null'); } catch (e) { }
  if (c && c.activa) return cartel('Esperá a que termine el trabajo en curso');
  // El permiso va primero: algunos Android cierran la app al darlo, y así no se pierde la descarga
  if (!A.puedeInstalar()) { if (fase === 'permiso') { guardar('actSigue', Date.now()); A.instalar(); } fase = 'permiso'; return verNueva(); }
  guardar('actSigue', 0); if (fase === 'lista') { verNueva(); return A.instalar(); }
  fase = 'baja'; bajado = 0; verNueva(); A.bajar('app', nueva.url, nueva.sha, 'app');
}
oir('bajando', d => { if (d.ficha === 'app' && nueva) { bajado = d.bytes; verNueva(); } });
oir('bajado', d => { if (d.ficha !== 'app' || !nueva) return; if (d.ok) { fase = 'lista'; seguirActualizando(); } else { fase = 'mal'; nueva.falla = d.error; verNueva(); } });
oir('instalacion', d => { if (!nueva) return; fase = 'lista'; verNueva(); if (d.estado !== 3) verError('Instalación: ' + d.estado + ' ' + d.detalle); }); // 3: tocaste Cancelar
const volvioDelPermiso = () => { if (nueva && Date.now() - guardado('actSigue', 0) < 6e5 && A.puedeInstalar()) { if (!$('act-hoja')) hojaNueva(); seguirActualizando(); } };
const mirarSolo = () => { if (Date.now() - guardado('miro', 0) > 18e5) setTimeout(() => buscarVersion(false), 1200); };
oir('visible', () => { if (!A || !arranque.version) return; volvioDelPermiso(); mirarSolo(); });

function arrancarActualizar() {
  const n = guardado('nueva', null), v = guardado('version', ''); if (esNueva(n)) nueva = n; else guardar('nueva', null);
  guardar('version', arranque.version); if (v && mayor(arranque.version, v)) cartel(`Listo, ya tenés la versión ${arranque.version}`);
  verNueva(); volvioDelPermiso(); mirarSolo();
}
const compartirApp = () => A.compartirTexto(`Convertidor: convierte, edita y le saca la voz a canciones y videos. Para Android 12 en adelante, se baja de acá: ${ENLACE}`);
