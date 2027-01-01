// Fondos del editor: reemplazan la imagen del video (el paisaje de un himno, por ejemplo) y dejan el sonido y la letra.
const GRADS = [['#0f2027', '#2c5364'], ['#1b2a6b', '#5a8fd8'], ['#134e5e', '#71b280'], ['#41295a', '#a04a8c'], ['#7a2a4a', '#e08a5b'], ['#5b3a1e', '#d9a441'], ['#232526', '#5b6166'], ['#f3e7d3', '#cfd9df']];
const LISOS = ['#000000', '#ffffff', '#0b2a4a', '#0f3d2e', '#4a1230', '#3a2a12'];
const nuevoFondo = x => ({ l: [x], osc: x.a || x.m ? 30 : 0, des: 0, cada: 'estrofa' });

function pintarFijo(x, W, H, f) { // un fondo que no se mueve, a cualquier tamaño
  if (f.t === 'color') { x.fillStyle = f.c; x.fillRect(0, 0, W, H); }
  else if (f.t === 'grad') { const g = x.createLinearGradient(0, 0, W * .35, H); g.addColorStop(0, GRADS[f.g][0]); g.addColorStop(1, GRADS[f.g][1]); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  else if (f.t === 'aurora') { const c = auroraEn(W, H, { paleta: f.p, alto: .78, suelo: .2 }); if (c) x.drawImage(c, 0, 0); else { x.fillStyle = '#0a1a30'; x.fillRect(0, 0, W, H); } }
  else if (f.a && E.logos[f.a]) cubrir(x, E.logos[f.a], 0, 0, W, H); else { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); }
}
function fondoFijo(f, W, H, F) { // con el desenfoque y el oscurecido ya puestos
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H; pintarFijo(x, W, H, f);
  if (F.des && f.a) { const d = document.createElement('canvas'), y = d.getContext('2d'), r = F.des / 100 * Math.min(W, H) * .06; d.width = W; d.height = H; y.filter = `blur(${r}px)`; y.drawImage(c, -r * 2, -r * 2, W + r * 4, H + r * 4); y.filter = 'none'; x.drawImage(d, 0, 0); }
  if (F.osc) { x.fillStyle = `rgba(0,0,0,${F.osc / 100})`; x.fillRect(0, 0, W, H); } return c;
}

