// Prueba la app instalada en un emulador: comparte archivos, convierte, edita, separa y mezcla de verdad.
import { execFileSync, spawnSync } from 'node:child_process'; import fs from 'node:fs';
const API = +process.argv[2], PK = 'com.bitkar.convertidor', INF = 'construido/informe', MED = 'construido/medios';
fs.mkdirSync(INF, { recursive: true }); const lin = []; const di = (...a) => { const s = a.join(' '); console.log(s); lin.push(s); fs.writeFileSync(INF + '/informe.txt', lin.join('\n')); };
const adb = (...a) => { const r = spawnSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 }); return (r.stdout || '') + (r.stderr || ''); };
const sh = c => adb('shell', c).trim(), dormir = ms => new Promise(r => setTimeout(r, ms));
let mal = 0; const ok = (c, n, x = '') => { di(c ? 'ok   ' : 'FALLA', n, x); if (!c) mal++; return c; };
const foto = n => { const r = spawnSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }); fs.writeFileSync(`${INF}/${n}.png`, r.stdout); };
let ws, id = 0; const esp = new Map();
async function conectar() {
  for (let i = 0; i < 40; i++) {
    const pid = sh('pidof ' + PK).split(' ')[0];
    if (pid) { adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + pid); try { const l = await (await fetch('http://localhost:9222/json')).json(); const p = l.find(x => x.url.includes('convertidor.local')); if (p) {
      ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && esp.has(d.id)) { esp.get(d.id)(d); esp.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') { di('ERROR DE PANTALLA', JSON.stringify(d.params.exceptionDetails).slice(0, 700)); mal++; } else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') di('aviso', d.params.entry.text, d.params.entry.url || ''); };
      ws.onclose = () => { const l = [...esp.values()]; esp.clear(); l.forEach(f => f({ result: { exceptionDetails: { text: 'se cortó la conexión con el emulador' } } })); };
      await cdp('Runtime.enable'); await cdp('Log.enable'); return; } } catch (e) { } }
    await dormir(1000);
  }
  throw new Error('No se pudo conectar con la pantalla');
}
const cdp = (method, params = {}) => new Promise(r => { const n = ++id; esp.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
async function js(e) { const r = await cdp('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails).slice(0, 500)); return r.result.result.value; }
async function hasta(e, n, seg = 60) { const t = Date.now(); while (Date.now() - t < seg * 1000) { try { if (await js(e)) return true; } catch (x) { } await dormir(300); } ok(false, 'esperando ' + n, await js('JSON.stringify([vista,document.querySelector("#det-t").textContent.slice(0,900)])').catch(() => '')); return false; }
const ids = {};
function indexar() { for (const t of ['video', 'audio']) for (const l of sh(`content query --uri content://media/external/${t}/media --projection _id:_display_name`).split('\n')) { const m = /_id=(\d+), _display_name=(.+)/.exec(l); if (m) ids[m[2].trim()] = [`content://media/external/${t}/media/${m[1]}`, t]; } }
function compartir(n) { const [u, t] = ids[n]; return sh(`am start -W -n ${PK}/.Principal -a android.intent.action.SEND -t ${t}/* --eu android.intent.extra.STREAM ${u} --grant-read-uri-permission`); }
const guardados = d => sh(`content query --uri content://media/external/${d}/media --projection _display_name:_size:mime_type:duration:is_pending --where "relative_path like '%Convertidor%'"`);

// Video de 2,4 GB casi todo vacío: se corre el contenido hacia el fondo y se corrigen sus direcciones
function enorme() {
  const b = fs.readFileSync(`${MED}/Video musical.mp4`), H = 2400 * 1048576; let p = 0; const cajas = {}; while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8); cajas[t] = [p, n]; p += n; }
  const [mp, mn] = cajas.mdat, [vp, vn] = cajas.moov, ini = b.subarray(0, cajas.ftyp[1]), cola = Buffer.concat([b.subarray(mp, mp + mn), b.subarray(vp, vp + vn)]), corre = H - mp; let q = mn, n = 0;
  while ((q = cola.indexOf('stco', q)) >= 0) { const c = cola.readUInt32BE(q + 8); for (let i = 0; i < c; i++) cola.writeUInt32BE(cola.readUInt32BE(q + 12 + i * 4) + corre, q + 12 + i * 4); q += 12 + c * 4; n++; }
  const vacio = Buffer.alloc(8); vacio.writeUInt32BE(H - ini.length, 0); vacio.write('free', 4, 'latin1'); fs.writeFileSync('construido/ini.bin', Buffer.concat([ini, vacio])); fs.writeFileSync('construido/cola.bin', cola);
  adb('push', 'construido/ini.bin', '/sdcard/Movies/Enorme.mp4'); adb('push', 'construido/cola.bin', '/data/local/tmp/cola.bin'); di('enorme:', n, 'tablas', sh('dd if=/data/local/tmp/cola.bin of=/sdcard/Movies/Enorme.mp4 bs=1048576 seek=2400 conv=notrunc 2>&1; ls -la /sdcard/Movies/Enorme.mp4').split('\n').pop());
}

// Himno con letra: leerla de la imagen, cambiar el fondo, exportar, cerrar la app y seguir el proyecto; y escuchar la que se canta
async function letraYFondo() {
  await js(`(cerrarHoja(),ir('inicio'),0)`); await dormir(500); foto('20_inicio'); compartir('Himno.mp4'); await hasta(`!$('hoja').hidden`, 'himno compartido'); await js(`$('hoja-c').querySelector('[data-q=letra]').click()`); await hasta(`E&&V[E.cur].readyState>=2&&!$('hoja').hidden`, 'himno en el editor'); await dormir(500); foto('21_de_donde');
  let t0 = Date.now(); await js(`$('hoja-c').querySelector('[data-q=lee]').click()`); await hasta(`vista==='proceso'`, 'empezar a leer', 20); await hasta(`vista==='editor'`, 'leer la letra', 400); di('leer 24 s de video tardó', Math.round((Date.now() - t0) / 1000), 's');
  const l = JSON.parse(await js(`JSON.stringify(E.pr.letra?E.pr.letra.estrofas:[])`)); ok(l.length === 3 && /Castillo fuerte es nuestro Dios/.test(l[0].t) && /todo duerme en derredor/.test(l[1].t) && /solo encuentro paz en ti/.test(l[2].t) && l.every(e => /grande es tu amor/i.test(e.t)), 'leyó las tres estrofas, con el renglón que se repite', JSON.stringify(l)); if (l.length !== 3) return; ok(Math.abs(l[1].a - 9) < .6 && Math.abs(l[2].a - 17) < .6, 'con sus tiempos', l.map(e => e.a).join(' '));
  await js(`($('hoja-c').querySelector('[data-fon]').click(),$('panel-ed').querySelectorAll('[data-fo]')[11].click(),irA(12),0)`); await dormir(1200); foto('22_fondo');
  await js(`(cerrarPanel(),abrirPanel('letra'),$('l-fue').querySelector('[data-v=great-vibes]').click(),0)`); await dormir(1200); foto('23_fuente'); await js(`(cerrarPanel(),irA(7),tocar(),0)`); ok(await hasta('E.t>9.5', 'que avance con el fondo nuevo', 20), 'reproduce con el fondo nuevo', await js('E.t')); await js('(parar(),0)');
  await js(`(ir('letra'),0)`); await dormir(900); foto('24_corregir'); await js(`($('le-lista').querySelector('[data-ir]').click(),0)`); await dormir(1500); foto('25_tiempos'); await js(`(atras(),0)`); await dormir(500);
  await js(`(ex.v='mp4',ex.solo=false,ex.lado='igual',ex.wsp=false,exportar())`); await hasta(`vista==='fin'`, 'exportar el himno', 200); ok(await js('tarea.resultados[0].ok'), 'exportó el himno con fondo y letra nuevos', await js('JSON.stringify(tarea.resultados).slice(0,900)')); await js(`($('resultados').querySelector('[data-ab]').click(),0)`); await hasta(`repF&&$('rep-video').currentTime>.3`, 'ver el himno', 45); di('reproductor', await js(`(()=>{const v=$('rep-video');return JSON.stringify([v.currentTime,v.paused,v.readyState,v.networkState,v.seeking,v.error&&v.error.message,v.src,repE.bloqueado,$('rep-pant').className])})()`)); await js(`(repE.m.pausar(),repE.ir(12),0)`); await dormir(1500); foto('26_exportado'); 
  // El video exportado se vuelve a leer: tiene que traer la letra nueva, escrita sobre el fondo nuevo
  const v = await js(`await (async()=>{const r=tarea.resultados[0];if(!A.abrirGuardado('zz',r.uri))return 'no abre';const q=await consultar({prog:'leer',args:[arranque.ffmpeg,trabajo('zz.json'),'1','1280','720','24','-i','arch:zz']});const j=jsonDe('zz.json');A.soltarOriginal('zz');return j?j.estrofas.map(e=>e.a+' '+e.t).join(' / '):q.registro.slice(-300)})()`); ok(/Noche/.test(v) && /eternidad/.test(v), 'el video exportado trae la letra nueva', v);
  await js(`(cerrarRepro(),ir('editor'),cerrarEditor(),0)`); await dormir(1200); foto('27_proyectos');
  const pid = await js(`proyectos()[0].id`); ok(!!pid, 'quedó en Proyectos', await js(`JSON.stringify(proyectos())`)); await dormir(1500);
  sh('am force-stop ' + PK); await dormir(1500); sh(`am start -W -n ${PK}/.Principal`); await conectar(); await dormir(2500); foto('28_seguir'); await js(`$('seguir-l').querySelector('button').click()`); ok(await hasta(`E&&V[E.cur].readyState>=2&&E.pr.letra.estrofas.length===3&&E.pr.fondo`, 'volver a abrir el proyecto', 30), 'sigue igual después de cerrar la app', await js(`$('hoja-c').textContent.slice(0,200)`)); await js(`(tocar(),0)`); ok(await hasta('E&&E.t>.8&&E.suena', 'que suene el proyecto', 20), 'el proyecto reabierto se reproduce'); foto('29_reabierto'); await js(`(parar(),cerrarEditor(),ir('guardados'),0)`); await dormir(2500); ok(await js('listaG.length>0'), 'Guardados muestra lo exportado', await js('listaG.length')); foto('30_guardados');
  // La que se canta
  compartir('Cancion de prueba.mp3'); await hasta(`!$('hoja').hidden`, 'canción compartida'); await js(`$('hoja-c').querySelector('[data-q=letra]').click()`); await hasta(`E&&!$('hoja').hidden`, 'canción en el editor'); await js(`$('hoja-c').querySelector('[data-q=oye]').click()`); await dormir(800); foto('31_bajar_oido'); await js(`$('oi-ya')&&$('oi-ya').click()`); await hasta(`vista==='proceso'`, 'bajar el reconocedor', 300); t0 = Date.now(); await hasta(`vista!=='proceso'`, 'escuchar la letra', 1500); di('escuchar 20 s tardó', Math.round((Date.now() - t0) / 1000), 's');
  const o = await js(`E&&E.pr.letra?E.pr.letra.estrofas.map(e=>e.t).join(' / '):$('det-t').textContent.slice(0,600)`); ok(/canci[oó]n de prueba/i.test(o) && /instrumentos/i.test(o), 'escribió lo que se canta', o); await dormir(500); foto('32_escuchada'); await js(`(cerrarHoja(),$('detalle').hidden=true,ir('inicio'),0)`);
}
// Lo de la 3.1: quitarle el fondo a un logo, transición, filtro, texto animado, un video encima, exportar y mirar el resultado; y traer un archivo de un enlace
async function edicion() {
  await js(`(cerrarHoja(),ir('inicio'),0)`); compartir('Tres colores.mp4'); await hasta(`!$('hoja').hidden&&Object.values(mediosTodos).some(f=>f.datos)`, 'video compartido'); await js(`$('hoja-c').querySelector('[data-q=editar]').click()`); await hasta('E&&V[E.cur].readyState>=2', 'video en el editor'); await dormir(800);
  await js(`((()=>{const c=document.createElement('canvas'),x=c.getContext('2d');c.width=600;c.height=400;const g=x.createLinearGradient(0,0,0,400);g.addColorStop(0,'#c9ced6');g.addColorStop(1,'#8f98a6');x.fillStyle=g;x.fillRect(0,0,600,400);x.fillStyle='#b01324';x.beginPath();x.arc(300,200,130,0,7);x.fill();x.fillStyle='#fff';x.fillRect(288,110,24,180);x.fillRect(235,150,130,24);A.escribirB64('logo_prueba.png',c.toDataURL('image/png').split(',')[1]);imagenPara.logo=llegaLogo;nativo('imagen',{para:'logo',archivo:'logo_prueba.png'})})(),0)`);
  if (!await hasta('E.pr.capas.length===1', 'poner el logo', 15)) return; const t0 = Date.now(); await js(`($('c-fon').querySelector('[data-v=auto]').click(),0)`); ok(await hasta('E.pr.capas[0].tr', 'quitar el fondo del logo', 40), 'quita el fondo del logo'); const lo = await js(`JSON.stringify([E.pr.capas[0].tr,mascaras[E.pr.capas[0].archivo].ov])`), [tr, ov] = JSON.parse(lo); ok(ov && Math.abs(tr.w - .44) < .05 && Math.abs(tr.x - .28) < .04, 'encontró el emblema redondo', lo + ' en ' + (Date.now() - t0) + ' ms'); await dormir(700); foto('40_logo');
  await js(`($('c-sol').querySelector('[data-v=color]').click(),0)`); await dormir(400); await js(`($('c-lis').querySelector('[data-v=osc]').click(),0)`); await dormir(700); foto('41_logo_oscuro');
  await js(`(cerrarPanel(),irA(3),$('herr').querySelector('[data-h=dividir]').click(),cambiar(pr=>{pr.partes[1].tr={k:'circulo',d:1};pr.fx.k='plata';Object.assign(pr.capas[0],{x:.2,y:.3,tam:24,anim:'crecer'});pr.capas.push(capaNueva({m:pr.partes[0].m},{x:.8,y:.7,tam:26,rec:'circulo',a:1,b:5,anim:'suave',suave:true,desde:0,vol:0}));pr.textos.push({t:'Danos un bello hogar',tam:9,color:'#ffffff',estilo:'sombra',x:.5,y:.88,a:.2,b:5.8,anim:'palabra',suave:true,fuente:'lobster'})}),0)`); await dormir(900);
  await js(`(irA(3),0)`); await hasta(`[...V,...Object.values(capasV)].every(v=>v.readyState>=2&&!v.seeking)&&Object.keys(capasV).length===1`, 'los tres videos listos', 25); await dormir(600); foto('42_transicion'); const px = await js(`(()=>{const c=$('esc-textos'),d=c.getContext('2d').getImageData(Math.round(c.width*.8),Math.round(c.height*.7),1,1).data;return JSON.stringify([...d,cruceEn(E.pr,E.t),V.map(v=>[v.currentTime,v.style.opacity,v.videoWidth])])})()`); ok(JSON.parse(px)[3] > 200, 'el video de encima se ve en el editor', px); await js(`(irA(1.6),tocar(),0)`); let cruzo = false; for (let i = 0; i < 60 && !(cruzo && await js('E.t>3.8')); i++) { cruzo = cruzo || await js('!!E.cruza'); await dormir(150); } ok(cruzo && await js('E.t>3.8'), 'se reproduce atravesando la transición', await js('JSON.stringify([E.t,E.suena,Object.values(capasV).map(v=>[v.currentTime,v.readyState])])')); await js('(parar(),0)'); await dormir(500); foto('43_capas');
  await js(`(E.sel=-1,herramientas(),$('herr').querySelector('[data-h=filtros]').click(),0)`); await dormir(900); foto('44_filtros'); await js(`(cerrarPanel(),abrirPanel('transi:1'),0)`); await dormir(700); foto('45_transiciones'); await js(`(cerrarPanel(),0)`);
  const te = Date.now(); await js(`(ex.v='mp4',ex.solo=false,ex.lado='igual',ex.wsp=false,exportar())`); await hasta(`vista==='fin'`, 'exportar la edición', 240); if (!ok(await js('tarea.resultados[0].ok'), 'exportó con logo, transición, filtro, texto y video encima', await js('JSON.stringify(tarea.resultados).slice(0,1500)'))) return; di('tardó', Date.now() - te, 'ms');
  const v = JSON.parse(await js(`JSON.stringify(await (async()=>{const r=tarea.resultados[0];A.abrirGuardado('zy',r.uri);const o={};for(const t of [2,3,5.9]){const n='cu'+t+'.png';await consultar(['-ss',String(t),'-i','arch:zy','-frames:v','1',trabajo(n)]);const im=await imagenDe(enWeb(n)),c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);const p=(u,v)=>[...x.getImageData(Math.round(u*im.width),Math.round(v*im.height),1,1).data].slice(0,3);o[t]={video:p(.5,.1),logo:p(.16,.36),orilla:p(.03,.05),encima:p(.8,.7)}}o.dur=leerDatos((await consultar(['-i','arch:zy'])).registro).dur;A.soltarOriginal('zy');return o})())`));
  const gris = c => Math.max(...c) - Math.min(...c) < 16; ok(gris(v[2].video) && gris(v[2].orilla), 'el filtro quedó en el video final', JSON.stringify(v)); ok(v[2].logo[0] > v[2].logo[1] + 70, 'el logo conserva su color y no tiene fondo'); ok(!gris(v[2].encima) && gris(v[5.9].encima), 'el video de encima aparece y se va'); ok(Math.abs(v.dur - 6) < .15, 'la transición no cambia la duración', v.dur);
  await js(`(ir('editor'),cerrarEditor(),0)`); await dormir(900); await js(`(abrirProyecto(proyectos()[0].id),0)`); ok(await hasta('E&&V[E.cur].readyState>=2&&E.pr.capas.length===2&&Object.keys(mascaras).length>0', 'reabrir la edición', 30), 'el proyecto reabierto conserva todo'); await dormir(1200); foto('46_reabierto'); await js(`(cerrarEditor(),ir('inicio'),0)`);
  // Un enlace directo
  await js(`(hojaEnlace(),$('en-u').value='https://youtu.be/abc',$('en-ya').click(),0)`); await dormir(400); ok(/YouTube/.test(await js(`$('en-n').textContent`)), 'explica lo de YouTube'); await js(`($('en-u').value='https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY || 'atanaciokarinnahuel-maker/convertidor-'}/main/README.md',$('en-ya').click(),0)`); await hasta(`!trayendo`, 'un enlace que no es de audio ni video', 60); await dormir(1500); di('enlace a un texto:', await js(`$('cartel').textContent+' | '+($('en-n')||{}).textContent`));
  await js(`(cerrarHoja(),llegados=[],hojaEnlace(),$('en-u').value='https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY || 'atanaciokarinnahuel-maker/convertidor-'}/${process.env.GITHUB_SHA || 'main'}/pruebas/muestra.mp3',$('en-ya').click(),0)`); await dormir(500); foto('47_enlace'); ok(await hasta(`!trayendo&&!$('hoja').hidden&&!!$('hoja-c').querySelector('[data-q=separar]')`, 'traer un audio de un enlace', 60), 'trae un audio desde un enlace', await js(`$('hoja-c').textContent.slice(0,120)`)); await js(`(cerrarHoja(),llegados=[],ir('inicio'),0)`);
}
// Botones de Android, por su texto
const textos = () => { sh('rm -f /sdcard/v.xml; uiautomator dump /sdcard/v.xml'); return [...sh('cat /sdcard/v.xml').matchAll(/text="([^"]+)"/g)].map(m => m[1]).join(' | ').slice(0, 400); };
async function apretar(re, seg = 20) {
  const b = new RegExp(`text="(${re})"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`, 'i');
  for (const t = Date.now(); Date.now() - t < seg * 1000; await dormir(500)) { sh('rm -f /sdcard/v.xml; uiautomator dump /sdcard/v.xml'); const m = b.exec(sh('cat /sdcard/v.xml')); if (m) { sh(`input tap ${(+m[2] + +m[4]) / 2} ${(+m[3] + +m[5]) / 2}`); return m[1]; } }
  return '';
}
// Actualizar de verdad: la app se instala encima de sí misma por los dos caminos, y también tocando Cancelar
async function instalarDeVerdad() {
  const APK = 'construido/Convertidor-prueba.apk', sha = (await import('node:crypto')).createHash('sha256').update(fs.readFileSync(APK)).digest('hex'), fecha = () => /lastUpdateTime=(.+)/.exec(sh(`dumpsys package ${PK}`))?.[1];
  const lista = async () => { adb('push', APK, '/data/local/tmp/nueva.apk'); sh('chmod 644 /data/local/tmp/nueva.apk'); sh(`run-as ${PK} mkdir -p no_backup/version`); di(sh(`run-as ${PK} cp /data/local/tmp/nueva.apk no_backup/version/Convertidor.apk`)); sh(`appops set ${PK} REQUEST_INSTALL_PACKAGES allow`); await js(`(cerrarHoja(),ir('ajustes'),nueva={v:'9.9',url:'https://github.com/${process.env.GITHUB_REPOSITORY || 'atanaciokarinnahuel-maker/convertidor-'}/releases/download/v9.9/no-existe.apk',sha:'${sha}',bytes:${fs.statSync(APK).size},notas:'**Prueba.** Una versión de prueba.'},fase='',probo={},hojaNueva(),0)`); };
  const puesta = async f0 => { for (let i = 0; i < 60; i++) { if (fecha() !== f0) return true; await dormir(1000); } return false; };
  await lista(); await js(`($('act-ya').click(),0)`); ok(await hasta(`fase==='pone'`, 'usar la que ya estaba bajada', 20), 'no baja de nuevo lo que ya tiene'); await dormir(2500); foto('15_pregunta'); ok(await apretar('cancel'), 'el instalador del teléfono pregunta', textos()); ok(await hasta(`fase==='no'`, 'notar que se canceló', 20), 'si cancelás, lo dice y deja seguir', await js(`$('act-n').textContent+' / '+$('act-otra').textContent`)); foto('15_cancelada');
  let f0 = fecha(); await js(`($('act-ya').click(),0)`); ok(await apretar('update|install'), 'vuelve a preguntar'); ok(await puesta(f0), 'se instala con el instalador del teléfono', f0 + ' -> ' + fecha()); await dormir(2500); foto('15_instalada'); di('al terminar:', textos());
  if (!await apretar('open', 8)) sh(`am start -W -n ${PK}/.Principal`); await conectar(); await dormir(2500); ok(await js(`arranque.version&&!JSON.parse(A.inicio()).error`), 'la versión nueva abre bien'); ok(!/Convertidor.apk/.test(sh(`run-as ${PK} ls no_backup/version`)), 'borra el archivo cuando ya está puesta'); foto('15_abierta');
  await lista(); await js(`(probo={telefono:true},ponerla('directa'),0)`); ok(await apretar('cancel'), 'por el otro camino también pregunta'); ok(await hasta(`fase==='no'`, 'la cancelación del otro camino', 20), 'la cancelación de Android se ve', await js(`$('act-n').textContent+' / '+$('act-otra').textContent`)); foto('16_directa_cancelada');
  f0 = fecha(); await js(`(ponerla('directa'),0)`); ok(await apretar('update|install'), 'pregunta otra vez'); await dormir(300); foto('16_directa'); ok(await puesta(f0), 'se instala por el otro camino', f0 + ' -> ' + fecha()); await dormir(2000); sh(`am start -W -n ${PK}/.Principal`); await conectar(); await dormir(2000); ok(await js(`!!arranque.version`), 'y abre bien');
}
async function probarBoton() {
  // Botón Actualizar: con la publicación de verdad, haciéndole creer a la app que es vieja
  await js(`(cerrarHoja(),ir('ajustes'),A.compartirTexto('hola'),0)`); await dormir(1500); foto('14_compartir_app'); sh('input keyevent BACK'); await dormir(800);
  await js(`($('act').click(),0)`); await hasta('!buscando', 'consultar la versión', 60); await dormir(300); foto('14_al_dia'); ok(await js('!nueva'), 'no ofrece una versión que no es más nueva', await js(`$('cartel').textContent`));
  await js(`(arranque.version='1.0',$('act').click(),0)`); await hasta('!buscando', 'consultar la versión', 60); await dormir(700); foto('14_version_nueva');
  if (await js('!!nueva')) {
    ok(await js(`!!$('act-hoja')&&!$('hay-nueva').hidden`), 'ofrece la versión nueva', await js('JSON.stringify([nueva.v,nueva.url,nueva.bytes])')); await js(`($('act-ya').click(),0)`); await dormir(400); ok(await js(`fase==='permiso'`), 'primero pide el permiso'); foto('14_permiso');
    sh(`appops set ${PK} REQUEST_INSTALL_PACKAGES allow`); await js(`(enPantalla(true),seguirActualizando(),0)`); ok(await hasta(`fase==='pone'`, 'bajar la versión nueva', 120), 'bajó y comprobó la versión nueva');
    // La publicada tiene la firma de verdad y esta es de prueba: Android la rechaza, y la app tiene que enterarse
    di('instalador:', (await apretar('update|install', 25)) || textos()); await dormir(6000); foto('14_instalar'); di('respuesta:', textos()); if (!await apretar('done|ok|close', 4)) sh('input keyevent BACK'); ok(await hasta(`fase==='no'`, 'enterarse de que no se instaló', 25), 'avisa que no se instaló', await js(`$('act-n').textContent`)); foto('14_no_se_instalo');
  } else di('no se pudo consultar', await js(`$('cartel').textContent`));
  await js(`(arranque=JSON.parse(A.inicio()),nueva=null,fase='',guardar('nueva',null),verNueva(),cerrarHoja(),0)`);
}
// Los APK publicados de verdad, uno encima del otro: tienen que entrar sin desinstalar y abrir
async function encima() {
  const B = `https://github.com/${process.env.GITHUB_REPOSITORY}/releases/`, u = (await (await fetch(B + 'latest/download/version.json')).json()).version, dato = k => new RegExp(k + '=(\\S+( [\\d:]+)?)').exec(sh(`dumpsys package ${PK}`))?.[1];
  adb('uninstall', PK); let primera; di('procesadores', sh('getprop ro.product.cpu.abilist'));
  for (const v of [...new Set(['3.0', '3.1', u])]) {
    const f = `construido/pub-${v}.apk`; fs.writeFileSync(f, Buffer.from(await (await fetch(`${B}download/v${v}/Convertidor-${v}.apk`)).arrayBuffer())); const r = adb('install', '-r', f).trim().split('\n').pop();
    ok(r === 'Success' && dato('versionName') === v, `la ${v} publicada se instala`, r); primera = primera || dato('firstInstallTime'); ok(primera === dato('firstInstallTime'), 'conservando lo que había', primera); sh('logcat -c -b crash'); sh(`am start -W -n ${PK}/.Principal`); await dormir(9000); foto('50_publicada_' + v); ok(!!sh('pidof ' + PK) && !sh('logcat -d -b crash').includes(PK), `la ${v} abre`);
  }
}
try {
  if (process.env.SOLO === 'encima') { await encima(); throw 'fin'; }
  sh('settings put global hide_error_dialogs 1'); sh('settings put global window_animation_scale 0'); sh('svc power stayon true'); sh('wm dismiss-keyguard');
  di(adb('install', '-r', '-g', 'construido/Convertidor-prueba.apk'));
  for (const f of fs.readdirSync(MED)) adb('push', `${MED}/${f}`, '/sdcard/Movies/' + (/\.(mp3|wav)$/.test(f) ? '../Music/' : '') + f);
  enorme(); sh('content call --uri content://media --method scan_volume --arg external_primary'); await dormir(4000); indexar(); di('medios', JSON.stringify(ids));
  sh('logcat -c'); di(sh(`am start -W -n ${PK}/.Principal`)); await conectar(); await dormir(2500); foto('01_inicio');
  const ini = await js('A.inicio()'); di('inicio', ini); di('procesador', sh(`grep -m1 flags /proc/cpuinfo | grep -oE 'avx2|avx512f|fma' | tr '\\n' ' '`)); ok(!JSON.parse(ini).error, 'arranca sin errores');
  di('navegador', await js('navigator.userAgent')); ok(await js('!!pintar'), 'la aurora se dibuja');
  const ver = await js(`(await consultar(['-version'])).registro + '|' + (await consultar(['-filter_complex','color=red:s=64x64:d=0.2[v]','-map','[v]','-c:v','libx264',trabajo('p.mp4')])).codigo`); ok(ver.endsWith('|0'), 'el motor corre', ver.slice(-200));
  // El chip de video: en el emulador lo imita Android, pero el camino es el mismo que en un teléfono
  for (const [c, w, h] of [['h264', 1280, 720], ['h264', 1920, 1080], ['h264', 720, 1280], ['h264', 854, 480], ['hevc', 1280, 720]]) { const t = Date.now(); di('chip', c, w + 'x' + h, JSON.stringify(await js(`await probarChip('${c}',${w},${h})`)), Date.now() - t + ' ms'); }
  ok(await js(`CHIP['h264 1280x720']==='alto'||CHIP['h264 1280x720']==='simple'`), 'codifica con el chip', await js('JSON.stringify(CHIP)'));
  if (!await js(`CHIP['h264 1280x720']`)) di(await js(`(await consultar(['-v','verbose','-f','lavfi','-i','testsrc2=s=1280x720:r=30:d=0.7','-c:v','h264_mediacodec','-pix_fmt','nv12','-b:v','6000k','-g','60',trabajo('pp.mp4')])).registro.slice(-2500)`));
  di('lector', await js(`await probarLector('h264',1280,720)`), await js(`await probarLector('hevc',1280,720)`));

  // La guía: se ve la primera vez; después se da por vista para no tapar las pruebas
  ok(await hasta('!!guiaVa', 'la guía', 10), 'la guía aparece la primera vez'); foto('01_guia'); const pasos = await js('guiaVa?guiaVa.pasos.length:0'); for (let i = 0; i < pasos; i++) { await js(`(document.querySelector('.guia .sigue').click(),0)`); await dormir(350); if (i === 3) foto('01_guia_paso'); } ok(pasos === 6 && await js('!guiaVa'), 'la guía recorre el inicio y se cierra', pasos); await js(`(guardar('guia',{todo:1}),0)`);
  if (process.env.SOLO === 'gpu') { // cuál de los efectos de la vista tumba al emulador
    compartir('Tres colores.mp4'); await hasta(`!$('hoja').hidden&&Object.values(mediosTodos).some(f=>f.datos)`, 'video compartido'); await js(`$('hoja-c').querySelector('[data-q=editar]').click()`); await hasta('E&&V[E.cur].readyState>=2', 'video en el editor'); await js(`(cambiar(pr=>{const p=pr.partes[0];pr.partes=[{...p,b:3},{...p,a:3}]}),0)`);
    for (const [n, c] of [['tres videos', `pr.partes[1].tr=null;pr.fx.k='no';pr.capas=[capaNueva({m:pr.partes[0].m},{x:.8,y:.7,tam:26,rec:'circulo',a:0,b:6,desde:0,vol:0})]`], ['solo disolver', `pr.capas=[];pr.partes[1].tr={k:'disolver',d:1}`], ['solo deslizar', `pr.partes[1].tr={k:'deslizar',d:1}`], ['solo barrer', `pr.partes[1].tr={k:'barrer',d:1}`], ['solo circulo', `pr.partes[1].tr={k:'circulo',d:1}`], ...['cubrir', 'acercar', 'destello', 'negro'].map(k => ['solo ' + k, `pr.partes[1].tr={k:'${k}',d:1}`]), ['solo brillo css', `pr.partes[1].tr=null;pr.color={b:110,c:110,s:110}`], ['solo filtro svg', `pr.color={b:100,c:100,s:100};pr.fx.k='plata'`], ['filtro y disolver', `pr.partes[1].tr={k:'disolver',d:1}`], ['filtro y circulo', `pr.partes[1].tr={k:'circulo',d:1}`], ['todo', `pr.capas=[capaNueva({m:pr.partes[0].m},{x:.8,y:.7,tam:26,rec:'circulo',a:0,b:6,desde:0,vol:0})]`]])
      { di('pruebo', n); await js(`(parar(),cambiar(pr=>{${c}}),0)`); for (let i = 0; i < 4; i++) { await js('(irA(1.4),tocar(),0)'); await dormir(4200); await js('(parar(),0)'); } foto('gpu'); di('   aguantó', n); } throw 'fin'; }
  if (process.env.SOLO === 'edicion') { await edicion(); throw 'fin'; }
  if (process.env.SOLO === 'version') { await probarBoton(); await instalarDeVerdad(); throw 'fin'; }
  if (process.env.SOLO === 'letra') { await letraYFondo(); throw 'fin'; }
  if (process.env.SOLO === 'chip') throw new Error('solo chip');

  // Editor: ver, moverse, cortar, girar, texto y exportar
  di(compartir('Tres colores.mp4')); await hasta(`!$('hoja').hidden && mediosTodos && Object.values(mediosTodos).some(f=>f.datos)`, 'archivo compartido'); foto('02_compartido');
  await js(`$('hoja-c').querySelector('[data-q=editar]').click()`); await hasta('E && V[E.cur].readyState>=2', 'video en el editor');
  const color = t => js(`(irA(${t}), await new Promise(r=>setTimeout(r,500)), await new Promise(r=>{const e=Date.now(),k=()=>(!V[E.cur].busca&&V[E.cur].sig==null&&!V[E.cur].seeking)||Date.now()-e>8000?setTimeout(r,350):setTimeout(k,60);k()}), (()=>{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(V[E.cur],0,0,8,8);return [...x.getImageData(4,4,1,1).data].slice(0,3).join()})())`);
  const es = (c, q) => { const v = c.split(',').map(Number); return v.indexOf(Math.max(...v)) === q; };
  let c = await color(1); ok(es(c, 0), 'cuadro en 1 s es rojo', c); c = await color(5); ok(es(c, 2), 'cuadro en 5 s es azul', c); c = await color(3); ok(es(c, 1), 'cuadro en 3 s es verde', c); await dormir(500); foto('03_editor');
  await js(`(irA(2), $('herr').querySelector('[data-h=dividir]').click())`); await js(`(irA(4), $('herr').querySelector('[data-h=dividir]').click(), E.sel=1, herramientas(), $('herr').querySelector('[data-h=borrar]').click())`);
  ok(await js('E.pr.partes.length===2 && Math.abs(durProyecto(E.pr)-4)<.1'), 'sacó la parte del medio');
  await js('(irA(1.2), tocar())'); ok(await hasta('E.t>2.4', 'que pase el corte', 25), 'se reproduce y pasa de una parte a otra', await js('E.t')); c = await js(`(()=>{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(V[E.cur],0,0,8,8);return [...x.getImageData(4,4,1,1).data].slice(0,3).join()})()`); ok(es(c, 2), 'después del corte sigue el azul', c); await js('parar()');
  await js(`(cambiar(p=>{p.forma='9:16';p.partes[0].giro=90;p.textos.push({t:'Hola Jujuy',tam:12,color:'#ffc94d',estilo:'borde',x:.5,y:.7,a:0,b:4});p.fundidos.ini=true}), irA(1.5))`); await dormir(1200); foto('04_editor_texto');
  await js(`(ex.v='mp4',ex.solo=false,ex.lado='igual',ex.wsp=false,exportar())`); await hasta(`vista==='fin'`, 'exportar', 120); await dormir(900); foto('05_exportado');
  ok(await js('tarea.resultados[0].ok'), 'exportó', await js('JSON.stringify(tarea.resultados).slice(0,900)')); di(guardados('video'));
  await js(`ir('inicio')`);

  // Un archivo de más de 2 GB: tiene que abrir al instante y verse sin preparar ninguna copia
  const g0 = Date.now(); compartir('Enorme.mp4'); await hasta(`!$('hoja').hidden&&Object.values(mediosTodos).some(f=>f.datos)`, 'archivo enorme', 40); di('reconocer 2,4 GB tardó', Date.now() - g0, 'ms (con el arranque de la app)');
  await js(`$('hoja-c').querySelector('[data-q=convertir]').click()`); await hasta('archivos.length===1&&archivos[0].datos', 'enorme leído'); di('enorme', await js('JSON.stringify([archivos[0].ruta,archivos[0].web,archivos[0].bytes,archivos[0].datos.dur,seVe(archivos[0])])'));
  await js(`(abrirCorte(archivos[0]),0)`); await dormir(300); foto('05b_enorme'); await hasta(`$('rec-pant').classList.contains('listo')`, 'ver el enorme', 30); await js(`(recE.ir(8.4),0)`); await hasta(`!$('rec-video').seeking&&$('rec-video').readyState>=2`, 'saltar en el enorme', 40); await js(`$('rec-est').querySelector('.tocar').click()`); ok(await hasta(`$('rec-video').currentTime>8.9`, 'que avance el enorme', 40), 'se ve un video de más de 2 GB sin copiarlo', await js(`JSON.stringify([$('rec-video').currentTime,!!archivos[0].proxy,archivos[0].tira&&archivos[0].tira.length,archivos[0].mini&&archivos[0].mini.length])`)); ok(!await js('archivos[0].proxy||archivos[0].noAnda'), 'sin copia liviana', await js(`archivos[0].web.slice(0,24)`)); await dormir(1500); foto('05c_enorme');
  await js(`(cerrarCorte(),volverDe.armar())`);

  // Comparar antes de convertir, con el chip y con cada calidad
  compartir('Video musical.mp4'); await hasta(`!$('hoja').hidden`, 'para comparar'); await js(`$('hoja-c').querySelector('[data-q=convertir]').click()`); await hasta('archivos.length===1&&archivos[0].datos', 'leído para comparar'); await js(`(op.clase='video',op.fmtV='mp4',op.calV='buena',op.tam='igual',op.wsp=false,verOpciones(),$('previa').click(),0)`);
  if (await hasta(`C&&Object.keys(C.listas).length===4`, 'las cuatro versiones', 90)) {
    ok(await js(`Object.values(C.listas).every(l=>!l.mal&&l.buf.length===1&&l.v&&l.v.videoWidth>0)`), 'hizo las cuatro versiones', await js(`JSON.stringify(Object.entries(C.listas).map(([k,l])=>[k,l.peso,l.v&&l.v.videoWidth,(l.mal||'').slice(-300)]))`));
    await js(`(cmpE.tocar(),0)`); await dormir(1800); let s1 = '', bien = false; // en un servidor lento uno de los videos puede tardar en alcanzar al otro
    for (let i = 0; i < 12 && !bien; i++) { s1 = await js(`JSON.stringify([tC(),...Object.values(C.listas).filter(l=>!l.v.paused).map(l=>l.v.currentTime)])`); const v = JSON.parse(s1); bien = v.length === 3 && v.slice(1).every(x => Math.abs(x - v[0]) < .9 || Math.abs(x - v[0]) > 3); if (!bien) await dormir(700); }
    di('a la par', s1); ok(bien, 'van a la par'); foto('05d_comparar'); await js(`($('cmp-junto').click(),0)`); await dormir(900); foto('05e_juntas');
    await js(`($('cmp-ops').querySelector('[data-k=liviana]').click(),$('cmp-ya').click(),0)`); await hasta(`vista==='fin'`, 'convertir desde la comparación', 120); ok(await js('tarea.resultados[0].ok'), 'convierte con lo elegido', await js('JSON.stringify(tarea.resultados[0]).slice(0,300)'));
    await js(`($('resultados').querySelector('[data-ab]').click(),0)`); ok(await hasta(`repF&&$('rep-video').currentTime>.5`, 'ver el resultado', 20), 'se ve el resultado dentro de la app'); foto('05f_resultado'); await js(`(cerrarRepro(),0)`);
  }
  await js(`(ir('armar'),volverDe.armar())`);

  // Convertir en tanda
  compartir('Video viejo.avi'); await hasta(`!$('hoja').hidden`, 'segundo compartido'); await js(`$('hoja-c').querySelector('[data-q=convertir]').click()`); await hasta('archivos.length===1&&archivos[0].datos', 'avi leído');
  compartir('Charla.wav'); await hasta('archivos.length===2&&archivos.every(f=>f.datos)', 'se suma otro'); await js(`(op.clase='audio',op.fmtA='mp3',op.wsp=false,op.voz=true,verOpciones(),0)`); await dormir(800); foto('06_convertir');
  await js(`(abrirCorte(archivos[0]),0)`); await dormir(250); foto('07_abre_recorte'); await hasta(`$('rec-pant').classList.contains('listo')`, 'vista previa de un avi', 40); await js(`$('rec-est').querySelector('.tocar').click()`); ok(await hasta(`$('rec-video').currentTime>.4`, 'que avance el recorte', 15), 'el recorte reproduce el video', await js(`$('rec-video').currentTime`)); foto('07_recorte'); await js('cerrarCorte()');
  await js(`$('convertir').click()`); await hasta(`vista==='fin'`, 'convertir', 90); ok(await js('tarea.resultados.length===2&&tarea.resultados.every(r=>r.ok)'), 'convirtió la tanda', await js('JSON.stringify(tarea.resultados).slice(0,700)')); di(guardados('audio'));
  for (const [cl, f] of [['video', 'hevc'], ['video', 'webm'], ['video', 'gif'], ['video', 'wmv'], ['audio', 'opus'], ['audio', 'flac'], ['audio', 'm4r'], ['audio', 'aiff']]) {
    await js(`(ir('armar'),op.clase='${cl}',op['${cl === 'audio' ? 'fmtA' : 'fmtV'}']='${f}',op.voz=false,op.ondas=true,op.estilo='disco',verOpciones(),0)`); await js(`$('convertir').click()`); await hasta(`vista==='fin'`, f, 700); // si el chip imitado se cuelga, la app pasa sola a x265 y tarda más
    ok(await js('tarea.resultados.length>0&&tarea.resultados.every(r=>r.ok)'), 'formato ' + f, await js(`JSON.stringify(tarea.resultados.map(r=>[r.nombre,r.donde,r.mime,r.bytes,r.ok?'':(r.error||'').slice(-300)]))`));
  }
  await js(`(ir('armar'),volverDe.armar())`);

  // Separar y mezclar
  compartir('Video musical.mp4'); await hasta(`!$('hoja').hidden`, 'canción compartida'); await js(`$('hoja-c').querySelector('[data-q=separar]').click()`); await hasta('sepF&&sepF.datos', 'canción leída'); await dormir(700); foto('08_separar');
  await js(`($('sep-muestra').click(),0)`); await dormir(2500); foto('09_bajando'); await hasta(`vista==='comparar'`, 'bajar el modelo', 240); if (await hasta(`C&&Object.keys(C.listas).length===4`, 'la muestra', 500)) { await js(`(cmpE.tocar(),0)`); await dormir(1500); ok(await js(`tC()>.5&&Object.values(C.listas).every(l=>!l.mal&&l.buf.length)`), 'muestra de la separación', await js(`guardado('ritmoVoz',0)`) + ' s por tramo'); foto('09_muestra'); } await js(`(volverDe.comparar(),0)`); await dormir(500); foto('09_modos');
  await js(`($('sep-modos').querySelector('[data-modo=voz]').click(),0)`); await hasta(`vista==='proceso'`, 'arrancar a quitar la voz', 30); let t0 = Date.now(); await dormir(6000); foto('10_separando');
  await hasta(`vista==='mezcla'`, 'quitar la voz', 1000); di(sh(`logcat -d | grep -c libseparar`), 'quitar la voz de 20 s tardó', Math.round((Date.now() - t0) / 1000), 's');
  if (await js(`vista==='mezcla'`)) { await hasta('M.ondas&&M.ondas.every(o=>o.onda&&o.ondaVa>=o.onda.length)', 'ondas de la pista y la voz', 40); ok(await js('CANALES.length===3&&M.mudo[2]&&!M.mudo[0]&&M.vol[1]===40'), 'abre con la voz apagada y los restos bajos'); await js(`(mezE.tocar(),0)`); ok(await hasta('M.pos>1200', 'que suene la pista', 20), 'suena la pista', await js('M.pos')); foto('11_pista');
    await js(`(hojaGuardar(),$('hoja-c').querySelector('[data-edi]').click(),0)`); await hasta('E&&E.pr.partes.length===1', 'pasar del separador al editor', 60); ok(await hasta('V[E.cur].readyState>=2', 'video del separador en el editor', 20), 'el editor muestra el video sin voz'); await js('(tocar(),0)'); ok(await hasta('E.t>1.5', 'que avance el video sin voz', 20), 'el editor reproduce lo que viene del separador', await js('E.t')); foto('11_pista_editor'); await js(`(cerrarEditor(),0)`); }
  compartir('Cancion de prueba.mp3'); await hasta(`!$('hoja').hidden`, 'canción compartida'); await js(`$('hoja-c').querySelector('[data-q=separar]').click()`); await hasta('sepF&&sepF.datos', 'canción leída'); await dormir(500);
  await js(`($('sep-modos').querySelector('[data-modo=todo]').click(),0)`); await hasta(`vista==='proceso'`, 'arrancar la separación', 120); t0 = Date.now();
  await hasta(`vista==='mezcla'`, 'separar todo', 1000); di('separar todo en 20 s tardó', Math.round((Date.now() - t0) / 1000), 's', await js(`guardado('ritmoIns',0)`)); ok(await js('CANALES.length===7'), 'siete canales');
  if (await js(`vista==='mezcla'`)) {
    await hasta('M.ondas&&M.ondas.every(o=>o.onda&&o.ondaVa>=o.onda.length)', 'ondas de cada instrumento', 40);
    await js(`(mezE.tocar(),0)`); ok(await hasta('M.pos>1200', 'que suene la mezcla', 20), 'la mezcladora suena', await js('M.pos') + ' ms de ' + await js('M.ms')); foto('11_mezcla');
    await js(`(A.mezIr(12000),0)`); await dormir(1200); const p2 = await js('M.pos'); ok(p2 > 12000 && p2 < 15000, 'salta a otro punto', p2); await js(`(mezE.ponerVel(2),0)`); const v0 = await js('M.pos'); await dormir(1500); const v1 = await js('M.pos'); ok(v1 - v0 > 2000 && v1 - v0 < 4500, 'va al doble de velocidad', v1 - v0 + ' ms en 1,5 s'); await js(`(mezE.ponerVel(1),0)`); await js(`$('rapidos').children[1].click()`); await js(`(gu={que:'mezcla',fmt:'mp3'},guardarMezcla())`); await hasta(`vista==='fin'`, 'guardar sin voz', 90);
    ok(await js('tarea.resultados[0].ok'), 'guardó el tema sin voz', await js('JSON.stringify(tarea.resultados[0]).slice(0,500)')); await js(`ir('inicio')`); await dormir(900); foto('12_inicio_con_historial');
  }
  await letraYFondo(); await edicion();
  // Segundo plano y cierre
  compartir('Video musical.mp4'); await hasta(`!$('hoja').hidden`, 'video compartido'); await js(`$('hoja-c').querySelector('[data-q=convertir]').click()`); await hasta('archivos.length===1&&archivos[0].datos', 'leído'); await js(`(op.clase='video',op.fmtV='hevc',op.calV='alta',op.tam='igual',verOpciones(),$('convertir').click())`); await dormir(3500);
  sh('input keyevent HOME'); await dormir(6000); di('avisos', sh(`dumpsys notification --noredact | grep -E "android.title|android.text" | head -6`)); ok(/isForeground=true/.test(sh(`dumpsys activity services ${PK}`)), 'sigue trabajando en segundo plano'); sh(`am start -n ${PK}/.Principal`); await dormir(1500); foto('13_vuelve'); await hasta(`vista==='fin'`, 'termina después de volver', 400); ok(await js('tarea.resultados[0].ok'), 'terminó en segundo plano');
  await js(`(ponerTema('violeta'),ir('ajustes'))`); await dormir(1500); foto('14_ajustes');

  await probarBoton();

  await instalarDeVerdad();
} catch (e) { if (e !== 'fin') { ok(false, 'prueba cortada', e.stack); foto('99_error'); } }
const cr = sh(`logcat -d -b crash`); if (cr.includes(PK)) { ok(false, 'la app se cerró', cr.slice(0, 4000)); }
fs.writeFileSync(INF + '/registro.txt', sh(`logcat -d | grep -iE "bitkar|chromium|AndroidRuntime|avc: denied|SIGSYS|libffmpeg|libseparar" | tail -400`));
di(mal ? `${mal} fallas en Android ${API}` : `Todo bien en Android ${API}`); process.exit(mal ? 1 : 0);
