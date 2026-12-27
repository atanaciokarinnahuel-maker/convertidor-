// Qué le pide la app al motor para cada formato. Funciones puras: entran datos, salen argumentos.
const FORMATOS = {
  audio: {
    mp3:  { n: 'MP3',  d: 'Se escucha en cualquier equipo: teléfono, auto o parlante.', c: 1 },
    m4a:  { n: 'M4A',  d: 'Suena mejor que un MP3 del mismo peso. Va bien en iPhone y Android.', c: 1 },
    wav:  { n: 'WAV',  d: 'Sin compresión, ideal para editar. Pesa mucho.' },
    flac: { n: 'FLAC', d: 'Calidad completa con menos peso que un WAV.' },
    ogg:  { n: 'OGG',  d: 'Formato libre, común en juegos y Linux.', c: 1 },
    opus: { n: 'OPUS', d: 'El más liviano para voz, como las notas de WhatsApp.', c: 1 },
    wma:  { n: 'WMA',  d: 'Para equipos viejos con Windows.', c: 1 },
    aiff: { n: 'AIFF', d: 'Sin compresión, para programas de edición de Mac.' },
    aac:  { n: 'AAC',  d: 'El sonido de los videos, sin envoltorio. Para algunos equipos de auto.', c: 1, x: 1 },
    ac3:  { n: 'AC3',  d: 'Para cine en casa y DVD.', x: 1 },
    mp2:  { n: 'MP2',  d: 'Para radios y equipos de transmisión.', x: 1 },
    m4r:  { n: 'M4R',  d: 'Tono de llamada para iPhone. Tiene que durar menos de 40 segundos.', x: 1 }
  },
  video: {
    mp4:  { n: 'MP4',  d: 'Se ve en cualquier teléfono, tele o red social.', c: 1 },
    mkv:  { n: 'MKV',  d: 'Para la compu o la tele. Acepta casi cualquier video.', c: 1 },
    mov:  { n: 'MOV',  d: 'Para editar en iPhone o Mac.', c: 1 },
    webm: { n: 'WEBM', d: 'Liviano, para páginas web. Tarda bastante más.', c: 1 },
    avi:  { n: 'AVI',  d: 'Para estéreos, DVD y teles viejas.' },
    mpg:  { n: 'MPG',  d: 'Para reproductores de DVD.' },
    '3gp':{ n: '3GP',  d: 'Para celulares viejos. Achica la imagen.' },
    gif:  { n: 'GIF',  d: 'Animación sin sonido. Mejor si dura menos de 15 segundos.' },
    hevc: { n: 'H.265', ext: 'mp4', d: 'Un MP4 que pesa cerca de la mitad con la misma calidad. Tarda más y no lo abren los equipos viejos.', c: 1, x: 1 },
    m4v:  { n: 'M4V',  d: 'El MP4 de Apple, para iTunes y Apple TV.', c: 1, x: 1 },
    ts:   { n: 'TS',   d: 'Para teles, decodificadores y transmisiones.', c: 1, x: 1 },
    wmv:  { n: 'WMV',  d: 'Para Windows y presentaciones viejas.', x: 1 },
    flv:  { n: 'FLV',  d: 'Para programas de transmisión en vivo.', c: 1, x: 1 },
    vob:  { n: 'VOB',  d: 'Para armar un DVD.', x: 1 }
  }
};
const extDe = (clase, f) => FORMATOS[clase][f].ext || f;
const TAM_FORMA = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] };

