// Imita al teléfono para probar la pantalla en una computadora: mismos avisos y funciones que Puente.java.
// Uso: node pruebas/telefono.mjs <carpeta con medios> [separar] [carpeta con los .sep]   y abrir http://localhost:8123/index.html?imita
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), WEB = AQUI + '/../app/assets', M = path.resolve(process.argv[2]), SEP = process.argv[3], MOD = process.argv[4];
const FF = (process.env.FF || 'ffmpeg').split(' '), T = '/tmp/tel/trabajo', D = '/tmp/tel/separaciones', S = process.env.SALIDA || '/tmp/tel/guardado';
fs.rmSync(T, { recursive: true, force: true }); for (const d of [T, D, S]) fs.mkdirSync(d, { recursive: true });
let cli = [], n = 0, cola = null, est = null, actual = null, log = [], bajados = new Set(process.env.MODELO === 'no' ? [] : ['voces.sep', 'instrumentos.sep']), mez = null; const cons = {};
const av = (t, d) => cli.forEach(r => r.write('data: ' + JSON.stringify([t, d]) + '\n\n'));
const TIPO = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', mp4: 'video/mp4', mov: 'video/quicktime', mkv: 'video/x-matroska', webm: 'video/webm', m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', jpg: 'image/jpeg', png: 'image/png', ogg: 'audio/ogg', flac: 'audio/flac' };
function correr(bin, args, prog, k) { return new Promise(ok => { const p = spawn(bin[0], [...bin.slice(1), ...args]); let e = ''; if (k) cons[k] = p; else actual = p; p.stderr.on('data', d => e += d);
  p.stdout.on('data', d => { const s = String(d), m = [...s.matchAll(/out_time_us=(\d+)/g)].pop(), a = [...s.matchAll(/avance=([\d.]+)/g)].pop(); if (prog && m) prog(+m[1], 0); if (prog && a) prog(0, +a[1]); }); p.on('close', c => ok([c, e])); }); }
