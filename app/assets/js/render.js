// Convierte un proyecto del editor en órdenes para el motor. Funciones puras: se pueden probar sin teléfono.
const RATIOS = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '4:3': [4, 3] };
const par = x => Math.max(2, Math.round(x / 2) * 2);
const durParte = p => (p.b - p.a) / p.vel;
const durProyecto = pr => pr.partes.reduce((s, p) => s + durParte(p), 0);

// Tamaño del video ya girado
function girado(v, giro) { return giro % 180 ? [v.h, v.w] : [v.w, v.h]; }

function lienzoDe(pr, medios) {
  const p = pr.partes.find(x => medios[x.m] && medios[x.m].datos.video);
  if (!p) { const [a, b] = RATIOS[pr.forma] || [16, 9]; return !pr.fondo ? [1080, 1080] : a >= b ? [1080 * a / b, 1080] : [1080, 1080 * b / a]; } // un audio con fondo elegido: es un video nuevo
  const [w, h] = girado(medios[p.m].datos.video, p.giro);
  if (pr.forma === 'igual') return [w, h];
  const [a, b] = RATIOS[pr.forma], L = Math.min(w, h);
  return a >= b ? [L * a / b, L] : [L, L * b / a];
}

// Dónde queda la imagen de una parte dentro del cuadro W x H (sirve para la vista y para el video final)
function encuadre(p, v, modo, W, H) {
  const [w, h] = girado(v, p.giro), f = modo === 'llenar' ? Math.max : Math.min, k = f(W / w, H / h) * p.z;
  const sw = w * k, sh = h * k;
  // Si la imagen es más grande que el cuadro no puede dejar huecos; si es más chica, no puede salirse
  const lim = (s, S) => Math.abs(s - S) / 2 / S, x = Math.max(-lim(sw, W), Math.min(lim(sw, W), p.x)), y = Math.max(-lim(sh, H), Math.min(lim(sh, H), p.y));
  return { sw, sh, izq: (W - sw) / 2 + x * W, arr: (H - sh) / 2 + y * H, x, y, cubre: sw >= W - 1 && sh >= H - 1 };
}

function colorLut(c) {
  const b = c.b / 100, k = c.c / 100, s = c.s / 100;
  if (b === 1 && k === 1 && s === 1) return '';
  const m = N(b * k), cro = N(b * k * s);
  return `lutyuv=y='clip(((val-16)*${m})+${N(109.5 * (1 - k) + 16)},16,235)':u='clip((val-128)*${cro}+128,16,240)':v='clip((val-128)*${cro}+128,16,240)'`;
}
const cssColor = c => `saturate(${c.s / 100}) brightness(${c.b / 100}) contrast(${c.c / 100})`;

function tempo(v) { const r = []; while (v < .5) { r.push('atempo=0.5'); v /= .5; } while (v > 4) { r.push('atempo=4'); v /= 4; } if (Math.abs(v - 1) > .001) r.push('atempo=' + N(v)); return r; }

// Qué fondo va en cada momento: uno fijo, o varios que cambian con las estrofas o en partes iguales
function tramosFondo(pr) {
  if (!pr.fondo) return []; if (pr.fondo.tramos) return pr.fondo.tramos; const n = pr.fondo.l.length, d = durProyecto(pr); if (n < 2) return [{ i: 0, a: 0, b: d }];
  const e = pr.letra && pr.fondo.cada === 'estrofa' ? pr.letra.estrofas.filter(x => x.a < d).map(x => x.a).sort((x, y) => x - y).slice(1) : [];
  const c = e.length ? e.filter((t, i) => t > 2.5 && t < d - 2.5 && (!i || t - e[i - 1] > 2.5)) : Array.from({ length: n - 1 }, (_, i) => d * (i + 1) / n), l = [0, ...c, d];
  return l.slice(0, -1).map((t, i) => ({ i: i % n, a: t, b: l[i + 1] }));
}
const CAMBIO = 1; // segundos que tarda un fondo en pasar al siguiente

/* pr: proyecto, medios: archivos, sal: {fmt, lado, fps, cal, peso}, s: archivo de salida,
   capas: [{ruta, a, b}] imágenes transparentes del tamaño del video (textos y logo), o recortadas en {x, y} y con fundido (la letra).
   fondos: una entrada por cada fondo del proyecto, {ruta} si es una imagen ya preparada o {m} si es un video */