function leerDatos(txt) {
  const r = { dur: 0, kbps: 0, video: null, audio: null };
  let m = /Duration: (\d+):(\d+):([\d.]+)/.exec(txt);
  if (m) r.dur = +m[1] * 3600 + +m[2] * 60 + +m[3];
  m = /bitrate: (\d+) kb\/s/.exec(txt); if (m) r.kbps = +m[1];
  m = /Input #0, ([^ ]+?),? from/.exec(txt); if (m) r.cont = m[1];
  const lineas = txt.split('\n');
  lineas.forEach((l, i) => {
    m = /Stream #0:\d+.*?: (Video|Audio): (\S+?),? (.*)/.exec(l);
    if (!m) return;
    if (m[1] === 'Audio') { if (!r.audio) r.audio = { codec: m[2].replace(/,$/, '') }; return; }
    if (/attached pic/.test(l)) { r.tapa = true; return; }
    if (r.video) return;
    const t = /[ ,](\d{2,5})x(\d{2,5})/.exec(l), f = /([\d.]+) fps/.exec(l);
    if (!t) return;
    const v = r.video = { codec: m[2].replace(/,$/, ''), w: +t[1], h: +t[2], fps: f ? +f[1] : 30, giro: 0,
      hdr: /smpte2084|arib-std-b67/.test(l), ocho: /yuvj?420p[ ,(]/.test(l), kbps: +(/, (\d+) kb\/s/.exec(l) || [])[1] || 0 };
    for (let j = i + 1; j < lineas.length && !/Stream #|At least one/.test(lineas[j]); j++) {
      const g = /rotation of (-?[\d.]+)/.exec(lineas[j]); if (g) v.giro = Math.round(+g[1]);
    }
    if (Math.abs(v.giro) % 180 === 90) [v.w, v.h] = [v.h, v.w];
  });
  return r;
}

const N = x => String(Math.round(x * 1000) / 1000);

function filtroAudio(o) {
  const f = [];
  if (o.ruido) f.push('highpass=f=70', 'afftdn=nr=16:nf=-30:tn=1');
  if (o.voz) f.push('highpass=f=90', 'equalizer=f=250:t=q:w=1:g=-2.5', 'equalizer=f=3200:t=q:w=1.1:g=4', 'acompressor=threshold=-21dB:ratio=3:attack=12:release=180:makeup=2');
  if (o.tono) f.push('rubberband=pitch=' + N(2 ** (o.tono / 12)));
  if (o.nivelar) f.push('loudnorm=I=-15:TP=-1.5:LRA=9', 'aresample=48000');
  if (o.vol !== 100) f.push('volume=' + N(o.vol / 100));
  if (o.vol > 100 || o.voz) f.push('alimiter=limit=0.95:level=disabled');
  return f;
}

// Cuántos kb/s entran para no pasar del peso elegido
function repartir(mb, dur, conVideo, kbpsOriginal) {
  const total = mb * 8000 * .955 / dur;
  if (!conVideo) return { a: Math.max(8, Math.min(320, Math.floor(total * .92))), poco: total < 24 };
  const a = total > 900 ? 128 : total > 380 ? 96 : total > 200 ? 64 : 40;
  let v = Math.floor(total - a - 6);
  if (kbpsOriginal) v = Math.min(v, Math.max(150, kbpsOriginal));
  v = Math.min(v, 12000);
  const lado = v > 2600 ? 1080 : v > 1100 ? 720 : v > 450 ? 480 : 360;
  return { a, v: Math.max(40, v), lado, poco: v < 110 };
}

function codecAudio(fmt, cal, kbps, video) {
  const t = { alta: 0, buena: 1, liviana: 2 }[cal] ?? 0;
  const k = kbps ? kbps + 'k' : null;
  switch (fmt) {
    case 'mp3': return ['-c:a', 'libmp3lame', '-b:a', k || ['320k', '192k', '128k'][t], '-id3v2_version', '3'];
    case 'm4a': return ['-c:a', 'aac', '-b:a', k || ['256k', '192k', '112k'][t], '-movflags', '+faststart'];
    case 'wav': return ['-c:a', 'pcm_s16le'];
    case 'aiff': return ['-c:a', 'pcm_s16be'];
    case 'flac': return ['-c:a', 'flac', '-sample_fmt', 's16'];
    case 'ogg': return k ? ['-c:a', 'libvorbis', '-b:a', k] : ['-c:a', 'libvorbis', '-q:a', ['8', '5', '2'][t]];
    case 'aac': return ['-c:a', 'aac', '-b:a', k || ['256k', '192k', '112k'][t], '-f', 'adts'];
    case 'm4r': return ['-c:a', 'aac', '-b:a', '192k', '-f', 'ipod'];
    case 'ac3': return ['-c:a', 'ac3', '-b:a', '384k', '-ar', '48000'];
    case 'mp2': return ['-c:a', 'mp2', '-b:a', '256k'];
    case 'opus': return ['-c:a', 'libopus', ...(k ? ['-vbr', 'constrained'] : []), '-b:a', k || ['160k', '96k', '40k'][t]];
    case 'wma': return ['-c:a', 'wmav2', '-b:a', (k && Math.max(24, Math.floor(kbps * .8)) + 'k') || ['192k', '160k', '96k'][t]];
    case 'webm': return ['-c:a', 'libopus', '-b:a', k || ['160k', '112k', '64k'][t]];
    case 'avi': return ['-c:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100'];
    case 'mpg': case 'vob': return ['-c:a', 'mp2', '-b:a', '224k', '-ar', '48000', '-ac', '2'];
    case 'wmv': return ['-c:a', 'wmav2', '-b:a', '160k'];
    case 'flv': return ['-c:a', 'aac', '-b:a', k || '160k', '-ar', '44100'];
    case '3gp': return ['-c:a', 'aac', '-b:a', '64k', '-ar', '32000', '-ac', '1'];
    default: return ['-c:a', 'aac', '-b:a', k || ['192k', '160k', '96k'][t]];
  }
}

// cal: original | alta | buena | liviana
function codecVideo(fmt, cal, kbps, quieto) {
  const t = { original: 0, alta: 1, buena: 2, liviana: 3 }[cal] ?? 1;
  const x264 = ['-c:v', 'libx264', '-preset', quieto ? 'faster' : 'veryfast', '-pix_fmt', 'yuv420p'];
  switch (fmt) {
    case 'webm': return ['-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-deadline', quieto ? 'realtime' : 'good', '-cpu-used', quieto ? '8' : '5', '-row-mt', '1', '-tile-columns', '2', '-threads', '8',
      ...(kbps ? ['-b:v', kbps + 'k', '-maxrate', Math.round(kbps * 1.2) + 'k', '-bufsize', kbps * 2 + 'k'] : ['-b:v', '0', '-crf', ['24', '28', '34', '42'][t]])];
    case 'avi': return ['-c:v', 'mpeg4', '-vtag', 'xvid', '-pix_fmt', 'yuv420p', '-q:v', ['2', '3', '5', '9'][t]];
    case 'hevc': return ['-c:v', 'libx265', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-tag:v', 'hvc1', '-x265-params', 'log-level=error',
      ...(kbps ? ['-b:v', kbps + 'k', '-maxrate', Math.round(kbps * 1.4) + 'k', '-bufsize', kbps * 2 + 'k'] : ['-crf', ['22', '24', '28', '32'][t]]), '-movflags', '+faststart'];
    case 'wmv': return ['-c:v', 'wmv2', '-pix_fmt', 'yuv420p', '-q:v', ['2', '3', '5', '9'][t]];
    case 'mpg': case 'vob': return ['-c:v', 'mpeg2video', '-pix_fmt', 'yuv420p', '-q:v', ['2', '3', '5', '9'][t], '-maxrate', '15000k', '-bufsize', '7000k'];
    case '3gp': return ['-c:v', 'libx264', '-preset', 'veryfast', '-profile:v', 'baseline', '-level', '3.0', '-pix_fmt', 'yuv420p', '-crf', ['22', '24', '27', '31'][t]];
    default: return [...x264, ...(kbps ? ['-b:v', kbps + 'k', '-maxrate', Math.round(kbps * 1.6) + 'k', '-bufsize', kbps * 3 + 'k']
      : ['-crf', ['18', '20', '24', '29'][t]]), ...(['mkv', 'ts', 'flv'].includes(fmt) ? [] : ['-movflags', '+faststart'])];
  }
}

// Codificar con el chip de video del teléfono: varias veces más rápido. chip: {h264:'alto'|'simple', hevc:...}, según lo que haya pasado la prueba
const conChip = fmt => fmt === 'hevc' ? 'hevc' : ['mp4', 'mkv', 'mov', 'm4v', 'ts', 'flv'].includes(fmt) ? 'h264' : '';
function codecChip(fmt, cal, q) { // q: {w, h, fps, modo, kbps: los del original, eraMejor: si el original usa un códec más nuevo}
  const c = conChip(fmt); if (!c || !q || !q.modo) return null;
  const t = { original: 0, alta: 1, buena: 2, liviana: 3 }[cal] ?? 1, fps = Math.min(60, q.fps || 30), k = Math.pow(q.w * q.h * fps / (1920 * 1080 * 30), .8) * (c === 'hevc' ? .62 : 1);
  let b = [15000, 10000, 5500, 2400][t] * k; if (q.kbps) b = Math.min(b, Math.max(500 * k, q.kbps * (q.eraMejor && c === 'h264' ? 1.7 : !q.eraMejor && c === 'hevc' ? .7 : 1.05) * [1.1, 1, .62, .32][t])); b = Math.max(180, Math.round(b));
  return ['-c:v', c + '_mediacodec', '-pix_fmt', 'nv12', '-b:v', b + 'k', '-g', String(Math.round(fps * 2)), ...(q.modo === 'alto' ? ['-profile:v', c === 'hevc' ? 'main' : 'high'] : []), ...(c === 'hevc' && !['mkv', 'ts'].includes(fmt) ? ['-tag:v', 'hvc1'] : []), ...(['mkv', 'ts', 'flv'].includes(fmt) ? [] : ['-movflags', '+faststart'])];
}

// El MKV necesita el encabezado del video antes de empezar, y el chip lo entrega recién con el primer cuadro: se pasa por un MP4
const pasosChip = (fmt, args) => fmt !== 'mkv' ? [args] : (m => [[...args.slice(0, -1), m], { prog: 'ffmpeg', peso: .05, args: ['-i', m, '-map', '0', '-c', 'copy', args[args.length - 1]] }])(args[args.length - 1].replace(/\.mkv$/, '_chip.mp4'));

const esMpg = f => f === 'mpg' || f === 'vob';
const fpsMpg = f => [24, 25, 30, 50, 60].reduce((a, b) => Math.abs(b - f) < Math.abs(a - f) ? b : a);

/* f: {datos, ruta, t0, t1}  o: opciones de la pantalla  s: ruta de salida  extra: {fondo, disco, chip, chipLee}
   Devuelve {intentos:[[paso,...],...]} o {error} o {aviso}. copia: la imagen no se toca. maximo: MB que no se pueden pasar */
function receta(f, o, s, extra) {
  const d = f.datos, fmt = o.fmt, recorte = f.t0 > 0 || f.t1 < d.dur;
  const largo = Math.max(.05, f.t1 - f.t0);
  const corte = recorte ? ['-ss', N(f.t0), '-t', N(largo)] : [];
  const comprime = o.peso && FORMATOS[o.clase][fmt].c;
  const af = filtroAudio(o);
  const base = ['-map_metadata', '0', '-sn', '-dn', '-max_muxing_queue_size', '4096'];

  if (o.clase === 'audio') {
    if (!d.audio) return { error: 'Este video no tiene sonido.' };
    const r = comprime ? repartir(o.peso, largo, false) : null;
    if (r && r.poco) return { error: `Dura demasiado para entrar en ${o.peso} MB. Recortalo o elegí más peso.` };
    const tapa = !!d.tapa && !d.video && ['mp3', 'm4a', 'flac'].includes(fmt);
    const args = conTapa => [...corte, '-i', f.ruta, '-map', '0:a:0', ...(conTapa ? ['-map', '0:v:0', '-c:v', 'copy', '-disposition:v:0', 'attached_pic'] : ['-vn']),
      ...base, ...(af.length ? ['-af', af.join(',')] : []), ...codecAudio(fmt, o.calA, r && Math.min(r.a, fmt === 'opus' ? 256 : 320)), s];
    return { largo, maximo: comprime ? o.peso : 0, intentos: tapa ? [[args(true)], [args(false)]] : [[args(false)]] };
  }

  // Audio a video: imagen fija + ondas
  if (!d.video) {
    if (!d.audio) return { error: 'No encuentro sonido ni imagen en este archivo.' };
    if (fmt === 'gif') return { error: 'Un audio no se puede pasar a GIF. Elegí otro formato.' };
    let [W, H] = TAM_FORMA[o.forma], kv = null, ka = null;
    if (comprime) {
      const r = repartir(o.peso, largo, true); if (r.poco) return { error: `Dura demasiado para entrar en ${o.peso} MB. Recortalo o elegí más peso.` };
      kv = Math.min(r.v, 4000); ka = r.a; const k = Math.min(1, r.lado / 1080); W = Math.round(W * k / 2) * 2; H = Math.round(H * k / 2) * 2;
    }
    if (fmt === '3gp') { W = Math.round(W / 6) * 2; H = Math.round(H / 6) * 2; }
    const zona = zonaOndas(o.forma, W, H), cols = PALETAS[o.paleta].ondas, A = af.length ? af.join(',') + ',' : '';
    const fps = esMpg(fmt) ? 25 : 30;
    let g;
    if (o.ondas) {
      const disco = o.estilo === 'disco', n = o.forma === '16:9' ? 56 : 34, z = disco ? { ...zona, h: Math.round(zona.h * .62 / 2) * 2, y: zona.y + Math.round(zona.h * .5) } : zona;
      const paso = Math.max(4, Math.round(z.w / n)), ancho = paso * n;
      const dib = o.estilo === 'onda'
        ? `showwaves=s=${z.w}x${z.h}:mode=cline:rate=${fps}:colors=0x${cols[0]}|0x${cols[1]}:scale=sqrt:draw=full,format=rgba`
        : `showfreqs=s=${n * 4}x${Math.round(z.h * 1.6)}:mode=bar:ascale=log:fscale=log:win_size=2048:rate=${fps}:averaging=3:colors=0x${cols[0]}|0x${cols[1]},format=rgba,crop=${n * 3}:${z.h}:${n / 2}:${Math.round(z.h * .1)},scale=${n}:${z.h}:flags=area,drawbox=x=0:y=ih-6:w=iw:h=6:c=0x${cols[0]}:t=fill:replace=1,scale=${ancho}:${z.h}:flags=neighbor,drawgrid=w=${paso}:h=0:t=${Math.max(2, Math.round(paso * .36))}:c=black@0:replace=1`;
      const x = Math.round((W - (o.estilo === 'onda' ? z.w : ancho)) / 2), D = zonaDisco(o.forma, W, H);
      g = `[1:a]${A}asplit=2[sa][q];[q]aformat=channel_layouts=mono,${dib}[on];[0:v]scale=${W}:${H},format=rgba[fo];` +
        (disco ? `[2:v]scale=${D.d}:${D.d},format=rgba,rotate=a=2*PI*t/7:c=none:bilinear=1[di];[fo][di]overlay=${D.x}:${D.y}:format=auto[f2];[f2]` : '[fo]') + `[on]overlay=${x}:${z.y}:format=auto,format=yuv420p[sv]`;
    } else g = `[1:a]${A}anull[sa];[0:v]scale=${W}:${H},format=yuv420p[sv]`;
    const armar = cv => [ '-loop', '1', '-framerate', String(fps), '-i', extra.fondo, ...corte, '-i', f.ruta, ...(o.ondas && o.estilo === 'disco' ? ['-loop', '1', '-framerate', String(fps), '-i', extra.disco || 'x'] : []), '-filter_complex', g,
      '-map', '[sv]', '-map', '[sa]', ...cv, ...codecAudio(fmt, 'alta', ka, true), '-r', String(fps), '-t', N(largo), ...base, s ];
    const ch = comprime || !o.ondas ? null : codecChip(fmt, o.calV === 'original' || o.calV === 'alta' ? 'buena' : o.calV, { w: W, h: H, fps, modo: extra.chip });
    return { largo, maximo: comprime ? o.peso : 0, borrar: ch && fmt === 'mkv' ? s.replace(/\.mkv$/, '_chip.mp4') : '', intentos: [...(ch ? [pasosChip(fmt, armar(ch))] : []), [armar(codecVideo(fmt, o.calV === 'original' ? 'alta' : o.calV, kv, fmt === 'webm' || !o.ondas))]] };
  }

  // Video a video
  const v = d.video, lado = Math.min(v.w, v.h);
  let obj = o.tam === 'igual' ? lado : +o.tam, r = null;
  if (comprime) {
    r = repartir(o.peso, largo, true, d.kbps);
    if (r.poco) return { error: `Dura demasiado para entrar en ${o.peso} MB. Recortalo o elegí más peso.` };
    obj = Math.min(lado, r.lado);
  }
  if (fmt === '3gp') obj = Math.min(obj, 360);
  if (esMpg(fmt)) obj = Math.min(obj, 1080);
  const vf = [];
  if (fmt === 'gif') {
    const g = Math.min(lado, o.tam === 'igual' ? 480 : Math.min(720, +o.tam));
    const e = `fps=${v.fps < 12 ? N(v.fps) : 12},` + (v.w <= v.h ? `scale=${g}:-2:flags=lanczos` : `scale=-2:${g}:flags=lanczos`);
    const pal = s.replace(/\.gif$/, '_paleta.png');
    return { largo, aviso: largo > 30 ? 'Un GIF tan largo va a pesar muchísimo. Conviene recortarlo.' : '', borrar: pal,
      intentos: [[[...corte, '-i', f.ruta, '-map', '0:v:0', '-vf', e + ',palettegen=stats_mode=diff', '-update', '1', '-frames:v', '1', pal],
        [...corte, '-i', f.ruta, '-i', pal, '-lavfi', `[0:v:0]${e}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-an', '-loop', '0', s]]] };
  }
  if (obj !== lado) { const e = obj > lado ? ':flags=lanczos' : ''; vf.push(v.w <= v.h ? `scale=${Math.floor(obj / 2) * 2}:-2${e}` : `scale=-2:${Math.floor(obj / 2) * 2}${e}`); }
  else vf.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');
  if (v.hdr) vf.push('zscale=t=linear:npl=203', 'format=gbrpf32le', 'zscale=p=bt709', 'tonemap=hable:desat=0', 'zscale=t=bt709:m=bt709:r=tv');
  vf.push('format=yuv420p');
  const col = v.hdr ? ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'] : [];
  const mapa = ['-map', '0:v:0', ...(d.audio ? ['-map', '0:a:0'] : [])];
  const son = d.audio ? [...(af.length ? ['-af', af.join(',')] : []), ...codecAudio(fmt, o.calV === 'original' ? 'alta' : o.calV, r && r.a, true)] : ['-an'];
  const ent = [...corte, '-i', f.ruta, ...mapa];
  const ritmo = esMpg(fmt) ? ['-r', String(fpsMpg(v.fps))] : fmt === '3gp' ? ['-r', '30'] : [];
  const comun = [...ent, '-vf', vf.join(','), ...ritmo, ...col];
  const intentos = []; let copia = false;

  if (comprime && fmt !== 'webm' && fmt !== 'hevc') { // dos pasadas para clavar el peso
    const reg = s + '_pase', cv = codecVideo(fmt, o.calV, r.v);
    intentos.push([[...comun, ...cv.filter((x, i) => x !== '-movflags' && x !== '+faststart'), '-an', '-pass', '1', '-passlogfile', reg, '-f', 'null', '-'],
      [...comun, ...cv, ...son, '-pass', '2', '-passlogfile', reg, ...base, s]]);
  } else {
    // Si el video ya sirve tal cual, se copia sin tocarlo: segundos y sin pérdida
    const copiaV = o.calV === 'original' && !comprime && !recorte && obj === lado && !v.giro &&
      ((v.codec === 'h264' && v.ocho && ['mp4', 'mov', 'mkv', 'm4v', 'ts', 'flv'].includes(fmt)) || (['vp9', 'vp8', 'av1'].includes(v.codec) && ['mkv', 'webm'].includes(fmt)));
    if (copiaV) {
      copia = true;
      const ca = !d.audio ? ['-an'] : !af.length && ((d.audio.codec === 'aac' && fmt !== 'webm') || (['opus', 'vorbis'].includes(d.audio.codec) && ['mkv', 'webm'].includes(fmt))) ? ['-c:a', 'copy'] : son;
      intentos.push([[...ent, '-c:v', 'copy', ...ca, ...base, ...(['mp4', 'mov', 'm4v'].includes(fmt) ? ['-movflags', '+faststart'] : []), s]]);
    }
    // Con el chip del teléfono; si falla, queda el camino de siempre
    const [cw, ch2] = [v.w * obj / lado, v.h * obj / lado].map(x => Math.floor(x / 2) * 2), ch = comprime ? null : codecChip(fmt, o.calV, { w: cw, h: ch2, fps: v.fps, modo: extra && extra.chip, kbps: (v.kbps || (d.kbps ? Math.max(100, d.kbps - 128) : 0)) * Math.pow(Math.min(1, obj / lado), 1.5), eraMejor: ['hevc', 'vp9', 'av1'].includes(v.codec) });
    if (ch) { const cv = [...comun, ...ch, ...son, ...base, s]; if (extra.chipLee) intentos.push(pasosChip(fmt, ['-c:v', extra.chipLee, ...cv])); intentos.push(pasosChip(fmt, cv)); }
    intentos.push([[...comun, ...codecVideo(fmt, o.calV, r && r.v), ...son, ...base, s]]);
  }
  return { largo, copia, maximo: comprime ? o.peso : 0, intentos, aviso: obj > lado ? 'Agrandar no suma detalle: el archivo pesa más y se ve igual. Sirve para subirlo a YouTube.' : '', borrar: comprime && fmt !== 'webm' && fmt !== 'hevc' ? s + '_pase-0.log' : fmt === 'mkv' ? s.replace(/\.mkv$/, '_chip.mp4') : '' };
}

function zonaOndas(forma, W, H) {
  if (forma === '16:9') return { w: Math.round(W * .74 / 2) * 2, h: Math.round(H * .27 / 2) * 2, y: Math.round(H * .60) };
  if (forma === '9:16') return { w: Math.round(W * .82 / 2) * 2, h: Math.round(H * .15 / 2) * 2, y: Math.round(H * .56) };
  return { w: Math.round(W * .82 / 2) * 2, h: Math.round(H * .25 / 2) * 2, y: Math.round(H * .60) };
}
// Dónde va el disco que gira y qué tamaño tiene
function zonaDisco(forma, W, H) {
  const d = Math.round(Math.min(W, H) * (forma === '16:9' ? .46 : forma === '9:16' ? .72 : .50) / 2) * 2;
  return { d, x: Math.round((W - d) / 2), y: Math.round(H * (forma === '16:9' ? .235 : forma === '9:16' ? .22 : .215)) };
}
if (typeof module !== 'undefined') module.exports = { leerDatos, receta, FORMATOS, repartir, zonaOndas };
