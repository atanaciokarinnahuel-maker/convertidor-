// Video con fotos y música: varias fotos que se mueven despacio, una atrás de la otra, con una canción.
// Cada foto se vuelve un pedacito de video, con el pase desde la anterior; al final se pegan sin volver a comprimir. Así, con muchas fotos el teléfono trabaja siempre de a dos.
let F = null, loteF = 0; // {l: [{n: archivo, mini, w, h, o: orden}], forma, mov, pase, seg, musica, todo, titulo, sel}
const FFPS = 30, PASE = { disolver: ['fade', 1], deslizar: ['slideleft', .7], no: ['', 0] }, MEDIDA_F = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] };
const gustosF = () => guardado('fotos', { mov: 'suave', pase: 'disolver', seg: 5 });
function empezarFotos() {
  if (F && F.l.length) return abrirHoja(`<h2>Tenés ${F.l.length === 1 ? 'una foto' : F.l.length + ' fotos'} de antes</h2><p class="nota" style="margin-top:8px">Podés seguir con esas, para cambiarles el orden o la música, o empezar de nuevo.</p><div class="par"><button class="chico" data-n>Empezar de nuevo</button><button class="grande" data-s>Seguir</button></div>`, b => { cerrarHoja(); if ('n' in b.dataset) { soltarFotos(); empezarFotos(); } else { otraVezMusica(); ir('fotos'); } });
  F = { l: [], forma: '', ...gustosF(), musica: null, todo: true, titulo: '', sel: -1 }; sumarFotos();
}
function sumarFotos() { loteF++; imagenPara.fotos = llegaFoto; A.elegir('fotos', 'fotos'); }
function otraVezMusica() { // la canción se fue con el proyecto: se vuelve a abrir de donde estaba
  const a = F.antes; if (F.musica || !a) return; const id = 'mu' + Date.now(), b = A.reabrir(id, a.uri); if (!b) return; F.musica = mediosTodos[id] = { ...a, id, bytes: +b, parte: 1, archivo: '', t0: 0, t1: a.datos.dur, ruta: 'arch:' + id, web: A.webDe(id, a.ext || 'mp3') };
}
function soltarFotos() { if (!F) return; F.l.forEach(f => A.borrar(f.n)); if (F.musica && !F.musica.fuera) soltar(F.musica); F = null; }
function llegaFoto(im, d) {
  if (!F) return A.borrar(d.archivo); const c = document.createElement('canvas'); c.width = c.height = 260; cubrir(c.getContext('2d'), im, 0, 0, 260, 260); F.l.push({ n: d.archivo, mini: c.toDataURL('image/jpeg', .82), w: im.width, h: im.height, o: loteF * 1e4 + (d.cual || 0) }); F.l.sort((a, b) => a.o - b.o);
  if (!F.forma || F.sola) { F.sola = true; F.forma = F.l.filter(f => f.h > f.w).length > F.l.length / 2 ? '9:16' : '16:9'; } /* la forma que mejor les queda, hasta que elija otra */ if (vista !== 'fotos') ir('fotos'); else verFotos();
}
oir('sinImagen', d => { if (d.para === 'fotos') cartel('Una foto no se pudo abrir'); });
// Cuánto dura cada una y cuántas vueltas dan. Para llenar una canción larga con pocas fotos, se repiten
function cuentaF() {
  const n = F.l.length, D = F.musica && F.musica.datos ? F.musica.datos.dur : 0; if (!F.todo || !D) return { seg: F.seg, vueltas: 1, dur: n * F.seg };
  const v = Math.max(1, Math.ceil(D / (n * 10))), q = Math.max(Math.round(D / (n * v) * FFPS), 45); return { seg: q / FFPS, vueltas: v, dur: q / FFPS * n * v };
}
function verFotos() {
  if (!F || vista !== 'fotos') return; const n = F.l.length, m = F.musica, c = cuentaF(), larga = F.todo && m && m.datos;
  $('fo-l').innerHTML = F.l.map((f, i) => `<button data-i="${i}" aria-pressed="${F.sel === i}" aria-label="Foto ${i + 1}" style="background-image:url(${f.mini})"><em>${i + 1}</em></button>`).join('') + `<button class="suma" data-suma aria-label="Sumar fotos">${svg('<path d="M12 5v14M5 12h14"/>', 26)}</button>`;
  $('fo-n').textContent = F.sel >= 0 ? `Tocá el lugar donde querés la foto ${F.sel + 1}.` : n > 1 ? 'Tocá una foto para cambiarla de lugar o sacarla.' : ''; $('fo-sac').hidden = F.sel < 0;
  $('fo-m').innerHTML = `<h2>Música</h2><div class="quita">${svg(HERR.musica[1], 26)}<span class="nota">${m ? m.error ? esc(m.error) : m.datos ? `${esc(m.nombre)}, ${hora(m.datos.dur)}` : 'Cargando' : 'Un himno, una pista o la canción que quieras.'}</span><button class="chico" data-mus>${m ? 'Cambiar' : 'Elegir'}</button></div>${m && m.datos ? llave('fo-todo', 'Que llene toda la canción', F.todo ? `Cada foto ${N(Math.round(c.seg * 10) / 10).replace('.', ',')} segundos${c.vueltas > 1 ? `, y se repiten ${c.vueltas} veces` : ''}.` : 'Las fotos se reparten hasta el final.', F.todo) : ''}`;
  $('fo-o').innerHTML = `<h2>Cómo se ve</h2>${grupo('fo-f', [['16:9', 'Horizontal'], ['9:16', 'Vertical'], ['1:1', 'Cuadrado']], F.forma)}<p class="rot">Las fotos</p>${grupo('fo-v', [['suave', 'Se mueven suave'], ['quieta', 'Quietas']], F.mov)}<p class="rot">De una a otra</p>${grupo('fo-p', [['disolver', 'Disolver'], ['deslizar', 'Deslizar'], ['no', 'Directo']], F.pase)}${larga ? '' : barra('fo-s', 'Cada foto', 2, 12, .5, F.seg, v => String(v).replace('.', ',') + ' s')}
    <label class="campo"><span>Título al principio</span><input class="texto" id="fo-t" maxlength="60" placeholder="Si querés" autocomplete="off" value="${esc(F.titulo)}"></label>`;
  if ($('fo-s')) $('fo-s').oninput = () => { relleno($('fo-s')); F.seg = +$('fo-s').value; $('fo-s-n').textContent = String(F.seg).replace('.', ',') + ' s'; pieF(); }; $('fo-t').oninput = () => { F.titulo = $('fo-t').value; }; pieF();
}
function pieF() { const m = F.musica, va = !F.l.length || !!(m && !m.datos && !m.error); $('fo-ya').disabled = va; $('fo-ya').textContent = F.l.length ? `Armar el video, ${hora(cuentaF().dur)}` : 'Faltan las fotos'; }
$('fotos').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !F || 'atras' in b.dataset) return; toque(); const d = b.dataset, g = b.parentElement.id;
  if ('suma' in d) return sumarFotos(); if (d.i) { const i = +d.i; if (F.sel < 0 || F.sel === i) F.sel = F.sel === i ? -1 : i; else { const [x] = F.l.splice(F.sel, 1); F.l.splice(i, 0, x); F.l.forEach((f, k) => f.o = k); loteF = Math.max(loteF, 1); F.sel = -1; } }
  else if (b.id === 'fo-sac') { const [x] = F.l.splice(F.sel, 1); A.borrar(x.n); F.sel = -1; } else if ('mus' in d) return pedir('audio', 'fotosm', (f, q) => { if (!F) return soltar(f); if (q === 'nuevo') { if (F.musica && !F.musica.fuera) soltar(F.musica); F.musica = f; } if (q === 'listo' && !f.error && !f.datos.audio) f.error = 'Ese archivo no tiene sonido'; verFotos(); });
  else if (b.id === 'fo-todo') F.todo = !F.todo; else if (g === 'fo-f') { F.forma = d.v; F.sola = false; } else if (g === 'fo-v') F.mov = d.v; else if (g === 'fo-p') F.pase = d.v; else if (b.id === 'fo-ya') return armarFotos(); else return;
  guardar('fotos', { mov: F.mov, pase: F.pase, seg: F.seg }); const y = $('fotos').scrollTop; verFotos(); $('fotos').scrollTop = y;
});
alEntrar.fotos = () => { F.sel = -1; verFotos(); }; volverDe.fotos = () => ir('inicio');