function armarVideo(pr, medios, sal, s, capas, fondos) {
  const dur = durProyecto(pr), clase = sal.clase, fmt = sal.fmt, fz = pr.fundidos, seg = Math.min(fz.seg, dur / 3);
  const conImagen = clase === 'video', conPartes = conImagen && !pr.fondo, ent = [], g = [], pega = [];
  let [W, H] = lienzoDe(pr, medios), fps = 30, kv = null, ka = null;
  if (conImagen) {
    const base = Math.min(W, H);
    let L = sal.lado === 'igual' ? Math.min(base, 2160) : +sal.lado;
    if (sal.peso) { const r = repartir(sal.peso * .96, dur, true); if (r.poco) return { error: `Dura demasiado para entrar en ${sal.peso} MB. Cortalo o elegí más peso.` }; kv = Math.round(r.v * .95); ka = r.a; L = Math.min(L, r.lado); }
    if (fmt === '3gp') L = Math.min(L, 360);
    if (fmt === 'gif') L = Math.min(L, 480);
    const k = L / base; W = par(W * k); H = par(H * k);
    const maxFps = pr.fondo ? Math.max(30, ...pr.fondo.l.map(x => x.m ? medios[x.m].datos.video.fps || 0 : 0)) : Math.max(...pr.partes.map(p => (medios[p.m].datos.video || {}).fps || 0));
    fps = sal.fps === 'igual' ? (maxFps > 45 ? 60 : maxFps > 0 && maxFps < 24.5 && maxFps > 23 ? 24 : maxFps > 24.5 && maxFps < 26 ? 25 : 30) : +sal.fps;
    if (esMpg(fmt)) fps = fps === 24 ? 25 : fps; if (fmt === 'gif') fps = 12; if (fmt === '3gp') fps = 30;
  } else if (sal.peso) { const r = repartir(sal.peso, dur, false); if (r.poco) return { error: `Dura demasiado para entrar en ${sal.peso} MB. Cortalo o elegí más peso.` }; ka = r.a; }

  pr.partes.forEach((p, i) => {
    const m = medios[p.m], v = m.datos.video, d = durParte(p), D = N(d), e = Math.min(seg / 2, d / 3);
    ent.push('-ss', N(p.a), '-t', N(p.b - p.a + .05), ...(pr.fondo && conImagen ? ['-vn'] : []), '-i', m.ruta);
    if (conPartes) {
      const q = encuadre(p, v, pr.modo, W, H), f = [`setpts=(PTS-STARTPTS)/${N(p.vel)}`, `fps=${fps}`];
      if (p.giro === 90) f.push('transpose=1'); else if (p.giro === 270) f.push('transpose=2'); else if (p.giro === 180) f.push('hflip', 'vflip');
      if (p.espejo) f.push('hflip');
      const sw = par(q.sw), sh = par(q.sh), hdr = v.hdr ? ',zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv' : '';
      const cola = [colorLut(pr.color), ...(fz.entre && pr.partes.length > 1 ? [i ? `fade=t=in:st=0:d=${N(e)}` : '', i < pr.partes.length - 1 ? `fade=t=out:st=${N(d - e)}:d=${N(e)}` : ''] : []),
        `tpad=stop_mode=clone:stop_duration=1`, `trim=duration=${D}`, 'setpts=PTS-STARTPTS', 'setsar=1', 'format=yuv420p'].filter(Boolean).join(',');
      if (q.cubre) {
        const cx = Math.max(0, Math.min(sw - W, Math.round(-q.izq))), cy = Math.max(0, Math.min(sh - H, Math.round(-q.arr)));
        g.push(`[${i}:v:0]${f.join(',')},scale=${sw}:${sh}${sw > v.w ? ':flags=lanczos' : ''}${hdr},format=yuv420p${sw !== W || sh !== H ? `,crop=${W}:${H}:${cx}:${cy}` : ''},${cola}[v${i}]`);
      } else {
        const fw = par(W / 8), fh = par(H / 8);
        g.push(`[${i}:v:0]${f.join(',')},scale=${sw}:${sh}${hdr},format=yuv420p,split=2[p${i}][q${i}]`,
          `[q${i}]scale=${fw}:${fh}:force_original_aspect_ratio=increase,crop=${fw}:${fh},gblur=sigma=5,scale=${W}:${H},lutyuv=y='(val-16)*0.62+16'[f${i}]`,
          `[f${i}][p${i}]overlay=${Math.round(q.izq)}:${Math.round(q.arr)}:shortest=0,${cola}[v${i}]`);
      }
    }
    const vol = p.vol / 100, sil = !m.datos.audio || !vol;
    const fa = fz.entre && pr.partes.length > 1 ? [i ? `afade=t=in:st=0:d=${N(e)}` : '', i < pr.partes.length - 1 ? `afade=t=out:st=${N(d - e)}:d=${N(e)}` : ''].filter(Boolean) : [];
    g.push(sil ? `anullsrc=r=48000:cl=stereo,atrim=duration=${D},asetpts=PTS-STARTPTS[a${i}]`
      : `[${i}:a:0]asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,${[...tempo(p.vel), vol !== 1 ? `volume=${N(vol)}` : '', 'apad', `atrim=duration=${D}`, 'asetpts=PTS-STARTPTS', ...fa].filter(Boolean).join(',')}[a${i}]`);
    pega.push((conPartes ? `[v${i}]` : '') + `[a${i}]`);
  });
  const K = pr.partes.length;
  g.push(`${pega.join('')}concat=n=${K}:v=${conPartes ? 1 : 0}:a=1${conPartes ? '[vc]' : ''}[ac]`);
  let na = 'ac', nv = 'vc', n = K;
  const son = filtroAudio({ ...pr.sonido, vol: 100 }); if (son.length) { g.push(`[${na}]${son.join(',')},aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[as]`); na = 'as'; }
  if (pr.musica) {
    const mm = medios[pr.musica.m], md = mm.datos.dur;
    ent.push(...(pr.musica.desde > 0 || dur <= md ? [] : ['-stream_loop', '-1']), '-ss', N(pr.musica.desde), '-i', mm.ruta);
    g.push(`[${n}:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${N(pr.musica.vol / 100)},apad,atrim=duration=${N(dur)},asetpts=PTS-STARTPTS,afade=t=out:st=${N(Math.max(0, dur - 1.2))}:d=1.2[mu]`,
      `[${na}]volume=${N(pr.musica.orig / 100)}[am]`, '[am][mu]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95:level=disabled[ax]'); na = 'ax'; n++;
  } else if (pr.partes.some(p => p.vol > 100)) { g.push(`[${na}]alimiter=limit=0.95:level=disabled[al]`); na = 'al'; }
  const af = [fz.ini ? `afade=t=in:st=0:d=${N(seg)}` : '', fz.fin ? `afade=t=out:st=${N(dur - seg)}:d=${N(seg)}` : ''].filter(Boolean);
  if (af.length) { g.push(`[${na}]${af.join(',')}[af]`); na = 'af'; }
  if (conImagen && pr.fondo) { // el fondo nuevo reemplaza la imagen entera; del video queda el sonido
    const F = pr.fondo, osc = N(1 - F.osc / 100), fr = t => Math.round(t * fps), tr = tramosFondo(pr).map(t => ({ i: t.i, a: fr(t.a), b: fr(t.b) })); // todo en cuadros enteros: si un cambio cae entre dos cuadros, la cadena se corta
    tr.forEach((t, i) => {
      const f = F.l[t.i], L = t.b - t.a + (i < tr.length - 1 ? CAMBIO * fps + 3 : 2), q = (fondos || [])[t.i] || {}, fin = `trim=end_frame=${L},setpts=PTS-STARTPTS,setsar=1,format=yuv420p,settb=1/${fps}[z${i}]`;
      if (f.m) {
        const m = medios[f.m], ds = F.des ? `scale=${par(W / 8)}:${par(H / 8)},gblur=sigma=${N(F.des * .22)},scale=${W}:${H},` : ''; ent.push('-stream_loop', '-1', '-t', N(L / fps + 1), '-i', m.ruta);
        g.push(`[${n}:v:0]setpts=N/(${N(m.datos.video.fps || 30)}*TB),fps=${fps},scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},${ds}format=yuv420p,lutyuv=y='(val-16)*${osc}+16':u='(val-128)*${osc}+128':v='(val-128)*${osc}+128',tpad=stop_mode=clone:stop_duration=1,${fin}`);
      } else { ent.push('-i', q.ruta || 'x.jpg'); g.push(`[${n}:v]scale=${W}:${H},format=yuv420p,settb=1/${fps},loop=loop=-1:size=1:start=0,setpts=N/(${fps}*TB),fps=${fps},${fin}`); }
      n++;
    });
    let z = 'z0'; for (let i = 1; i < tr.length; i++) { g.push(`[${z}][z${i}]xfade=transition=fade:duration=${CAMBIO}:offset=${(tr[i].a / fps).toFixed(6)}[w${i}]`); z = 'w' + i; } nv = z;
  }
  if (conImagen) {
    (capas || []).forEach((c, i) => {
      ent.push('-i', c.ruta);
      if (c.fun != null) { // un renglón de letra: solo su pedacito de imagen, que aparece y se va de a poco
        const L = c.b - c.a, d = Math.min(c.fun, L / 3); g.push(`[${n}:v]format=rgba,settb=1/${fps},loop=loop=-1:size=1:start=0,setpts=N/(${fps}*TB),trim=duration=${N(L)}${d > .02 ? `,fade=t=in:st=0:d=${N(d)}:alpha=1,fade=t=out:st=${N(L - d)}:d=${N(d)}:alpha=1` : ''},setpts=PTS+${N(c.a)}/TB[c${i}]`, `[${nv}][c${i}]overlay=${c.x}:${c.y}:format=auto:eof_action=pass:enable='between(t,${N(c.a)},${N(c.b)})'[k${i}]`); nv = 'k' + i; n++; return;
      }
      g.push(`[${n}:v]scale=${W}:${H},format=rgba[c${i}]`, `[${nv}][c${i}]overlay=0:0:format=auto${c.a > .01 || c.b < dur - .01 ? `:enable='between(t,${N(c.a)},${N(c.b)})'` : ''}[k${i}]`); nv = 'k' + i; n++;
    });
    const ff = [fz.ini ? `fade=t=in:st=0:d=${N(seg)}` : '', fz.fin ? `fade=t=out:st=${N(dur - seg)}:d=${N(seg)}` : '', 'format=yuv420p'].filter(Boolean);
    g.push(`[${nv}]${ff.join(',')}[vf]`); nv = 'vf';
  }
  const base = ['-map_metadata', '-1', '-t', N(dur), '-max_muxing_queue_size', '4096'];
  if (!conImagen) return { largo: dur, W, H, intentos: [[[...ent, '-filter_complex', g.join(';'), '-map', `[${na}]`, ...base, ...codecAudio(fmt, sal.cal, ka), s]]] };
  if (fmt === 'gif') {
    const pal = s.replace(/\.gif$/, '_paleta.png'), medio = s.replace(/\.gif$/, '_medio.mkv');
    return { largo: dur, W, H, borrar: [pal, medio], intentos: [[
      [...ent, '-filter_complex', g.join(';'), '-map', `[${nv}]`, '-map', `[${na}]`, ...base, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '10', '-c:a', 'pcm_s16le', medio],
      ['-i', medio, '-map', '0:v:0', '-vf', 'palettegen=stats_mode=diff', '-update', '1', '-frames:v', '1', pal],
      ['-i', medio, '-i', pal, '-lavfi', '[0:v:0][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-an', '-loop', '0', s]]] };
  }
  const van = cv => [...ent, '-filter_complex', g.join(';'), '-map', `[${nv}]`, '-map', `[${na}]`, ...base, ...cv, ...codecAudio(fmt, sal.cal === 'original' ? 'alta' : sal.cal, ka, true), '-r', String(fps), s];
  const ch = sal.peso ? null : codecChip(fmt, sal.cal, { w: W, h: H, fps, modo: sal.chip });
  return { largo: dur, W, H, fps, borrar: ch && fmt === 'mkv' ? [s.replace(/\.mkv$/, '_chip.mp4')] : [], intentos: [...(ch ? [pasosChip(fmt, van(ch))] : []), [van(codecVideo(fmt, sal.cal, kv))]] };
}

