// La Noche dorada: estrellas y fuegos artificiales suaves, para el aspecto de inicio de año y para el saludo.
// Todo sale del tiempo y de una semilla: el mismo instante se dibuja siempre igual, en la pantalla y en el video.
const OROS = ['#ffe4a6', '#f6cb6c', '#fff8e4', '#e8a648'], AZULES = ['#bcd2ff', '#7fa8ff', '#ffffff', '#ffe4a6'];
const azar = n => { let s = (n * 48271 + 11) % 2147483647 || 1; for (let i = 0; i < 3; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; };
// o: {s: semilla, x, y: dónde estalla (0 a 1), r: alcance en píxeles, c: colores, dura}. t: segundos desde que sale
const SUBE = .9;
function cohete(x, W, H, t, o) {
  if (t < 0 || t > SUBE + o.dura) return false; const q = azar(o.s), X = o.x * W, Y = o.y * H; x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
  if (t < SUBE) { // la chispa que sube
    const sale = H * 1.02, des = (q() - .5) * W * .12, en = p => { const e = 1 - (1 - p) ** 2.2; return [X + des * (1 - e), sale + (Y - sale) * e]; }, p = t / SUBE; x.strokeStyle = o.c[0];
    for (let i = 0; i < 7; i++) { const a = en(Math.max(0, p - i * .018)), b = en(Math.max(0, p - (i + 1) * .018)); x.globalAlpha = (1 - i / 7) * .7 * (1 - p * .5); x.lineWidth = o.r * .016; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } x.restore(); return true;
  }
  const u = (t - SUBE) / o.dura, n = 84, abre = v => 1 - Math.exp(-3.6 * Math.max(0, v)), brillo = Math.max(0, 1 - u * 7); q();
  if (brillo > 0) { const g = x.createRadialGradient(X, Y, 0, X, Y, o.r * .6); g.addColorStop(0, 'rgba(255,240,205,.95)'); g.addColorStop(.25, 'rgba(255,214,130,.34)'); g.addColorStop(1, 'rgba(255,190,90,0)'); x.globalAlpha = brillo; x.fillStyle = g; x.beginPath(); x.arc(X, Y, o.r * .6, 0, 7); x.fill(); }
  x.globalCompositeOperation = 'source-over'; /* sumada al azul, la chispa dorada se vería blanca */
  for (let i = 0; i < n; i++) { // cada rayita es una chispa, con la estela que deja
    const dos = i % 3 === 0, an = i / n * 6.2832 + (q() - .5) * .16, lar = (dos ? .56 : 1) * (.86 + q() * .2), vive = .72 + q() * .28, tit = q() * 6.28, col = o.c[Math.floor(q() * o.c.length)], v = u / vive; if (v >= 1) continue;
    const en = z => { const d = abre(z) * lar * o.r; return [X + Math.cos(an) * d, Y + Math.sin(an) * d * .96 + o.r * .34 * z * z]; }, a = en(v), b = en(Math.max(0, v - .07 - .07 * (1 - v)));
    x.globalAlpha = (1 - v) ** 1.25 * (v > .45 ? .62 + .38 * Math.sin(tit + t * 21) : 1); x.strokeStyle = col; x.lineWidth = o.r * (dos ? .010 : .013); x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(a[0], a[1]); x.stroke(); x.fillStyle = '#fffdf2'; x.beginPath(); x.arc(a[0], a[1], o.r * .0095, 0, 7); x.fill();
  }
  x.restore(); return true;
}
function estrellas(x, W, H, t, hasta = .7, n = 90) {
  const q = azar(77), k = Math.min(W, H) / 400; x.save(); for (let i = 0; i < n; i++) { const X = q() * W, Y = q() ** 1.3 * H * hasta, r = (.45 + q() ** 4 * 1.1) * k, f = q() * 6.28; x.globalAlpha = (.28 + .5 * q()) * (1 - Y / H / hasta * .7) * (.8 + .2 * Math.sin(f + t * 1.3)); x.fillStyle = q() > .7 ? '#ffe9bd' : '#e6eeff'; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); } x.restore();
}
// El año, en oro: claro arriba, un corte a media altura como el metal pulido, y un filo fino adentro
function numeroOro(x, t, cx, cy, tam) {
  x.save(); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `900 ${tam}px Titulos,sans-serif`; try { x.letterSpacing = `${-tam * .035}px`; } catch (e) { } const al = x.measureText('2').actualBoundingBoxAscent, y = cy + al / 2, g = x.createLinearGradient(0, y - al, 0, y);
  for (const [p, c] of [[0, '#fff4d3'], [.3, '#ffdf96'], [.52, '#efb650'], [.54, '#c98a2e'], [.78, '#eab85c'], [1, '#ffe7ac']]) g.addColorStop(p, c);
  x.shadowColor = 'rgba(3,6,22,.75)'; x.shadowBlur = tam * .09; x.shadowOffsetY = tam * .03; x.fillStyle = g; x.fillText(t, cx, y); x.shadowColor = 'transparent';
  x.globalCompositeOperation = 'source-atop'; x.strokeStyle = 'rgba(255,251,236,.55)'; x.lineWidth = tam * .012; x.strokeText(t, cx, y); x.restore();
}

