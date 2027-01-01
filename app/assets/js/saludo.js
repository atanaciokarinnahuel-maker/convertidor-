// El saludo de Año Nuevo: una imagen o un video corto con el año, un versículo y el logo, para mandar por WhatsApp.
// Solo la frase principal de cada versículo, citada de la Reina-Valera 1960 (© Sociedades Bíblicas en América Latina)
const VERSICULOS = [['Salmo 65:11', 'Tú coronas el año con tus bienes.'],
  ['Lamentaciones 3:23', 'Nuevas son cada mañana; grande es tu fidelidad.'],
  ['Salmo 90:12', 'Enséñanos de tal modo a contar nuestros días.'],
  ['Josué 1:9', 'Jehová tu Dios estará contigo en dondequiera que vayas.'],
  ['2 Corintios 5:17', 'Las cosas viejas pasaron; he aquí todas son hechas nuevas.']];
const S = { forma: 'alto', titulo: 'Feliz Año Nuevo', v: 0, mio: '', cita: '', firma: '', logo: '', redondo: false, son: true, ...guardado('saludo', {}) }, SLARGO = 10, SFPS = 25;
let sHace = false, sLogo = null, sBase = null, sDe = 0, sTic = 0;
const medidaS = () => S.forma === 'alto' ? [1080, 1920] : [1080, 1080], textoS = () => S.v < 0 ? [S.cita, S.mio] : [VERSICULOS[S.v][0] + ', RVR1960', VERSICULOS[S.v][1]];
const COHETES = [[.0, .27, .17, .25, 1, OROS], [.5, .76, .13, .22, 2, AZULES], [1.1, .52, .09, .3, 3, OROS], [2.9, .18, .24, .2, 4, OROS], [3.5, .84, .22, .23, 5, OROS], [4.6, .4, .12, .25, 6, AZULES], [5.3, .68, .18, .27, 7, OROS], [6.4, .24, .14, .24, 8, OROS], [6.7, .8, .11, .21, 9, AZULES], [7.1, .5, .2, .3, 10, OROS], [8, .25, .15, .27, 11, OROS], [8.25, .75, .11, .25, 12, OROS]];
const coheteS = (c, W, H) => ({ x: c[1], y: S.forma === 'alto' ? c[2] : c[2] * 1.25, r: W * c[3], s: c[4] * 53, c: c[5], dura: 2.5 });