// ---------- vista en vivo ----------
const vf = $('vidf'); let fijos = {}; // fondos ya preparados para el tamaño actual
function fijoDe(f) { const c = $('esc-nuevo'), k = [JSON.stringify(f), c.width, c.height, E.pr.fondo.osc, E.pr.fondo.des, f.a && E.logos[f.a] ? 1 : 0].join(); if (!fijos[k]) { const n = Object.keys(fijos); if (n.length > 14) delete fijos[n[0]]; fijos[k] = fondoFijo(f, c.width, c.height, E.pr.fondo); } return fijos[k]; }
function pintarVideoFondo(x, W, H, F) {
  const w = vf.videoWidth, h = vf.videoHeight; if (vf.readyState < 2 || !w) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); return false; } const k = Math.max(W / w, H / h);
  if (F.des) { const c = pintarVideoFondo.c = pintarVideoFondo.c || document.createElement('canvas'), q = Math.max(12, 90 - F.des * .7); c.width = q; c.height = Math.round(q * H / W); c.getContext('2d').drawImage(vf, (c.width - w * k * q / W) / 2, (c.height - h * k * q / W) / 2, w * k * q / W, h * k * q / W); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H); }
  else x.drawImage(vf, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
  if (F.osc) { x.fillStyle = `rgba(0,0,0,${F.osc / 100})`; x.fillRect(0, 0, W, H); } return true;
}
let fondoVisto = '';
function verFondo(ya) { // dibuja el fondo del instante E.t; solo trabaja cuando algo cambió
  const c = $('esc-nuevo'), F = E && E.pr.fondo; c.hidden = !F; if (!F) { if (vf.de) { vf.pause(); vf.removeAttribute('src'); vf.load(); vf.de = null; } return; }
  const k = Math.min(1.5, devicePixelRatio || 1), W = Math.max(2, Math.round(SW * k)), H = Math.max(2, Math.round(SH * k)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; fijos = {}; ya = true; }
  const tr = tramosFondo(E.pr); let i = tr.findIndex(t => E.t < t.b); if (i < 0) i = tr.length - 1; const t = tr[i], f = F.l[t.i], ant = i && E.t < t.a + CAMBIO ? tr[i - 1] : null, mez = ant ? (E.t - t.a) / CAMBIO : 1;
  if (f.m) { const m = E.medios[f.m], u = m && m.vista; if (u && vf.de !== u) { vf.de = u; vf.src = u; vf.loop = true; vf.muted = true; } const d = m ? m.datos.dur : 1, q = (E.t - t.a) % d; if (E.suena) { if (vf.paused) vf.play().catch(() => { }); if (Math.abs(vf.currentTime - q) > .6 && Math.abs(vf.currentTime - q) < d - .6 && !vf.seeking) vf.currentTime = q; } else { if (!vf.paused) vf.pause(); if (Math.abs(vf.currentTime - q) > .08 && !vf.seeking) vf.currentTime = q; } } else if (!vf.paused) vf.pause();
  const clave = f.m ? '' : [JSON.stringify(f), mez < 1 ? mez.toFixed(2) : 1, F.osc, F.des, f.a && E.logos[f.a] ? 1 : 0].join(); if (clave && clave === fondoVisto && !ya) return; fondoVisto = clave;
  const x = c.getContext('2d'); if (ant) { const g = F.l[ant.i]; if (g.m) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); } else x.drawImage(fijoDe(g), 0, 0); x.globalAlpha = Math.max(0, Math.min(1, mez)); }
  if (f.m) pintarVideoFondo(x, W, H, F); else x.drawImage(fijoDe(f), 0, 0); x.globalAlpha = 1;
}
vf.addEventListener('seeked', () => { if (E && E.pr.fondo) verFondo(true); }); // Un video que nunca arrancó puede no tener ningún cuadro para dibujar, aunque avise que está listo: se lo hace andar un instante, sin sonido
vf.addEventListener('loadeddata', () => { const u = vf.de, otra = () => { if (E && E.pr.fondo && !E.suena && vf.de === u) verFondo(true); }; otra(); if (E && !E.suena) vf.play().then(() => { if (E && !E.suena && vf.de === u) { vf.pause(); vf.currentTime = Math.max(0, vf.currentTime - .001); } }).catch(() => { }); for (const ms of [120, 350, 900]) setTimeout(otra, ms); });

