// Filtros, efectos y transiciones. La vista usa filtros del navegador y el video final los de FFmpeg, con las mismas cuentas.
// Cada filtro es una matriz: cuánto rojo, verde y azul de la imagen va en cada color, y un corrimiento (de 0 a 1)
const FILTROS = {
  no: ['Sin filtro'],
  cine: ['Cine', [1.16, .03, -.1, -.012, -.02, .97, .08, -.012, -.08, .17, .84, .02]],
  dorado: ['Dorado', [1.14, .06, 0, .015, .03, 1.02, 0, .006, 0, -.02, .8, 0]],
  calido: ['Cálido', [1.1, .02, 0, .01, 0, 1.01, 0, 0, 0, 0, .86, -.005]],
  frio: ['Frío', [.9, 0, .02, -.005, 0, 1, .02, 0, 0, .03, 1.12, .012]],
  antiguo: ['Antiguo', [.56, .42, .1, .05, .26, .62, .1, .038, .2, .38, .32, .03]],
  suave: ['Suave', [.86, .05, .03, .075, .03, .87, .03, .075, .03, .05, .87, .085]],
  drama: ['Dramático', [1.2, .07, .02, -.13, .09, 1.18, .02, -.13, .09, .07, 1.13, -.125]],
  bosque: ['Verde', [.94, .03, -.02, -.01, .02, 1.1, .02, .004, -.02, .08, .88, .012]],
  noche: ['Noche', [.6, .06, .04, -.02, .02, .7, .06, -.005, .04, .1, .92, .045]],
  plata: ['Plata', [.36, .72, .14, -.1, .36, .72, .14, -.1, .37, .73, .15, -.09]]
};
const SIN = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], fx0 = () => ({ k: 'no', f: 100, nit: 0, des: 0, bor: 0 });
const matrizDe = (k, f = 100) => FILTROS[k] && FILTROS[k][1] ? SIN.map((v, i) => +(v + (FILTROS[k][1][i] - v) * f / 100).toFixed(4)) : null;
const enSvg = m => [0, 4, 8].map(i => `${m[i]} ${m[i + 1]} ${m[i + 2]} 0 ${m[i + 3]}`).join(' ') + ' 0 0 0 1 0';
{ const s = document.createElement('div'); s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; s.innerHTML = `<svg width="0" height="0" aria-hidden="true"><filter id="fx-ya" color-interpolation-filters="sRGB"><feColorMatrix id="fx-m" type="matrix" values="${enSvg(SIN)}"/></filter><filter id="fx-nit" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feConvolveMatrix id="fx-c" order="3" preserveAlpha="true" edgeMode="duplicate" kernelMatrix="0 0 0 0 1 0 0 0 0"/></filter></svg>`; document.body.appendChild(s); }
let fxPuesto = '';
function cssEfectos(pr) { // lo que se le pone a la imagen en la vista
  const f = pr.fx, m = matrizDe(f.k, f.f), k = JSON.stringify([m, f.nit]), r = []; if (k !== fxPuesto) { fxPuesto = k; if (m) $('fx-m').setAttribute('values', enSvg(m)); const a = f.nit / 100 * .55; $('fx-c').setAttribute('kernelMatrix', `0 ${-a} 0 ${-a} ${1 + 4 * a} ${-a} 0 ${-a} 0`); }
  if (colorLut(pr.color)) r.push(cssColor(pr.color)); if (m) r.push('url(#fx-ya)'); if (f.des) r.push(`blur(${(f.des / 100 * Math.min(SW, SH) * .03).toFixed(2)}px)`); if (f.nit) r.push('url(#fx-nit)'); return r.join(' ');
}
function ffEfectos(pr, W, H) { // lo mismo, para FFmpeg
  const f = pr.fx, m = f && matrizDe(f.k, f.f), r = [colorLut(pr.color)]; if (!f) return r.filter(Boolean);
  if (m) r.push('format=rgba', `colorchannelmixer=rr=${m[0]}:rg=${m[1]}:rb=${m[2]}:ra=${m[3]}:gr=${m[4]}:gg=${m[5]}:gb=${m[6]}:ga=${m[7]}:br=${m[8]}:bg=${m[9]}:bb=${m[10]}:ba=${m[11]}`, 'format=yuv420p');
  if (f.des) r.push(`gblur=sigma=${N(f.des / 100 * Math.min(W, H) * .03)}`); if (f.nit) r.push(`unsharp=5:5:${N(f.nit / 100 * 1.6)}:5:5:0`); return r.filter(Boolean);
}
function pintarBordes(x, W, H, v) { // bordes oscuros
  const g = x.createRadialGradient(0, 0, .42, 0, 0, 1), a = v / 100 * .88; g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.45, `rgba(0,0,0,${a * .22})`); g.addColorStop(.75, `rgba(0,0,0,${a * .62})`); g.addColorStop(1, `rgba(0,0,0,${a})`);
  x.save(); x.translate(W / 2, H / 2); x.scale(W / 2 * 1.36, H / 2 * 1.36); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
}
// Las muestras se dibujan una vez, con las mismas cuentas: tener once filtros en vivo a la vez es mucho para el teléfono
let minisFx = { de: '', v: {} };
async function hacerMinisFx() {
  const p = E.pr, f = p.fondo && p.fondo.l[0], m = E.medios[f ? f.m : p.partes[0].m], de = f ? JSON.stringify(f) + (f.m ? !!m.mini : '') : m.id + !!m.mini; if (minisFx.de === de) return; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 126; c.height = 100;
  if (f && !f.m) pintarFijo(x, 126, 100, f); else { const im = m.mini && await imagenDe(m.mini); if (im) cubrir(x, im, 0, 0, 126, 100); else { x.fillStyle = '#5a86b0'; x.fillRect(0, 0, 126, 100); } }
  const a = x.getImageData(0, 0, 126, 100), v = {}; for (const k in FILTROS) { const q = matrizDe(k), o = new ImageData(126, 100), d = a.data, e = o.data; for (let i = 0; i < d.length; i += 4) { for (let j = 0; j < 3; j++) e[i + j] = q ? d[i] * q[j * 4] + d[i + 1] * q[j * 4 + 1] + d[i + 2] * q[j * 4 + 2] + 255 * q[j * 4 + 3] : d[i + j]; e[i + 3] = 255; } x.putImageData(o, 0, 0); v[k] = c.toDataURL('image/jpeg', .85); } minisFx = { de, v };
}
function panelFiltros() {
  const f = E.pr.fx; return cabezaP('Filtros', f.k !== 'no' || !!(f.nit || f.des || f.bor)) + `<div class="tapas" id="fx-l">${Object.entries(FILTROS).map(([k, [n]]) => `<button data-v="${k}" aria-pressed="${f.k === k}"><span class="tapa" data-fx="${k}" style="${minisFx.v[k] ? `background-image:url(${minisFx.v[k]})` : ''}"></span>${n}</button>`).join('')}</div>`
    + (f.k === 'no' ? '' : barra('fx-f', 'Fuerza', 0, 100, 5, f.f, pc)) + barra('fx-n', 'Nitidez', 0, 100, 5, f.nit, pc) + barra('fx-b', 'Bordes oscuros', 0, 100, 5, f.bor, pc) + barra('fx-d', 'Desenfocar', 0, 100, 2, f.des, pc) + '<p class="nota">No cambia el logo, los textos ni la letra.</p>';
}
function alPanelFiltros() { const f = E.pr.fx, v = () => { verEfectos(); }, minis = n => hacerMinisFx().then(() => { if (!E || E.panel !== 'filtros') return; $('fx-l').querySelectorAll('[data-fx]').forEach(e => { e.style.backgroundImage = `url(${minisFx.v[e.dataset.fx]})`; }); if (n && minisFx.de.endsWith('false')) setTimeout(minis, 900, n - 1); }); minis(4); if ($('fx-f')) deslizar('fx-f', pc, x => { f.f = x; v(); }); deslizar('fx-n', pc, x => { f.nit = x; v(); }); deslizar('fx-b', pc, x => { f.bor = x; verCapas(); }); deslizar('fx-d', pc, x => { f.des = x; v(); }); const b = $('fx-l').querySelector('[aria-pressed=true]'); if (b) $('fx-l').scrollLeft = b.offsetLeft - 90; }
function verEfectos() { const f = cssEfectos(E.pr); V.forEach(v => v.style.filter = f); $('esc-nuevo').style.filter = f; }

