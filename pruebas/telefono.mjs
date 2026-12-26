// Imita al teléfono para probar la pantalla en una computadora: mismos avisos y funciones que Puente.java.
// Uso: node pruebas/telefono.mjs <carpeta con medios> [separar] [modelo.onnx]   y abrir http://localhost:8123/index.html?imita
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), WEB = AQUI + '/../app/assets', M = path.resolve(process.argv[2]), SEP = process.argv[3], MOD = process.argv[4];
const FF = (process.env.FF || 'ffmpeg').split(' '), T = '/tmp/tel/trabajo', D = '/tmp/tel/separaciones', S = process.env.SALIDA || '/tmp/tel/guardado';
fs.rmSync(T, { recursive: true, force: true }); for (const d of [T, D, S]) fs.mkdirSync(d, { recursive: true });
let cli = [], n = 0, cola = null, est = null, actual = null, log = [], bajado = process.env.MODELO !== 'no', mez = null; const cons = {};
const av = (t, d) => cli.forEach(r => r.write('data: ' + JSON.stringify([t, d]) + '\n\n'));
const TIPO = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', mp4: 'video/mp4', mov: 'video/quicktime', mkv: 'video/x-matroska', webm: 'video/webm', m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', jpg: 'image/jpeg', png: 'image/png', ogg: 'audio/ogg', flac: 'audio/flac' };
function correr(bin, args, prog, k) { return new Promise(ok => { const p = spawn(bin[0], [...bin.slice(1), ...args]); let e = ''; if (k) cons[k] = p; else actual = p; p.stderr.on('data', d => e += d);
  p.stdout.on('data', d => { const s = String(d), m = [...s.matchAll(/out_time_us=(\d+)/g)].pop(), a = [...s.matchAll(/avance=([\d.]+)/g)].pop(); if (prog && m) prog(+m[1], 0); if (prog && a) prog(0, +a[1]); }); p.on('close', c => ok([c, e])); }); }