// ---------- el aspecto en la app ----------
const TEMPORADA = ['2026-12-26', '2027-01-31'], enTemporada = () => { const d = new Date(), h = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return h >= TEMPORADA[0] && h <= TEMPORADA[1]; };
let noche = [], nocheSig = 0, nocheN = 1, nocheQuieta = false;
function medirNoche() { const c = $('fuegos'), k = Math.min(2, devicePixelRatio || 1) * .75; c.width = Math.round(innerWidth * k); c.height = Math.round(innerHeight * k); nocheQuieta = false; }
const conNoche = () => tema === 'anio' && PESTANAS.includes(vista);
function cuadroNoche(ms) { // la llama el cielo, unas treinta veces por segundo
  const c = $('fuegos'), si = conNoche(); if (c.hidden === si) { c.hidden = !si; nocheQuieta = false; if (si && vista === 'inicio') nocheSig = Math.min(nocheSig, ms + 500); } if (!si) return;
  if (ms > nocheSig) { // de vez en cuando sale uno, o dos juntos
    const q = azar(nocheN * 7 + 3), varios = nocheN === 1 ? 3 : q() < .3 ? 2 : 1; for (let i = 0; i < varios; i++) noche.push({ de: ms + i * 420, s: nocheN * 31 + i * 7, x: .14 + q() * .72, y: vista === 'inicio' ? .07 + q() * .2 : .05 + q() * .13, r: c.width * (.17 + q() * .13), c: q() < .7 ? OROS : AZULES, dura: 2.1 + q() * .6 }); nocheN++; nocheSig = ms + 5200 + q() * 5200;
  }
  if (!noche.length && nocheQuieta) return; const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); estrellas(x, c.width, c.height, ms / 1000, .62); noche = noche.filter(o => ms < o.de || cohete(x, c.width, c.height, (ms - o.de) / 1000, o)); nocheQuieta = !noche.length;
}
function nocheFija() { const c = $('fuegos'); c.hidden = !conNoche(); if (c.hidden) return; const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); estrellas(x, c.width, c.height, 3, .62); }
function verAnio() { // el número grande del inicio
  const si = tema === 'anio', c = $('anio'); $('inicio').classList.toggle('fiesta', si); c.hidden = !si; $('ir-saludo').hidden = !enTemporada(); if (!si) return;
  letras().then(() => { const k = Math.min(3, devicePixelRatio || 1), W = Math.min(innerWidth - 36, 420), t = W * .34; c.width = W * k; c.height = t * .92 * k; c.style.width = W + 'px'; c.style.height = t * .92 + 'px'; const x = c.getContext('2d'); x.scale(k, k); numeroOro(x, '2027', W / 2, t * .46, t); });
}
medirNoche(); addEventListener('resize', () => { medirNoche(); verAnio(); });
// Al empezar el año la app se viste sola, y en febrero vuelve al color que tenías. Si elegís uno a mano, queda ese.
function temaDelAnio() {
  const t = guardado('tema', 'boreal'), p = guardado('temaAntes', null); if (enTemporada()) { if (p === null) { guardar('temaAntes', t); return 'anio'; } } else if (t === 'anio' && p && p !== 'mio') { guardar('temaAntes', 'mio'); return p; } return t;
}