// ---------- dibujar ----------
function baseSaludo(W, H, lee) { // el cielo con los cerros, que no cambia. lee: se va a copiar muchas veces a un lienzo que se lee
  const c = document.createElement('canvas'), x = c.getContext('2d', lee ? { willReadFrequently: true } : undefined); c.width = W; c.height = H; const a = auroraEn(Math.round(W / 2), Math.round(H / 2), { paleta: 'anio', alto: S.forma === 'alto' ? .52 : .5, suelo: S.forma === 'alto' ? .12 : .1, fuerza: .85, t: 52 }); x.imageSmoothingQuality = 'high'; if (a) x.drawImage(a, 0, 0, W, H); else { x.fillStyle = '#081033'; x.fillRect(0, 0, W, H); } estrellas(x, W, H, 1, .7, 130); return c;
}
function renglonesS(x, t, an) { // parejos: que no quede una palabra sola abajo
  const r = cortarS(x, t, an); if (t.includes('\n') || r.length < 2) return r; for (let w = an * .95; w > an * .4; w *= .95) { const q = cortarS(x, t, w); if (q.length > r.length || q.some(l => x.measureText(l).width > w)) break; r.splice(0, r.length, ...q); } return r;
}
function cortarS(x, t, an) { const r = []; for (const p of t.split('\n')) { let l = ''; for (const w of p.split(/\s+/).filter(Boolean)) { const z = l ? l + ' ' + w : w; if (l && x.measureText(z).width > an) { r.push(l); l = w; } else l = z; } if (l) r.push(l); } return r; }
// Las palabras van en tres pedazos, que entran uno atrás del otro: el título con el año, el versículo, y de parte de quién
function parteSaludo(x, W, H, k) {
  const alto = S.forma === 'alto', e = W / 1080; x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
  if (k === 0) {
    const cy = H * (alto ? .335 : .3), tam = W * (alto ? .36 : .32); numeroOro(x, '2027', W / 2, cy, tam); let t = 128 * e; x.font = fuenteCss('great-vibes', t); const an = x.measureText(S.titulo).width; if (an > W * .84) { t *= W * .84 / an; x.font = fuenteCss('great-vibes', t); } x.shadowColor = 'rgba(3,6,22,.9)'; x.shadowBlur = 22 * e; x.fillStyle = '#fff8e6'; for (let i = 0; i < 2; i++) x.fillText(S.titulo, W / 2, cy - tam * .55);
  } else if (k === 1) {
    const [cita, t] = textoS(); if (!t.trim()) { x.restore(); return; } const y0 = H * (alto ? .475 : .48), lugar = H * (alto ? .24 : .27); let tam = 64 * e, l; for (; ; tam *= .94) { x.font = `500 ${tam}px Textos,sans-serif`; l = renglonesS(x, t.trim(), W * .78); if (l.length * tam * 1.36 + 62 * e <= lugar || tam < 24 * e) break; }
    x.shadowColor = 'rgba(3,6,22,.85)'; x.shadowBlur = 14 * e; x.fillStyle = '#f5f7ff'; l.forEach((r, i) => x.fillText(r, W / 2, y0 + tam * 1.36 * (i + .5))); if (cita.trim()) { x.font = `700 ${Math.min(tam * .7, 38 * e)}px Titulos,sans-serif`; x.fillStyle = '#ffd98c'; x.fillText(cita.trim(), W / 2, y0 + tam * 1.36 * l.length + 40 * e); }
  } else {
    const f = S.firma.trim(), L = sLogo, y = H * (alto ? .865 : .885), lado = W * (alto ? .19 : .145); x.shadowColor = 'rgba(3,6,22,.9)'; x.shadowBlur = 16 * e; let t = 46 * e; x.font = `700 ${t}px Titulos,sans-serif`; let an = f ? x.measureText(f).width : 0; const max = W * .86 - (L && !alto ? lado + 30 * e : 0); if (an > max) { t *= max / an; x.font = `700 ${t}px Titulos,sans-serif`; an = max; }
    const logo = (cx, cy) => { const g = lado / Math[S.redondo ? 'min' : 'max'](L.width, L.height), w = L.width * g, h = L.height * g; x.save(); if (S.redondo) { const r = lado / 2; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = '#fff'; x.fill(); x.shadowColor = 'transparent'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip(); } x.imageSmoothingQuality = 'high'; x.drawImage(L, cx - w / 2, cy - h / 2, w, h); x.restore(); }; x.fillStyle = '#fff8e6';
    if (L && f && alto) { logo(W / 2, y - lado * .36); x.fillText(f, W / 2, y + lado * .36 + t * .1); } else if (L && f) { const x0 = W / 2 - (lado + 26 * e + an) / 2; logo(x0 + lado / 2, y); x.textAlign = 'left'; x.fillText(f, x0 + lado + 26 * e, y); } else if (L) logo(W / 2, y); else if (f) x.fillText(f, W / 2, y);
  } x.restore();
}
const ENTRAN = [-1, 1.3, 2.7], entraS = (k, t) => t == null ? 1 : tope((t - ENTRAN[k]) / .8);
function pintarFuegosS(x, W, H, t) { if (t == null) for (const [i, u] of [[0, 1.45], [1, 1.35], [2, 1.5], [4, 1.5], [3, 1.3]]) cohete(x, W, H, u, coheteS(COHETES[i], W, H)); else for (const c of COHETES) cohete(x, W, H, t - c[0], coheteS(c, W, H)); }
function pintarSaludo(x, W, H, t, partes) { x.drawImage(sBase, 0, 0, W, H); pintarFuegosS(x, W, H, t); for (let k = 0; k < 3; k++) { const a = entraS(k, t); if (!a) continue; x.globalAlpha = a; x.drawImage(partes[k], 0, 0, W, H); x.globalAlpha = 1; } }
function partesS(W, H) { return [0, 1, 2].map(k => { const c = document.createElement('canvas'); c.width = W; c.height = H; parteSaludo(c.getContext('2d'), W, H, k); return c; }); }