const ff = (args, prog, k) => correr(FF, ['-hide_banner', '-nostdin', '-y', '-nostats', ...(prog ? ['-stats_period', '0.4', '-progress', 'pipe:1'] : []), ...args], prog, k);
async function trabajar(js) {
  cola = { cancel: false }; est = { activa: true, indice: 0, avance: 0, resultados: [] }; let bien = 0; const dir = { audio: 'Music', video: 'Movies', imagen: 'Pictures' };
  for (let i = 0; i < js.length && !cola.cancel; i++) {
    const t = js[i]; est.indice = i; av('empieza', { id: t.id, indice: i }); let r = { id: t.id, ok: false };
    for (const pasos of t.intentos) {
      let ok = true, reg = '', hecho = 0; const tot = pasos.reduce((s, p) => s + (p.peso || 1), 0);
      for (const p of pasos) { const pp = p.peso || 1, pr = (us, a) => av('avance', { id: t.id, parte: (hecho + pp * (a || Math.min(1, us / t.durUs))) / tot }); const [c, e] = p.prog === 'separar' ? await correr([SEP], p.args, pr) : await ff(p.args || p, pr); ok = c === 0; reg = e; hecho += pp; if (!ok) break; }
      if (ok && !cola.cancel && t.clase === 'interno') { r = { id: t.id, ok: true }; bien++; break; }
      if (ok && !cola.cancel && fs.existsSync(t.salida) && fs.statSync(t.salida).size) { const b = fs.statSync(t.salida).size, f = t.nombre + '.' + t.ext; fs.renameSync(t.salida, S + '/' + f); r = { id: t.id, ok: true, bytes: b, uri: 'content://x/' + f, nombre: f, donde: dir[t.clase], mime: t.clase + '/x' }; bien++; break; }
      r.error = reg; if (!cola.cancel) log.push('FALLA ' + JSON.stringify(pasos).slice(0, 3000) + '\n' + reg.split('\n').slice(-10).join('\n'));
    }
    if (cola.cancel && !r.ok) r.cancelado = true; est.resultados.push(r); av('resultado', r);
  }
  est.activa = false; av('fin', { bien, cancelada: cola.cancel }); cola = null;
}
const prop = x => T + '/' + path.basename(x), sep = x => D + '/' + path.basename(x);
const F = {
  inicio: () => JSON.stringify({ trabajo: T, separaciones: D, telefono: 'prueba', version: process.env.VERSION || '2.0', memoria: 12e9, nucleos: 8, cola: est || undefined }), estado: () => JSON.stringify(est), libre: () => '50000000000',
  leerB64: a => fs.existsSync(prop(a)) ? fs.readFileSync(prop(a)).toString('base64') : '', escribirB64: (a, b) => { fs.writeFileSync(prop(a), Buffer.from(b, 'base64')); return prop(a); },
  borrar: a => { try { fs.unlinkSync(prop(a)); } catch { } }, modelo: () => bajado ? MOD : '', convertir: a => { if (cola) return 'false'; fs.writeFileSync('/tmp/tel/ultimo.json', a); trabajar(JSON.parse(a)); return 'true'; }, cancelar: () => { if (cola) { cola.cancel = true; actual.kill('SIGKILL'); } },
  consultar: async (k, a) => { const [c, e] = await ff(JSON.parse(a), null, k); delete cons[k]; if (c && c !== null && !/At least one output/.test(e)) log.push('CONSULTA ' + a.slice(0, 1500) + '\n' + e.slice(-700)); av('consulta', { ficha: k, codigo: c ?? 255, registro: e }); }, dejarConsulta: k => { cons[k]?.kill('SIGKILL'); },
  separaciones: () => JSON.stringify(fs.readdirSync(D).filter(d => fs.existsSync(D + '/' + d + '/datos.json')).map(d => ({ ...JSON.parse(fs.readFileSync(D + '/' + d + '/datos.json')), id: d, bytes: 1e8 }))),
  nuevaSeparacion: a => { fs.mkdirSync(sep(a), { recursive: true }); return sep(a); }, anotarSeparacion: (a, b) => fs.writeFileSync(sep(a) + '/datos.json', b), borrarSeparacion: a => { if (a) fs.rmSync(sep(a), { recursive: true, force: true }); }, moverASeparacion: (a, b, c) => { const d = sep(b) + '/' + c; fs.renameSync(prop(a), d); return d; },
  mezAbrir: a => { const b = fs.statSync(sep(a) + '/voz.wav').size; mez = { ms: Math.round((b - 44) / 176.4), pos: 0, toca: false, g: [1, 1, 1, 1, 1, 1] }; return String(mez.ms); }, mezTocar: () => { if (mez) mez.toca = true; }, mezPausa: () => { if (mez) mez.toca = false; }, mezIr: a => { mez.pos = a; }, mezNivel: (i, g) => { if (mez) mez.g[i] = g; }, mezCerrar: () => { mez = null; },
  bajar: (f, u, s, q) => { let b = 0; const t = setInterval(() => { b += 6e6; if (b >= 57801368) { clearInterval(t); bajado = true; return av('bajado', { ficha: f, ok: true }); } av('bajando', { ficha: f, bytes: b, total: 57801368 }); }, 120); },
  traer: (para, ...l) => { for (const x of l) { const id = 'a' + (++n), e = path.extname(x), b = fs.statSync(M + '/' + x).size; av('trae', { para, id, nombre: x, bytes: b }); setTimeout(() => { fs.copyFileSync(M + '/' + x, T + '/' + id + e); av('trajo', { para, id, nombre: x, archivo: id + e, ruta: T + '/' + id + e, bytes: b }); }, 150); } },
  imagen: (para, r) => { const a = 'img' + (++n) + path.extname(r); fs.copyFileSync(r, T + '/' + a); av('imagen', { para, archivo: a }); }, log: () => log.join('\n---\n')
};
setInterval(() => { if (mez?.toca) { mez.pos += 60; const fin = mez.pos >= mez.ms; if (fin) { mez.toca = false; mez.pos = 0; } av('mezcla', { ms: mez.pos, niveles: mez.g.map((g, i) => +(g * (.25 + .25 * Math.sin(mez.pos / 90 + i * 2))).toFixed(2)), fin }); } }, 60);
const IMITA = `const ll=(f,a,s)=>{const x=new XMLHttpRequest();x.open('POST','/api/'+f,!s);x.send(JSON.stringify(a));return s?x.responseText:undefined};window.Android={};
for(const f of ${JSON.stringify(['inicio', 'leerB64', 'escribirB64', 'libre', 'estado', 'modelo', 'separaciones', 'nuevaSeparacion', 'anotarSeparacion', 'borrarSeparacion', 'moverASeparacion', 'mezAbrir', 'borrar'])})Android[f]=(...a)=>ll(f,a,1);Android.convertir=(...a)=>ll('convertir',a,1)==='true';Android.instalar=()=>true;
for(const f of ['consultar','dejarConsulta','cancelar','compartir','abrir','copiarTexto','mezTocar','mezPausa','mezIr','mezNivel','mezCerrar','bajar','dejarDescarga','foco','toque'])Android[f]=(...a)=>ll(f,a);
Android.elegir=(q,p)=>{window.pidio=[q,p]};Android.listo=()=>{const e=new EventSource('/avisos');e.onopen=()=>window.lista=true;e.onmessage=m=>{const [t,d]=JSON.parse(m.data);nativo(t,d)}};`;
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); let b = ''; q.on('data', d => b += d); q.on('end', async () => {
    if (u.pathname === '/avisos') { r.setHeader('content-type', 'text/event-stream'); r.write(':\n\n'); cli = [r]; return; }
    if (u.pathname.startsWith('/api/')) { const f = F[u.pathname.slice(5)]; const a = b ? JSON.parse(b) : []; if (u.pathname === '/api/consultar') { r.end(''); return f(...a); } const s = f ? await f(...a) : ''; return r.end(s == null ? '' : String(s)); }
    let f = u.pathname.startsWith('/trabajo/') ? T + u.pathname.slice(8) : u.pathname.startsWith('/separaciones/') ? D + u.pathname.slice(13) : WEB + (u.pathname === '/' ? '/index.html' : u.pathname); f = decodeURIComponent(f);
    if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } const t = fs.statSync(f).size; r.setHeader('content-type', TIPO[f.split('.').pop()] || 'application/octet-stream'); r.setHeader('accept-ranges', 'bytes'); r.setHeader('cache-control', 'no-store');
    if (f.endsWith('index.html')) return r.end(fs.readFileSync(f, 'utf8').replace('<script src="js/aurora.js">', '<script>' + IMITA + '</script><script src="js/aurora.js">'));
    const g = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''); if (g) { const a = +g[1], z = g[2] ? +g[2] : t - 1; r.statusCode = 206; r.setHeader('content-range', `bytes ${a}-${z}/${t}`); r.setHeader('content-length', z - a + 1); return fs.createReadStream(f, { start: a, end: z }).pipe(r); }
    r.setHeader('content-length', t); fs.createReadStream(f).pipe(r);
  });
}).listen(8123);