// ---------- armar ----------
// Cada foto se dibuja un poco más grande que el video, para que al acercarse no pierda nitidez. Si no entra en la forma, va entera sobre ella misma desenfocada
function dibujarFoto(im, W, H) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), r = im.width / im.height / (W / H), entera = Math.min(r, 1 / r) < .62; c.width = W; c.height = H; x.imageSmoothingQuality = 'high'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  if (!entera) { const k = Math.max(W / im.width, H / im.height); x.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) * .42, im.width * k, im.height * k); return { c, entera }; } // un poco hacia arriba, donde suelen estar las caras
  const p = document.createElement('canvas'), y = p.getContext('2d'); p.width = Math.round(W / 12); p.height = Math.round(H / 12); y.filter = `blur(${Math.round(Math.min(W, H) / 170)}px) brightness(.62)`; const q = Math.max(p.width / im.width, p.height / im.height) * 1.16; y.drawImage(im, (p.width - im.width * q) / 2, (p.height - im.height * q) / 2, im.width * q, im.height * q); x.drawImage(p, 0, 0, W, H);
  const k = Math.min(W / im.width, H / im.height), w = im.width * k, h = im.height * k; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = W * .02; x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); return { c, entera };
}
// El movimiento: qué rectángulo de la foto se ve al empezar y al terminar. [medio ancho, corrimiento a lo ancho, a lo alto], de 0 a 1
function caminoF(i, entera, parada) {
  const m = .05, l = entera ? [[[.5, 0, 0], [.476, 0, 0]], [[.476, 0, 0], [.5, 0, 0]]] : [[[.495, 0, 0], [.445, 0, 0]], [[.45, -m, 0], [.45, m, 0]], [[.445, 0, 0], [.495, 0, 0]], parada ? [[.45, 0, m], [.45, 0, -m]] : [[.45, m, 0], [.45, -m, 0]]]; return l[i % l.length];
}
const moverF = (a, b, p) => { const v = k => `(${N(a[k])}+(${N(b[k] - a[k])})*${p})`, x0 = `W*(0.5+${v(1)}-${v(0)})`, x1 = `W*(0.5+${v(1)}+${v(0)})`, y0 = `H*(0.5+${v(2)}-${v(0)})`, y1 = `H*(0.5+${v(2)}+${v(0)})`; return `perspective=x0='${x0}':y0='${y0}':x1='${x1}':y1='${y0}':x2='${x0}':y2='${y1}':x3='${x1}':y3='${y1}':interpolation=linear:eval=frame`; };
let armandoF = false;
async function armarFotos() {
  if (armandoF) return; armandoF = true; $('fo-ya').disabled = true; const id = 'f' + Date.now(), [W, H] = MEDIDA_F[F.forma], W2 = par(W * 1.125), H2 = par(H * 1.125), n = F.l.length, { seg, vueltas } = cuentaF(), cs = Math.round(seg * FFPS), [pase, ps] = PASE[F.pase], ct = n > 1 ? Math.min(Math.round(ps * FFPS), Math.floor(cs * .5)) : 0, limpiar = [], ims = [];
  try {
    for (let i = 0; i < n; i++) {
      $('fo-ya').textContent = `Preparando la foto ${i + 1} de ${n}`; await new Promise(ok => setTimeout(ok, 0)); const im = await imagenDe(enWeb(F.l[i].n)); if (vista !== 'fotos') throw 0; if (!im) throw new Error(`no se pudo abrir la foto ${i + 1}`);
      const q = dibujarFoto(im, W2, H2), a = `${id}_i${i}.jpg`; limpiar.push(a); ims.push({ r: A.escribirB64(a, q.c.toDataURL('image/jpeg', .94).split(',')[1]), c: caminoF(i, q.entera, H > W) });
    }
    if (n === 1) ims[0].c = [[.495, 0, 0], [.445, 0, 0]], ims.push({ r: ims[0].r, c: [[.445, 0, 0], [.495, 0, 0]] }); /* una sola: se acerca y se aleja, sin cortes */ const m = ims.length, tot = cs + ct, tira = (e, k, sale, desde, cuantos) => `[${e}:v]format=yuv420p,settb=1/${FFPS},loop=loop=-1:size=1:start=0,setpts=N/(${FFPS}*TB),trim=end_frame=${cuantos},${F.mov === 'suave' ? moverF(...ims[k].c, `(on+${desde})/${tot}`) + ',' : ''}scale=${W}:${H}:flags=bilinear,setsar=1,settb=1/${FFPS}${sale}`;
    const cod = ['-an', '-frames:v', String(cs), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-bf', '0', '-g', '30', '-r', String(FFPS), '-video_track_timescale', '15360'], pasos = [], hechos = {}, lista = [];
    for (let j = 0; j < n * vueltas; j++) { // el pedazo de cada foto empieza con el pase desde la anterior
      const k = j % m, a = j && ct ? (k + m - 1) % m : -1, clave = a + '_' + k; if (!hechos[clave]) { const s = `${id}_p${pasos.length}.mp4`; limpiar.push(s); hechos[clave] = trabajo(s);
        pasos.push({ prog: 'ffmpeg', args: a < 0 ? ['-framerate', String(FFPS), '-i', ims[k].r, '-filter_complex', tira(0, k, '[v]', 0, cs), '-map', '[v]', ...cod, trabajo(s)] : ['-framerate', String(FFPS), '-i', ims[a].r, '-framerate', String(FFPS), '-i', ims[k].r, '-filter_complex', `${tira(0, a, '[a]', cs, ct)};${tira(1, k, '[b]', 0, cs)};[a][b]xfade=transition=${pase}:duration=${(ct / FFPS).toFixed(6)}:offset=0,format=yuv420p[v]`, '-map', '[v]', ...cod, trabajo(s)], peso: 1 }); } lista.push(hechos[clave]);
    }
    const t = id + '.txt', sale = id + '.mp4'; limpiar.push(t); const r = A.escribirB64(t, btoa(lista.map(x => `file '${x}'`).join('\n'))); pasos.push({ prog: 'ffmpeg', args: ['-f', 'concat', '-safe', '0', '-i', r, '-c', 'copy', '-movflags', '+faststart', trabajo(sale)], peso: .1 });
    const nombre = F.titulo.trim() || 'Video con fotos'; await trabajar({ tipo: 'fotos', verbo: 'Armando', cola: [{ id, nombre, ext: '', clase: 'video', antes: 0 }], limpiar, sale, nombre, titulo: F.titulo.trim(), seg }, [{ id, nombre, clase: 'interno', salida: trabajo(sale), durUs: seg * 1e6, intentos: [pasos] }]);
  } catch (e) { limpiar.forEach(k => A.borrar(k)); if (e) cartel('No se pudo armar: ' + (e.message || e)); } armandoF = false; if (vista === 'fotos') pieF();
}
alTerminar.fotos = t => { // entra al editor como cualquier video, con la canción puesta
  const r = t.resultados[0], vuelve = () => ir(F ? 'fotos' : 'inicio'); if (!r || !r.ok) { vuelve(); return r && !r.cancelado ? verError(r.error || 'No se pudo armar el video') : cartel('Cancelado'); }
  const lote = [], id = 'vf' + Date.now(), m = F && F.musica && F.musica.datos && !F.musica.error && !F.musica.fuera ? F.musica : null; E = null; ir('editor'); preparando('Abriendo el video');
  esperan.fotosv = (f, q) => llegaEditor(f, q, lote); alAbrir = () => { E.nombre = t.nombre; const d = durProyecto(E.pr); E.pr.fundidos = { ...E.pr.fundidos, ini: true, fin: true, seg: 1 }; if (E.pr.musica) E.pr.musica.vol = 100; if (t.titulo) E.pr.textos.push({ t: t.titulo, tam: 12, color: '#ffffff', estilo: 'sombra', x: .5, y: .5, a: .4, b: Math.min(d, Math.max(3, t.seg)), anim: 'palabra', suave: true, fuente: 'titulos' }); E.guardado = ''; refrescar(); cartel('Listo. Podés sumarle texto, tu logo o Mi estilo'); };
  nativo('trae', { para: 'fotosv', id, nombre: t.nombre + '.mp4', bytes: 0 }); if (m) { let u = null; try { u = JSON.parse(A.uriDe(m.id) || 'null'); } catch (e) { } F.antes = u ? { nombre: m.nombre, ext: m.ext, datos: m.datos, uri: u.uri } : null; F.musica = null; m.fn = (f, q) => llegaEditor(f, q, lote); lote.push(m); } nativo('trajo', { para: 'fotosv', id, nombre: t.nombre + '.mp4', archivo: t.sale, ext: 'mp4', ruta: trabajo(t.sale), web: enWeb(t.sale), bytes: +A.bytes(t.sale) || 0 });
};