const orig = {}; // archivos "del teléfono" que se usan sin copiar
const sinChip = process.env.CHIP !== 'si'; // CHIP=si imita el chip de video con x264
const traducir = a => a.map(x => String(x).startsWith('arch:') ? orig[x.slice(5)] : sinChip ? x : { h264_mediacodec: a.includes('-pix_fmt') ? 'libx264' : 'h264', hevc_mediacodec: a.includes('-pix_fmt') ? 'libx265' : 'hevc', nv12: 'yuv420p' }[x] || x);
const ff0 = (args, prog, k) => correr(FF, ['-hide_banner', '-nostdin', '-y', '-nostats', ...(prog ? ['-stats_period', '0.4', '-progress', 'pipe:1'] : []), ...args], prog, k);
const ff = (args, prog, k) => ff0(traducir(args), prog, k);
async function trabajar(js) {
  cola = { cancel: false }; est = { activa: true, indice: 0, avance: 0, resultados: [] }; let bien = 0; const dir = { audio: 'Music', video: 'Movies', imagen: 'Pictures' };
  for (let i = 0; i < js.length && !cola.cancel; i++) {
    const t = js[i]; est.indice = i; av('empieza', { id: t.id, indice: i }); let r = { id: t.id, ok: false };
    for (const pasos of t.intentos) {
      let ok = true, reg = '', hecho = 0; const tot = pasos.reduce((s, p) => s + (p.peso || 1), 0);
      for (const p of pasos) { const pp = p.peso || 1, pr = (us, a) => av('avance', { id: t.id, parte: (hecho + pp * (a || Math.min(1, us / t.durUs))) / tot }); const [c, e] = p.prog === 'separar' ? await correr([SEP], p.args, pr) : await ff(p.args || p, pr); ok = c === 0; reg = e; hecho += pp; if (!ok) break; }
      if (ok && !cola.cancel && t.clase === 'interno') { r = { id: t.id, ok: true, registro: reg }; bien++; break; }
      if (ok && !cola.cancel && fs.existsSync(t.salida) && fs.statSync(t.salida).size) { const b = fs.statSync(t.salida).size, f = t.nombre + '.' + t.ext; fs.renameSync(t.salida, S + '/' + f); r = { id: t.id, ok: true, bytes: b, uri: 'content://x/' + f, nombre: f, donde: dir[t.clase], mime: t.clase + '/x' }; bien++; break; }
      r.error = reg; if (!cola.cancel) log.push('FALLA ' + JSON.stringify(pasos).slice(0, 3000) + '\n' + reg.split('\n').slice(-10).join('\n'));
    }
    if (cola.cancel && !r.ok) r.cancelado = true; est.resultados.push(r); av('resultado', r);
  }
  est.activa = false; av('fin', { bien, cancelada: cola.cancel }); cola = null;
}
const prop = x => T + '/' + path.basename(x), sep = x => D + '/' + path.basename(x);
const F = {
  inicio: () => JSON.stringify({ trabajo: T, separaciones: D, telefono: 'prueba', version: process.env.VERSION || '2.1', memoria: 12e9, nucleos: 8, cola: est || undefined }), estado: () => JSON.stringify(est), libre: () => '50000000000',
  leerB64: a => fs.existsSync(prop(a)) ? fs.readFileSync(prop(a)).toString('base64') : '', escribirB64: (a, b) => { fs.writeFileSync(prop(a), Buffer.from(b, 'base64')); return prop(a); },
  borrar: a => { try { fs.unlinkSync(prop(a)); } catch { } }, modelo: n => bajados.has(n) ? MOD + '/' + n : '', convertir: a => { if (cola) return 'false'; fs.writeFileSync('/tmp/tel/ultimo.json', a); trabajar(JSON.parse(a)); return 'true'; }, cancelar: () => { if (cola) { cola.cancel = true; actual.kill('SIGKILL'); } },
  consultar: async (k, a) => { let j = JSON.parse(a); const pr = j.avisa ? us => av('va', { ficha: k, us }) : null; const [c, e] = j.prog === 'separar' ? await correr([SEP], j.args, null, k) : await ff(j.args || j, pr, k); delete cons[k]; if (c && c !== null && !/At least one output/.test(e)) log.push('CONSULTA ' + a.slice(0, 1500) + '\n' + e.slice(-700)); av('consulta', { ficha: k, codigo: c ?? 255, registro: e }); }, dejarConsulta: k => { cons[k]?.kill('SIGKILL'); },
  separaciones: () => JSON.stringify(fs.readdirSync(D).filter(d => fs.existsSync(D + '/' + d + '/datos.json')).map(d => ({ ...JSON.parse(fs.readFileSync(D + '/' + d + '/datos.json')), id: d, bytes: 1e8 }))),
  nuevaSeparacion: a => { fs.mkdirSync(sep(a), { recursive: true }); return sep(a); }, anotarSeparacion: (a, b) => fs.writeFileSync(sep(a) + '/datos.json', b), borrarSeparacion: a => { if (a) fs.rmSync(sep(a), { recursive: true, force: true }); }, moverASeparacion: (a, b, c) => { const d = sep(b) + '/' + c; fs.renameSync(prop(a), d); return d; },
  mezAbrir: (a, q) => { for (const p of q.split(',')) fs.statSync(sep(a) + '/' + p + '.wav'); const b = fs.statSync(sep(a) + '/voz.wav').size; mez = { ms: Math.round((b - 44) / 176.4), pos: 0, toca: false, g: [1, 1, 1, 1, 1, 1] }; return String(mez.ms); }, mezTocar: () => { if (mez) mez.toca = true; }, mezPausa: () => { if (mez) mez.toca = false; }, mezIr: a => { mez.pos = a; }, mezNivel: (i, g) => { if (mez) mez.g[i] = g; }, mezCerrar: () => { mez = null; },
  mirarVersion: () => setTimeout(() => av('version', process.env.NUEVA ? { ok: true, datos: JSON.stringify({ version: process.env.NUEVA, archivo: 'Convertidor-9.apk', sha256: 'a'.repeat(64), bytes: 14e6, notas: fs.readFileSync(AQUI + '/../novedades.md', 'utf8') }) } : { ok: false, error: 'sin red' }), 700),
  bajar: (f, u, s, q) => { let b = 0; const T = q === 'app' ? 14e6 : fs.statSync(MOD + '/' + q).size, t = setInterval(() => { b += q === 'app' ? 1e6 : 9e6; if (b >= T) { clearInterval(t); bajados.add(q); return av('bajado', { ficha: f, ok: true }); } av('bajando', { ficha: f, bytes: b, total: T }); }, 120); },
  bytes: a => fs.existsSync(prop(a)) ? String(fs.statSync(prop(a)).size) : '0', renombrar: (a, b) => { fs.renameSync(prop(a), prop(b)); return true; }, soltarOriginal: a => { delete orig[a]; }, webDe: (id, e) => '/origen/' + id + '.' + e, abrirGuardado: (id, u) => { const f = S + '/' + u.split('/').slice(3).join('/'); if (!fs.existsSync(f)) return false; orig[id] = f; return true; },
  cuadros: async (k, r, t, w, h) => { let b = 0; const l = JSON.parse(t), de = r.startsWith('arch:') ? orig[r.slice(5)] : prop(r); if (!/\.(avi|wmv|mpg)$/.test(de)) for (let i = 0; i < l.length; i++) { const f = `${T}/cu_${k}_${i}.jpg`; await ff(['-ss', l[i], '-i', de, '-frames:v', '1', '-vf', `scale=${w}:${h}:force_original_aspect_ratio=decrease`, f], null, k); if (fs.existsSync(f)) { b++; av('cuadro', { ficha: k, i, b64: fs.readFileSync(f).toString('base64') }); fs.unlinkSync(f); } } av('cuadros', { ficha: k, bien: b }); }, dejarCuadros: () => { },
  onda: (k, r, desde, dur, n) => { const de = r.startsWith('arch:') ? orig[r.slice(5)] : r, p = spawn(FF[0], [...FF.slice(1), '-loglevel', 'error', '-i', de, '-map', '0:a:0', '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1']); let i = 0, pico = 0, s = 0, c = 0, x = 0, a = Buffer.alloc(n), m = 0, resto = Buffer.alloc(0); const alt = () => Math.min(255, Math.round(Math.sqrt((pico * .45 + Math.sqrt(s / Math.max(1, c)) * 1.35) / 32768) * 255)); const manda = (h, fin) => { av('onda', { ficha: k, de: m, fin, bien: true, b64: a.subarray(m, h).toString('base64') }); m = h; };
    p.stdout.on('data', d => { d = Buffer.concat([resto, d]); const L = d.length >> 1; for (let q = 0; q < L; q++) { const v = Math.abs(d.readInt16LE(q * 2)), j = Math.min(n - 1, Math.floor(x++ / (dur * 8000 / n))); if (j !== i) { a[i] = alt(); i = j; pico = s = c = 0; } if (v > pico) pico = v; s += v * v; c++; } resto = d.subarray(L * 2); if (i - m > n / 6) manda(i, false); }); p.on('close', () => { a[i] = alt(); manda(n, true); }); },
  mezVelocidad: v => { if (mez) mez.v = v; },
  traer: (para, ...l) => { for (const x of l) { const id = 'a' + (++n), e = path.extname(x), b = fs.statSync(M + '/' + x).size; av('trae', { para, id, nombre: x, bytes: b }); setTimeout(() => { orig[id] = M + '/' + x; av('trajo', { para, id, nombre: x, archivo: '', ext: e.slice(1), ruta: 'arch:' + id, web: '/origen/' + id + e, bytes: b }); }, 60); } },
  imagen: (para, r) => { const a = 'img' + (++n) + path.extname(r); fs.copyFileSync(r, T + '/' + a); av('imagen', { para, archivo: a }); }, log: () => log.join('\n---\n')
};
setInterval(() => { if (mez?.toca) { mez.pos += 60 * (mez.v || 1); const fin = mez.pos >= mez.ms; if (fin) { mez.toca = false; mez.pos = 0; } av('mezcla', { ms: mez.pos, niveles: mez.g.map((g, i) => +(g * (.25 + .25 * Math.sin(mez.pos / 90 + i * 2))).toFixed(2)), fin }); } }, 60);
const IMITA = `const ll=(f,a,s)=>{const x=new XMLHttpRequest();x.open('POST','/api/'+f,!s);x.send(JSON.stringify(a));return s?x.responseText:undefined};window.Android={};
for(const f of ${JSON.stringify(['inicio', 'leerB64', 'escribirB64', 'libre', 'estado', 'modelo', 'separaciones', 'nuevaSeparacion', 'anotarSeparacion', 'borrarSeparacion', 'moverASeparacion', 'mezAbrir', 'borrar', 'bytes', 'renombrar', 'webDe'])})Android[f]=(...a)=>ll(f,a,1);Android.convertir=(...a)=>ll('convertir',a,1)==='true';Android.instalar=()=>{window.instalo=(window.instalo||0)+1;return window.permiso!==false};Android.puedeInstalar=()=>window.permiso!==false;Android.abrirGuardado=(...a)=>ll('abrirGuardado',a,1)==='true';
for(const f of ['consultar','dejarConsulta','cancelar','compartir','abrir','copiarTexto','mezTocar','mezPausa','mezIr','mezNivel','mezCerrar','bajar','dejarDescarga','foco','toque','cuadros','dejarCuadros','onda','soltarOriginal','mezVelocidad','mirarVersion','compartirTexto'])Android[f]=(...a)=>ll(f,a);
Android.elegir=(q,p)=>{window.pidio=[q,p]};Android.listo=()=>{const e=new EventSource('/avisos');e.onopen=()=>window.lista=true;e.onmessage=m=>{const [t,d]=JSON.parse(m.data);nativo(t,d)}};`;
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); let b = ''; q.on('data', d => b += d); q.on('end', async () => {
    if (u.pathname === '/avisos') { r.setHeader('content-type', 'text/event-stream'); r.write(':\n\n'); cli = [r]; return; }
    if (u.pathname.startsWith('/api/')) { const f = F[u.pathname.slice(5)]; const a = b ? JSON.parse(b) : []; if (/consultar|cuadros|onda$/.test(u.pathname)) { r.end(''); return f(...a); } const s = f ? await f(...a) : ''; return r.end(s == null ? '' : String(s)); }
    let f = u.pathname.startsWith('/origen/') ? encodeURI(orig[u.pathname.slice(8).split('.')[0]] || 'x') : u.pathname.startsWith('/trabajo/') ? T + u.pathname.slice(8) : u.pathname.startsWith('/separaciones/') ? D + u.pathname.slice(13) : WEB + (u.pathname === '/' ? '/index.html' : u.pathname); f = decodeURIComponent(f);
    if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } const t = fs.statSync(f).size; r.setHeader('content-type', TIPO[f.split('.').pop()] || 'application/octet-stream'); r.setHeader('accept-ranges', 'bytes'); r.setHeader('cache-control', 'no-store');
    if (f.endsWith('index.html')) return r.end(fs.readFileSync(f, 'utf8').replace('<script src="js/aurora.js">', '<script>' + IMITA + '</script><script src="js/aurora.js">'));
    const g = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''); if (g) { const a = +g[1], z = g[2] ? +g[2] : t - 1; r.statusCode = 206; r.setHeader('content-range', `bytes ${a}-${z}/${t}`); r.setHeader('content-length', z - a + 1); return fs.createReadStream(f, { start: a, end: z }).pipe(r); }
    r.setHeader('content-length', t); fs.createReadStream(f).pipe(r);
  });
}).listen(8123);