// ---------- transiciones ----------
// Van sobre el corte: la mitad del tiempo antes y la mitad después. No cambian la duración, así la música y la letra siguen en su lugar.
const TRANS = { no: ['Ninguna'], disolver: ['Disolver', 'fade'], deslizar: ['Deslizar', 'slideleft'], cubrir: ['Cubrir', 'coverleft'], barrer: ['Barrer', 'wipeleft'], circulo: ['Círculo', 'circleopen'], acercar: ['Acercar', 'zoomin'], destello: ['Destello', 'fadewhite'], negro: ['A negro', 'fadeblack'] };
const durTr = (pr, i) => { const p = pr.partes[i]; return i > 0 && p && p.tr && !pr.fondo ? Math.min(p.tr.d, durParte(p) * .8, durParte(pr.partes[i - 1]) * .8) : 0; };
const sigueDe = (pr, i) => { const a = pr.partes[i - 1], p = pr.partes[i]; return a.m === p.m && Math.abs(a.b - p.a) < .05 && a.vel === p.vel; }; // el corte no saltea nada: el sonido es continuo
function cruceEn(pr, t) { // ¿hay una transición en este instante? {i: la parte que entra, k, q: 0 a 1}
  let s = 0; for (let i = 0; i < pr.partes.length; i++) { if (i) { const d = durTr(pr, i); if (d && t > s - d / 2 && t < s + d / 2) return { i, k: pr.partes[i].tr.k, d, corte: s, q: (t - s) / d + .5 }; } s += durParte(pr.partes[i]); if (t < s - 5) break; } return null;
}
const marcos = [$('cu0'), $('cu1')];
// El círculo se dibuja en un lienzo: las máscaras de CSS sobre un video son pesadas, y hay teléfonos que no las llevan bien
function pintarCirculo(q, v) {
  const c = $('esc-cruce'), k = Math.min(1.5, devicePixelRatio || 1), W = c.width = Math.round(SW * k), H = c.height = Math.round(SH * k), x = c.getContext('2d'), z = Math.hypot(W, H) / 2, p = (.5 - q) * 3; c.hidden = false; if (c.style.filter !== v.style.filter) c.style.filter = v.style.filter; if (v.readyState < 2) return;
  x.drawImage($('esc-fondo'), 0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(0, 0, W, H); pintarParte(x, v, W, H); const g = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, z * 3); for (let i = 0; i <= 24; i++) { const r = i / 24, m = tope(r * 3 + p); g.addColorStop(r, `rgba(0,0,0,${(1 - m * m * (3 - 2 * m)).toFixed(3)})`); }
  x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
}
function pintarParte(x, v, W, H) { // el cuadro de un video, encuadrado y girado como va en el proyecto
  const p = E.pr.partes[v.p], q = encuadre(p, E.medios[p.m].datos.video, E.pr.modo, W, H), ac = p.giro % 180, an = ac ? q.sh : q.sw, al = ac ? q.sw : q.sh; x.save(); x.translate(q.izq + q.sw / 2, q.arr + q.sh / 2); if (p.espejo) x.scale(-1, 1); x.rotate(p.giro * Math.PI / 180); x.drawImage(v, -an / 2, -al / 2, an, al); x.restore();
}
function sinCruce() { $('esc-cruce').hidden = true; marcos.forEach(m => { m.style.cssText = ''; }); $('esc-luz').style.opacity = 0; }
function verCruce(c, sale, entra) { // sale y entra: los marcos de los dos videos
  const q = tope(c.q), s = sale.style, e = entra.style, k = c.k, luz = $('esc-luz'); if (k !== 'circulo') $('esc-cruce').hidden = true; s.cssText = 'z-index:1'; e.cssText = 'z-index:2'; luz.style.opacity = 0;
  if (k === 'disolver') e.opacity = q; else if (k === 'deslizar') { s.transform = `translateX(${-q * 100}%)`; e.transform = `translateX(${(1 - q) * 100}%)`; } else if (k === 'cubrir') e.transform = `translateX(${(1 - q) * 100}%)`; else if (k === 'barrer') e.clipPath = `inset(0 0 0 ${(1 - q) * 100}%)`;
  else if (k === 'circulo') { e.opacity = 0; pintarCirculo(q, V[marcos.indexOf(entra)]); } else if (k === 'acercar') { const h = tope(q * 2), z = 1 / Math.max(.09, 1 - h * h * (3 - 2 * h)); s.transform = `scale(${z})`; const f = tope(q * 2 - 1); e.opacity = f * f * (3 - 2 * f); }
  else { const pa = 1 - q, ss = (a, b, x) => { x = tope((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wa = pa * ss(.8, 1, pa), wb = q * (1 - ss(.2, 1, pa)); e.opacity = wa > wb ? 0 : 1; luz.style.background = k === 'negro' ? '#000' : '#fff'; luz.style.opacity = 1 - Math.max(wa, wb); } // el mismo reparto que hace FFmpeg
}
const corteCerca = pr => { let s = 0, m = 1, dm = 1e9; for (let i = 1; i < pr.partes.length; i++) { s += durParte(pr.partes[i - 1]); if (Math.abs(s - E.t) < dm) { dm = Math.abs(s - E.t); m = i; } } return m; };
// Los dibujos de las transiciones van con colores lisos, en franjas: los degradados y las sombras ahí adentro le costaban mucho a algunos teléfonos
const mezcla = (a, b, p) => aHexa(hexa(a).map((v, i) => v + (hexa(b)[i] - v) * p));
const franjas = l => l.map((c, i) => `<b style="left:${(i / l.length * 100).toFixed(2)}%;width:${(100 / l.length + 1).toFixed(2)}%;background:${c}"></b>`).join('');
const DIBUJO = k => { const A1 = '#5b9dff', B = TEMAS[tema].a2, n = 17, medio = { destello: '#ffffff', negro: '#000000' }[k]; return franjas(Array.from({ length: n }, (_, i) => { const p = (i + .5) / n; return k === 'disolver' ? mezcla(A1, B, tope((p - .15) / .7)) : p < .5 ? mezcla(A1, medio, tope((p - .06) / .3)) : mezcla(B, medio, tope((.94 - p) / .3)); })); };
function panelTrans(i) {
  const t = E.pr.partes[i].tr, u = v => (v / 10).toFixed(1).replace('.', ',') + ' s'; return cabezaP('Transición') + `<div class="cruces" id="t-k">${Object.entries(TRANS).map(([k, [n]]) => `<button data-v="${k}" aria-pressed="${(t ? t.k : 'no') === k}"><span class="cru ${k}">${['disolver', 'destello', 'negro'].includes(k) ? DIBUJO(k) : '<i></i><i></i>'}</span>${n}</button>`).join('')}</div>`
    + (t ? barra('t-d', 'Cuánto dura', 2, 30, 1, Math.round(t.d * 10), u) + (E.pr.partes.length > 2 ? '<button class="chico" id="t-todas" style="width:100%;margin-top:12px">Usarla en todos los cortes</button>' : '') : '<p class="nota" style="margin-top:12px">Es el paso de una parte a la otra, en el corte.</p>');
}
function alPanelTrans(i) { if ($('t-d')) { deslizar('t-d', v => (v / 10).toFixed(1).replace('.', ',') + ' s', v => { E.pr.partes[i].tr.d = v / 10; }); const c = $('t-d').onchange; $('t-d').onchange = () => { c(); mostrarCruce(i); }; } }
function mostrarCruce(i) { const t = inicioDe(i), d = durTr(E.pr, i); irA(Math.max(0, t - d / 2 - .5)); E.hasta = Math.min(durProyecto(E.pr), t + d / 2 + .5); tocar(); }
function tocarTrans(i, b, g, v) {
  if (g === 't-k') { cambiar(pr => { const p = pr.partes[i]; if (v === 'no') p.tr = null; else p.tr = { k: v, d: p.tr ? p.tr.d : .8 }; }); if (v !== 'no') mostrarCruce(i); return true; }
  if (b.id === 't-todas') { const t = E.pr.partes[i].tr; cambiar(pr => pr.partes.forEach((p, j) => { if (j) p.tr = clon(t); })); cartel('Puesta en todos los cortes'); } return false;
}