// ---------- elegir ----------
const mismoFondo = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const muestraFondo = f => f.t === 'color' ? `background:${f.c}` : f.t === 'grad' ? `background:linear-gradient(160deg,${GRADS[f.g].join(',')})` : f.t === 'aurora' ? `background:linear-gradient(200deg,${PALETAS[f.p].colores.map(x => `rgb(${x.map(y => Math.round(y * 225))})`).join(',')} 62%,${TEMAS[f.p].noche})` : f.a ? `background-image:url(${imagenProy(f.a)})` : `background-image:url(${(E.medios[f.m] || {}).mini || ''})`;
const LISTOS = () => [...Object.keys(PALETAS).map(p => ({ t: 'aurora', p })), ...GRADS.map((_, g) => ({ t: 'grad', g })), ...LISOS.map(c => ({ t: 'color', c }))];
function panelFondo() {
  const F = E.pr.fondo, uno = F && F.l.length === 1 ? F.l[0] : null, hay = E.pr.partes.some(p => E.medios[p.m].datos.video), varios = !!(E.varios || F && F.l.length > 1);
  return cabezaP('Fondo', !!F) + `<div class="tapas">${hay ? `<button data-fo="no" aria-pressed="${!F}"><span class="tapa" style="${tiraDe()}"></span>El original</button>` : ''}<button data-fo="foto"><span class="tapa mas">${svg(HERR.capas[1], 26)}</span>Mi foto</button><button data-fo="video"><span class="tapa mas">${svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10.5 9.5 4.5 2.5-4.5 2.5z"/>', 26)}</span>Mi video</button><button data-fo="negro" aria-pressed="${!!uno && uno.c === '#000000'}"><span class="tapa" style="background:#000"></span>Sin fondo</button>${LISTOS().filter(f => f.c !== '#000000').map((f, i) => `<button data-fo="${esc(JSON.stringify(f))}" aria-label="Fondo ${i + 1}" aria-pressed="${!!F && F.l.some(x => mismoFondo(x, f))}"><span class="tapa" style="${muestraFondo(f)}"></span></button>`).join('')}</div>`
    + llave('f-varios', 'Usar varios fondos', 'Van cambiando a lo largo del himno.', varios)
    + (varios && F ? `<div class="enuso">${F.l.map((f, i) => `<button data-fq="${i}" aria-label="Quitar el fondo ${i + 1}" style="${muestraFondo(f).replace(/"/g, "'")}">${IC.x}</button>`).join('')}<span class="nota">${F.l.length > 1 ? 'Tocá uno para quitarlo.' : 'Tocá otro de arriba para sumarlo.'}</span></div>` + (F.l.length > 1 ? grupo('f-cada', [['estrofa', 'Con cada estrofa'], ['parejo', 'Repartidos parejo']], E.pr.letra ? F.cada : 'parejo') : '') : '')
    + (F ? barra('p-fo', 'Oscurecer', 0, 85, 5, F.osc, pc) + (F.l.some(x => x.a || x.m) ? barra('p-fd', 'Desenfocar', 0, 100, 5, F.des, pc) : '') : hay ? '<p class="nota" style="margin-top:12px">El sonido del video se mantiene. Cambia solo la imagen.</p>' : '');
}
const tiraDe = () => { const m = E.medios[E.pr.partes[0].m]; return m.mini ? `background-image:url(${m.mini})` : 'background:#10243c'; };
function alPanelFondo() { const F = E.pr.fondo; if (!F) return; deslizar('p-fo', pc, v => { F.osc = v; verFondo(true); }); if ($('p-fd')) deslizar('p-fd', pc, v => { F.des = v; verFondo(true); }); }
function ponerFondo(f) {
  const varios = E.varios || E.pr.fondo && E.pr.fondo.l.length > 1;
  cambiar(pr => { if (!f) pr.fondo = null; else if (!pr.fondo) pr.fondo = nuevoFondo(f); else if (varios) { if (!pr.fondo.l.some(x => mismoFondo(x, f))) pr.fondo.l.push(f); } else { const antes = pr.fondo; pr.fondo = { ...nuevoFondo(f), des: antes.des, osc: !!(antes.l[0].a || antes.l[0].m) === !!(f.a || f.m) ? antes.osc : nuevoFondo(f).osc }; } });
  fondoVisto = ''; escena(); if (E.panel === 'fondo') { const y = $('panel-ed').scrollTop, t = $('panel-ed').querySelector('.tapas'), x = t ? t.scrollLeft : 0; abrirPanel('fondo'); $('panel-ed').scrollTop = y; $('panel-ed').querySelector('.tapas').scrollLeft = x; }
}
function tocarFondo(b) {
  const v = b.dataset.fo; if (b.dataset.fq) { const i = +b.dataset.fq; return cambiarFondoLista(l => l.splice(i, 1)); }
  if (v === 'no') { E.varios = false; return ponerFondo(null); } if (v === 'negro') return ponerFondo({ t: 'color', c: '#000000' });
  if (v === 'foto') return pedirImagen('fondoed', (im, d) => { if (!E) return; tomarImagen(im, d); ponerFondo({ a: d.archivo }); });
  if (v === 'video') return pedir('uno', 'fondoed', (f, q) => { if (!E || q === 'cambio') return; if (q === 'nuevo') return preparando('Cargando el fondo'); if (!f.datos || !f.datos.video) { preparando(''); return cartel(f.error || 'Ese archivo no tiene imagen'); } adoptar(f); E.medios[f.id] = f; ponerFondo({ m: f.id }); hacerVisible(f).then(() => { preparando(''); if (E) { fondoVisto = ''; verFondo(true); if (E.panel === 'fondo') abrirPanel('fondo'); } }); });
  ponerFondo(JSON.parse(v));
}
function cambiarFondoLista(fn) { cambiar(pr => { fn(pr.fondo.l); if (!pr.fondo.l.length) pr.fondo = null; }); fondoVisto = ''; escena(); abrirPanel('fondo'); }
const tomarImagen = (im, d) => { E.logos[d.archivo] = im; E.imagenes.push(d.archivo); A.aProyecto(d.archivo, E.id); };

// Lo que necesita la exportación: los fondos fijos ya dibujados al tamaño final
function fondosPara(pr, W, H, id, limpiar) { return (pr.fondo ? pr.fondo.l : []).map((f, i) => { if (f.m) return { m: f.m }; const n = `fondo${i}_${id}.jpg`; limpiar.push(n); return { ruta: A.escribirB64(n, fondoFijo(f, W, H, pr.fondo).toDataURL('image/jpeg', .95).split(',')[1]) }; }); }