// ---------- la pantalla ----------
let sPartes = null;
function rehacerS() { // se arma a la mitad: en la pantalla no se nota y va fluido
  const [W, H] = medidaS(), c = $('sal-c'); c.width = W / 2; c.height = H / 2; c.style.aspectRatio = `${W}/${H}`; sBase = baseSaludo(W / 2, H / 2); sPartes = partesS(W / 2, H / 2); if (quieto) pintarSaludo(c.getContext('2d'), c.width, c.height, null, sPartes);
}
function textosS() { sPartes = partesS($('sal-c').width, $('sal-c').height); if (quieto) rehacerS(); }
function cuadroS(ms) { if (vista !== 'saludo' || !sPartes) return; requestAnimationFrame(cuadroS); if (ms - sTic < 32 || document.hidden || sHace) return; /* mientras se hace el video, el teléfono no dibuja dos veces */ sTic = ms; const c = $('sal-c'), t = (ms - sDe) / 1000 % (SLARGO + 1.2); pintarSaludo(c.getContext('2d'), c.width, c.height, Math.min(t, SLARGO), sPartes); }
const guardarS = () => guardar('saludo', S);
function verSaludo() {
  $('sal-p').innerHTML = `${grupo('sal-f', [['alto', 'Estado, vertical'], ['cuadrado', 'Chat, cuadrado']], S.forma)}
    <label class="campo"><span>Título</span><input class="texto" id="sal-t" maxlength="40" value="${esc(S.titulo)}"></label>
    <p class="rot">Versículo</p><div class="versos">${VERSICULOS.map(([c], i) => `<button data-ve="${i}" aria-pressed="${S.v === i}">${c.replace(/(\S+)$/, '<span>$1</span>')}</button>`).join('')}<button data-ve="-1" aria-pressed="${S.v < 0}">Escribir otro</button></div>
    ${S.v < 0 ? `<textarea class="texto" id="sal-m" rows="3" maxlength="320" placeholder="Escribí el versículo o tu mensaje">${esc(S.mio)}</textarea><label class="campo"><span>Cita</span><input class="texto" id="sal-ci" maxlength="40" placeholder="Salmo 23:1" value="${esc(S.cita)}"></label>` : `<p class="nota" style="margin-top:10px">${VERSICULOS[S.v][1]}</p>`}
    <label class="campo"><span>De parte de</span><input class="texto" id="sal-fi" maxlength="60" placeholder="Tu nombre o tu iglesia" value="${esc(S.firma)}"></label>
    <div class="quita" style="margin-top:14px">${S.logo ? `<i style="background:center/contain no-repeat url(${S.logo})"></i>` : ''}<span class="nota">${S.logo ? 'Tu logo queda guardado.' : 'Logo, si querés.'}</span>${S.logo ? '<button class="chico" data-sl="no">Sacar</button>' : ''}<button class="chico" data-sl="si">${S.logo ? 'Cambiar' : 'Poner logo'}</button></div>
    ${S.logo ? llave('sal-re', 'Cortarlo redondo', 'Deja el centro de la imagen en un círculo.', S.redondo) : ''}${llave('sal-so', 'Sonido en el video', 'Campanas suaves y fuegos lejanos.', S.son)}`;
  const pone = (id, k) => { const i = $(id); if (i) i.oninput = () => { S[k] = i.value; textosS(); guardarS(); }; }; pone('sal-t', 'titulo'); pone('sal-m', 'mio'); pone('sal-ci', 'cita'); pone('sal-fi', 'firma');
}
$('sal-p').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; toque(); const g = b.parentElement.id;
  if (g === 'sal-f') { S.forma = b.dataset.v; rehacerS(); } else if (b.dataset.ve) { S.v = +b.dataset.ve; textosS(); } else if (b.dataset.sl === 'si') return pedirImagen('saludo', llegaLogoS); else if (b.dataset.sl) { S.logo = ''; sLogo = null; textosS(); } else if (b.id === 'sal-re') { S.redondo = !S.redondo; textosS(); } else if (b.id === 'sal-so') S.son = !S.son; else return;
  guardarS(); const y = $('saludo').scrollTop; verSaludo(); $('saludo').scrollTop = y;
});
async function llegaLogoS(im, d) { // se guarda chico, para la próxima vez
  const k = Math.min(1, 480 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); const o = orillaDe(im); if (d) A.borrar(d.archivo); S.logo = c.toDataURL('image/png'); S.redondo = !o.hueca && im.width / im.height < 1.1; sLogo = await imagenDe(S.logo); guardarS(); textosS(); if (vista === 'saludo') verSaludo();
}
$('ir-saludo').onclick = () => { toque(); ir('saludo'); };
alEntrar.saludo = async () => { verSaludo(); await Promise.all([letras(), cargarFuente('great-vibes'), document.fonts.load('500 40px Textos'), document.fonts.load('900 40px Titulos')]).catch(() => { }); if (S.logo && !sLogo) sLogo = await imagenDe(S.logo); if (vista !== 'saludo') return; rehacerS(); sDe = performance.now(); requestAnimationFrame(cuadroS); };
alTerminar.saludo = t => verResultados(t, 'Volver al saludo', 'saludo');