// El mismo proyecto, pero solo desde t0 hasta t1: para hacer una muestra sin exportar todo
function recortarProyecto(pr, t0, t1) {
  const q = JSON.parse(JSON.stringify(pr)), partes = []; let s = 0;
  for (const p of q.partes) { const d = durParte(p), a = Math.max(t0, s), b = Math.min(t1, s + d); if (b - a > .02) partes.push({ ...p, a: p.a + (a - s) * p.vel, b: p.a + (b - s) * p.vel }); s += d; }
  q.partes = partes; q.textos = q.textos.filter(o => o.a < t1 && o.b > t0).map(o => ({ ...o, a: Math.max(0, o.a - t0), b: Math.min(t1, o.b) - t0 })); if (q.musica) q.musica.desde += t0;
  if (q.letra) q.letra.estrofas = q.letra.estrofas.filter(o => o.a < t1 && o.b > t0).map(o => ({ ...o, a: Math.max(0, o.a - t0), b: Math.min(t1, o.b) - t0 }));
  if (q.fondo) q.fondo.tramos = tramosFondo(pr).filter(o => o.a < t1 && o.b > t0).map(o => ({ i: o.i, a: Math.max(0, o.a - t0), b: Math.min(t1, o.b) - t0 }));
  q.fundidos = { ...q.fundidos, ini: q.fundidos.ini && t0 < .01, fin: q.fundidos.fin && t1 > s - .01, entre: false }; return q;
}