// ---------- guardar ----------
const subeB64 = (n, u) => A.escribirB64(n, u.split(',')[1]), nombreS = () => 'Saludo 2027';
$('sal-i').onclick = () => {
  toque(); const [W, H] = medidaS(), c = document.createElement('canvas'), id = 's' + Date.now(), n = id + '.png', out = trabajo(id + '_f.jpg'); c.width = W; c.height = H; const b = sBase; sBase = baseSaludo(W, H); pintarSaludo(c.getContext('2d'), W, H, null, partesS(W, H)); sBase = b; const r = subeB64(n, c.toDataURL('image/png'));
  trabajar({ tipo: 'saludo', verbo: 'Guardando', cola: [{ id, nombre: nombreS(), ext: 'jpg', clase: 'imagen', antes: 0 }], limpiar: [n] }, [{ id, nombre: nombreS(), ext: 'jpg', clase: 'imagen', salida: out, durUs: 1e6, intentos: [[['-i', r, '-frames:v', '1', '-q:v', '2', '-pix_fmt', 'yuvj420p', '-update', '1', out]]] }]);
};
// Campanas en re mayor sobre un colchón suave, y los estallidos, lejos. Hecho acá mismo: no es la grabación de nadie.
async function sonidoS() {
  const R = 44100, o = new OfflineAudioContext(2, SLARGO * R, R), m = o.createGain(), eco = o.createDelay(1), vuelve = o.createGain(); m.gain.value = .9; eco.delayTime.value = .33; vuelve.gain.value = .34; m.connect(o.destination); eco.connect(vuelve); vuelve.connect(eco); eco.connect(m);
  const nota = (f, t, d, v, tipo, al) => { const g = o.createGain(), p = o.createStereoPanner(); p.pan.value = al || 0; g.connect(p); p.connect(m); if (tipo === 'campana') p.connect(eco); for (const [k, w, c] of tipo === 'campana' ? [[1, 1, 1], [2.76, .32, .5], [5.4, .12, .25]] : [[1, 1, 1], [1.004, .7, 1], [2, .16, 1]]) { const s = o.createOscillator(), h = o.createGain(); s.type = 'sine'; s.frequency.value = f * k; if (tipo === 'campana') { h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(v * w, t + .006); h.gain.exponentialRampToValueAtTime(1e-4, t + d * c); } else { h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(v * w, t + .7); h.gain.setValueAtTime(v * w, t + Math.max(.8, d - .9)); h.gain.linearRampToValueAtTime(0, t + d); } s.connect(h); h.connect(g); s.start(t); s.stop(Math.min(SLARGO, t + d + .05)); } };
  const H = x => 440 * 2 ** ((x - 69) / 12), ac = [[50, 57, 62, 66], [45, 57, 61, 64], [47, 54, 62, 66], [43, 55, 59, 62], [50, 57, 62, 66]]; ac.forEach((a, i) => a.forEach((n, j) => nota(H(n), i * 2, i === 4 ? 2.6 : 2.7, j ? .045 : .07, 'colchon', (j - 1.5) * .3)));
  [[74, 78, 81, 86], [73, 76, 81, 85], [74, 78, 83, 86], [71, 74, 79, 83], [74, 78, 81, 90]].forEach((a, i) => a.forEach((n, j) => { const t = .25 + i * 2 + j * .5; if (t < SLARGO - .4) nota(H(n), t, 1.9, .085, 'campana', j % 2 ? .35 : -.35); }));
  const ru = o.createBuffer(1, R, R), d = ru.getChannelData(0), q = azar(5); for (let i = 0; i < R; i++) d[i] = q() * 2 - 1;
  for (const c of COHETES) { const t = c[0] + SUBE + .12; if (t > SLARGO - .5) continue; for (const [tipo, f, v, l] of [['lowpass', 150, .34, .7], ['highpass', 3800, .014, 1.3]]) { const s = o.createBufferSource(), b = o.createBiquadFilter(), g = o.createGain(), p = o.createStereoPanner(); s.buffer = ru; s.loop = true; b.type = tipo; b.frequency.value = f; p.pan.value = (c[1] - .5) * 1.2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(1e-4, t + l); s.connect(b); b.connect(g); g.connect(p); p.connect(m); s.start(t); s.stop(Math.min(SLARGO, t + l)); } }
  const r = await o.startRendering(), A1 = r.getChannelData(0), B1 = r.getChannelData(1), n = A1.length, v = new DataView(new ArrayBuffer(44 + n * 4)), t4 = (p, s) => { for (let i = 0; i < 4; i++) v.setUint8(p + i, s.charCodeAt(i)); }; t4(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); t4(8, 'WAVE'); t4(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, R, true); v.setUint32(28, R * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); t4(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, tope(A1[i], -1, 1) * 32000, true); v.setInt16(46 + i * 4, tope(B1[i], -1, 1) * 32000, true); } const u = new Uint8Array(v.buffer); let s = ''; for (let i = 0; i < u.length; i += 30000) s += String.fromCharCode(...u.subarray(i, i + 30000)); return btoa(s);
}
const avisoS = t => { $('sal-e').textContent = t; $('sal-e').hidden = !t; };
$('sal-v').onclick = async () => {
  if (sHace) return; sHace = true; toque(); const id = 's' + Date.now(), [W, H] = medidaS(), w = W / 2, h = H / 2, limpiar = [], n = SLARGO * SFPS, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); /* cada cuadro se lee entero: así no va y viene de la placa de video */ c.width = w; c.height = h; $('sal-b').style.pointerEvents = 'none'; const sigue = () => vista === 'saludo';
  try {
    avisoS('Dibujando el saludo'); const pone = (k, u) => { limpiar.push(k); return subeB64(k, u); }, base = baseSaludo(w, h, true); let ruta = '';
    for (let i = 0; i < n; i++) { x.drawImage(base, 0, 0); pintarFuegosS(x, w, h, i / SFPS); const r = pone(`${id}_f${String(i).padStart(4, '0')}.jpg`, c.toDataURL('image/jpeg', .9)); if (!i) ruta = r.replace('_f0000.jpg', '_f%04d.jpg'); if (i % 8 === 7) { $('sal-c').getContext('2d').drawImage(c, 0, 0); for (let k = 0; k < 3; k++) $('sal-c').getContext('2d').drawImage(sPartes[k], 0, 0); avisoS(`Dibujando el saludo, ${Math.round((i + 1) / n * 100)} %`); await new Promise(ok => setTimeout(ok, 0)); if (!sigue()) throw 0; } }
    const P = partesS(W, H).map((p, k) => pone(`${id}_p${k}.png`, p.toDataURL('image/png'))), son = S.son ? pone(`${id}.wav`, 'x,' + await sonidoS()) : '', out = trabajo(id + '.mp4'), D = String(SLARGO);
    const g = [`[0:v]scale=${W}:${H}:flags=bicubic,format=yuv420p[b]`, ...P.map((_, k) => `[${k + 1}:v]format=rgba,settb=1/${SFPS},loop=loop=-1:size=1:start=0,setpts=N/(${SFPS}*TB),trim=duration=${D}${ENTRAN[k] > 0 ? `,fade=t=in:st=${ENTRAN[k]}:d=0.8:alpha=1` : ''}[p${k}]`), '[b][p0]overlay=format=auto[x0]', '[x0][p1]overlay=format=auto[x1]', `[x1][p2]overlay=format=auto,format=yuv420p[v]`]; if (son) g.push(`[4:a]afade=t=out:st=${SLARGO - 1.3}:d=1.3[a]`);
    const args = ['-framerate', String(SFPS), '-start_number', '0', '-i', ruta, ...P.flatMap(p => ['-i', p]), ...(son ? ['-i', son] : []), '-filter_complex', g.join(';'), '-map', '[v]', ...(son ? ['-map', '[a]', '-c:a', 'aac', '-b:a', '160k'] : []), '-t', D, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(SFPS), '-movflags', '+faststart', out];
    avisoS(''); await trabajar({ tipo: 'saludo', verbo: 'Haciendo', cola: [{ id, nombre: nombreS(), ext: 'mp4', clase: 'video', antes: 0 }], limpiar }, [{ id, nombre: nombreS(), ext: 'mp4', clase: 'video', salida: out, durUs: SLARGO * 1e6, intentos: [[args]] }]);
  } catch (e) { limpiar.forEach(k => A.borrar(k)); if (e) cartel('No se pudo hacer el video: ' + (e.message || e)); } avisoS(''); $('sal-b').style.pointerEvents = ''; sHace = false;
};
