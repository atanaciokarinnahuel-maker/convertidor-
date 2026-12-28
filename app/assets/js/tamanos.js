// El tamaño de la letra: de toda, de una estrofa, o de las palabras y letras sueltas que se elijan. Agrandar una no mueve el tamaño de las demás.
// Cada estrofa puede tener su medida (e.k, 1 es la normal) y también cada signo de su texto (e.esc, uno por signo).
const INTER = 1.28, escDe = (e, i) => e.esc && e.esc[i] || 1;
function limpiarTam(e) { if (e.k === 1) delete e.k; if (e.esc && e.esc.every(v => v === 1)) delete e.esc; }
function conTexto(e, t) { // corrige el texto sin perder los tamaños: lo nuevo toma el de la palabra que toca
  if (e.esc) {
    const a = e.t, n = Math.min(a.length, t.length); let p = 0, q = 0; while (p < n && a[p] === t[p]) p++; while (q < n - p && a[a.length - 1 - q] === t[t.length - 1 - q]) q++;
    let s = p && /\S/.test(a[p - 1]) ? escDe(e, p - 1) : 1; const med = [...t.slice(p, t.length - q).split('')].map(c => /\s/.test(c) ? s = 1 : s); e.esc = [...e.esc.slice(0, p), ...med, ...e.esc.slice(a.length - q)];
  } e.t = t; limpiarTam(e);
}
const escTodas = (e, por = 1) => [...e.t.split('')].map((c, i) => /\s/.test(c) ? 1 : escDe(e, i) * por);
function unirTam(x, y) { const por = (y.k || 1) / (x.k || 1); if (x.esc || y.esc || por !== 1) x.esc = [...escTodas(x), 1, ...escTodas(y, por)]; x.t += '\n' + y.t; limpiarTam(x); }
const pedazoTam = (e, a, b) => { const r = { ...e, t: e.t.slice(a, b) }; if (e.esc) r.esc = e.esc.slice(a, b); limpiarTam(r); return r; };

// ---------- acomodar los renglones ----------
// Devuelve cada renglón con sus pedazos: {t, i: dónde empieza en el texto, w, m: la medida más grande, uno: todo normal, ps: [{a, b, s, x, w}]}
function tender(x, L, e, W, H) {
  const ren = []; { let i = 0; for (const l of e.t.split('\n')) { if (l.trim()) ren.push({ t: L.may ? l.toUpperCase() : l, i }); i += l.length + 1; } } if (!ren.length) return null;
  let tam = Math.min(W, H) * L.tam * (e.k || 1) / 100; x.save(); x.font = fuenteCss(L.fuente, tam); const an = Math.max(...ren.map(l => x.measureText(l.t).width));
  tam *= Math.min(1, W * .92 / (an + tam * .5), H * .93 / (tam * INTER * ren.length + tam * .2)); x.font = fuenteCss(L.fuente, tam);
  x.textBaseline = 'alphabetic'; const alza = x.measureText('H').actualBoundingBoxAscent; x.textBaseline = 'middle'; const d = alza - x.measureText('H').actualBoundingBoxAscent; // del medio de la letra al renglón donde se apoya
  const mide = t => x.measureText(t).width, entero = l => { const w = mide(l.t); return { ...l, uno: true, m: 1, w, ps: [{ a: 0, b: l.t.length, s: 1, x: 0, w }] }; };
  let sale = ren.map(entero);
  if (e.esc) { // lo que se agranda y no entra baja a otro renglón; si ni así entra, crece hasta donde hay lugar
    const larga = W * .92 - tam * .5, alta = (H * .93 - tam * .2) / (tam * INTER);
    const medida = t => { x.font = fuenteCss(L.fuente, 200); const w = x.measureText(t).width * tam / 200; x.font = fuenteCss(L.fuente, tam); return w; }; // siempre a la misma escala: así la vista y el video final cortan los renglones en el mismo lugar
    const pal = ren.map(l => { const r = []; let otro = false; for (const m of l.t.matchAll(/\S+/g)) { const ps = []; for (let i = m.index; i < m.index + m[0].length; i++) { const s = escDe(e, l.i + i), u = ps[ps.length - 1]; if (s !== 1) otro = true; if (u && u.s === s) u.b = i + 1; else ps.push({ a: i, b: i + 1, s }); } ps.forEach(p => { p.w = mide(l.t.slice(p.a, p.b)); p.g = medida(l.t.slice(p.a, p.b)); }); r.push({ a: m.index, b: m.index + m[0].length, ps }); } return otro ? r : null; }), hueco = mide(' '), aire = medida(' ');
    const arma = f => ren.flatMap((l, n) => {
      const P = pal[n]; if (!P) return [entero(l)]; const q = P.map(p => { let ps = p.ps.map(z => ({ ...z, s: z.s > 1 ? 1 + (z.s - 1) * f : z.s })), g = ps.reduce((a, z) => a + z.g * z.s, 0); if (g > larga && ps.some(z => z.s > 1)) { ps = ps.map(z => ({ ...z, s: z.s * larga / g })); g = larga; } return { ...p, ps, g }; }); if (q.every(p => p.ps.every(z => z.s === 1))) return [entero(l)];
      const largo = (k, i) => q.slice(k, i).reduce((a, p) => a + p.g, 0) + aire * (i - k - 1); let c = [[0, q.length]]; for (let k = 2; largo(0, q.length) > larga * 1.004 && k <= q.length; k++) { c = enTantos(q.length, k, largo); if (Math.max(...c.map(([a, b]) => largo(a, b))) <= larga * 1.004) break; }
      return c.map(([k, i]) => { let X = 0; const ps = []; for (let j = k; j < i; j++) { for (const z of q[j].ps) { ps.push({ ...z, x: X, w: z.w * z.s }); X += z.w * z.s; } X += hueco; } const a0 = q[k].a; return { t: l.t.slice(a0, q[i - 1].b), i: l.i + a0, w: X - hueco, m: Math.max(...ps.map(z => z.s)), ps: ps.map(z => ({ ...z, a: z.a - a0, b: z.b - a0 })) }; });
    }), alto = r => r.reduce((a, l) => a + l.m, 0);
    sale = arma(1); if (alto(sale) > alta + .001) { let lo = 0, hi = 1; for (let v = 0; v < 9; v++) { const f = (lo + hi) / 2; if (alto(arma(f)) > alta + .001) hi = f; else lo = f; } sale = arma(lo); }
  }
  x.restore(); const al = tam * INTER, h = sale.reduce((a, l) => a + l.m * al, 0), m = Math.min(.5, (h / 2 + tam * .1) / H), cx = L.x * W, cy = Math.max(m, Math.min(1 - m, L.y)) * H; let y = cy - h / 2; for (const l of sale) { l.y = y + al * l.m / 2; l.h = al * l.m; y += l.h; }
  return { tam, al, cx, cy, h, d, ren: sale };
}
// Reparte n palabras en k renglones, dejando el más largo lo más corto posible
function enTantos(n, k, largo) {
  const V = Array.from({ length: k + 1 }, () => Array(n + 1).fill(1e9)), D = V.map(v => v.map(() => 0)); V[0][0] = 0; for (let r = 1; r <= k; r++) for (let i = r; i <= n; i++) for (let j = r - 1; j < i; j++) { const c = Math.max(V[r - 1][j], largo(j, i)); if (c < V[r][i]) { V[r][i] = c; D[r][i] = j; } }
  const s = []; for (let r = k, i = n; r > 0; r--) { s.unshift([D[r][i], i]); i = D[r][i]; } return s;
}
// Dónde quedó cada signo: para tocarlo en la vista y para marcar lo elegido
function signosDe(x, L, e, W, H) {
  const q = tender(x, L, e, W, H), r = []; if (!q) return r; x.save();
  for (const l of q.ren) for (const p of l.ps) { x.font = fuenteCss(L.fuente, q.tam * p.s); const t = l.t.slice(p.a, p.b), y = l.y + q.d * (l.m - p.s); for (let i = 0; i < t.length; i++) { const x0 = x.measureText(t.slice(0, i)).width, x1 = x.measureText(t.slice(0, i + 1)).width; r.push({ i: l.i + p.a + i, x: q.cx - l.w / 2 + p.x + x0, w: x1 - x0, y: y - q.tam * p.s * .6, h: q.tam * p.s * 1.2, y0: l.y - l.h / 2, y1: l.y + l.h / 2 }); } }
  x.restore(); return r;
}

// ---------- elegir ----------
let ambito = 'todo', elegidas = new Set(), elegidasDe = -1; // qué se está midiendo: todo, estrofa, palabra o letra; y dónde empieza cada cosa elegida
const estrofaVista = L => { const i = estrofaEn(L, E.t); return i >= 0 ? i : Math.max(0, L.estrofas.findIndex(e => e.a > E.t)); };
const sueltas = () => ambito === 'palabra' || ambito === 'letra';
const finDe = (e, i) => ambito === 'letra' ? i + 1 : i + /^\S*/.exec(e.t.slice(i))[0].length;
function verElegidas(x, L, i, W, H, k) { // marca en la vista lo que se eligió
  if (!sueltas() || elegidasDe !== i || !elegidas.size) return; const e = L.estrofas[i], S = signosDe(x, L, e, W, H); x.save(); x.strokeStyle = TEMAS[tema].a1; x.lineWidth = 2 * k;
  for (const a of elegidas) { const b = finDe(e, a), v = S.filter(s => s.i >= a && s.i < b); if (!v.length) continue; const x0 = Math.min(...v.map(s => s.x)), x1 = Math.max(...v.map(s => s.x + s.w)), y0 = Math.min(...v.map(s => s.y)), y1 = Math.max(...v.map(s => s.y + s.h)); x.beginPath(); x.roundRect(x0 - 3 * k, y0, x1 - x0 + 6 * k, y1 - y0, 6 * k); x.stroke(); } x.restore();
}
function tocarSigno(px, py) { // un toque en la vista elige la palabra (o la letra)
  const L = E.pr.letra, c = $('esc-textos'), i = estrofaVista(L), e = L.estrofas[i], S = signosDe(c.getContext('2d'), L, e, c.width, c.height); let m = null, de = 1e9;
  for (const s of S) { const dy = py < s.y0 ? s.y0 - py : py > s.y1 ? py - s.y1 : 0, dx = px < s.x ? s.x - px : px > s.x + s.w ? px - s.x - s.w : 0, d = Math.hypot(dx, dy * 2); if (d < de && /\S/.test(e.t[s.i])) { de = d; m = s; } } if (!m || de > c.width * .05) return false;
  let a = m.i; if (!sueltas()) { ambito = 'palabra'; elegidas.clear(); } if (ambito === 'palabra') while (a && /\S/.test(e.t[a - 1])) a--; elegir(i, a); return true;
}
function elegir(i, a) { if (elegidasDe !== i) { elegidas.clear(); elegidasDe = i; } if (elegidas.has(a)) elegidas.delete(a); else elegidas.add(a); }
function panelTamanos(L) {
  const i = estrofaVista(L), e = L.estrofas[i], n = L.estrofas.length; if (elegidasDe !== i) { elegidas.clear(); elegidasDe = i; } for (const a of [...elegidas]) if (a >= e.t.length || !/\S/.test(e.t[a])) elegidas.delete(a);
  let h = '<p class="rot">¿A qué le cambiás el tamaño?</p>' + grupo('l-amb', [['todo', 'Todo'], ['estrofa', 'Estrofa'], ['palabra', 'Palabra'], ['letra', 'Letra']], ambito); const v = [...elegidas].sort((a, b) => a - b);
  if (ambito === 'todo') h += barra('p-lt', 'Tamaño de toda la letra', 4, 20, .5, L.tam, unaComa, CHICO); else if (ambito === 'estrofa') h += barra('p-lk', 'Tamaño de esta estrofa', 40, 250, 5, Math.round((e.k || 1) * 100), pc, CHICO);
  else h += v.length ? barra('p-lp', v.length > 1 ? `Tamaño de ${v.length} ${ambito}s` : `Tamaño de «${esc(e.t.slice(v[0], finDe(e, v[0])))}»`, 30, 300, 5, Math.round(escDe(e, v[0]) * 100), pc, CHICO) : `<p class="nota toca">Tocá ${ambito === 'letra' ? 'una letra' : 'una palabra'} acá abajo o arriba, en el video. Podés elegir varias.</p>`;
  if (ambito !== 'todo') h += (n > 1 ? `<div class="cual"><button class="redondo" data-le="ant" aria-label="Estrofa anterior" ${i ? '' : 'disabled'}>${svg('<path d="M15 5l-7 7 7 7"/>')}</button><span>Estrofa ${i + 1} de ${n}</span><button class="redondo" data-le="sig" aria-label="Estrofa siguiente" ${i < n - 1 ? '' : 'disabled'}>${svg('<path d="M9 5l7 7-7 7"/>')}</button></div>` : '');
  if (sueltas()) { let p = 0; h += `<div class="palabras ${ambito}">${e.t.split('\n').map(l => { const r = [...l.matchAll(/\S+/g)].map(m => { const a = p + m.index, bot = (t, y) => `<button data-pa="${y}" aria-pressed="${elegidas.has(y)}" ${escDe(e, y) !== 1 ? 'class="otra"' : ''}>${esc(t)}</button>`; return ambito === 'palabra' ? bot(m[0], a) : `<span>${m[0].split('').map((c, j) => bot(c, a + j)).join('')}</span>`; }).join(''); p += l.length + 1; return r ? `<div>${r}</div>` : ''; }).join('')}</div>`; }
  if (ambito === 'todo' ? L.estrofas.some(y => y.k || y.esc) : ambito === 'estrofa' ? e.k : e.esc) h += `<button class="chico ancho" data-le="pareja">${ambito === 'todo' ? 'Dejar toda la letra pareja' : ambito === 'estrofa' ? 'Dejarla como las demás' : 'Dejar todas las palabras parejas'}</button>`; return h;
}
function alPanelTamanos(L) {
  const e = L.estrofas[estrofaVista(L)], si = (id, f, fn) => { if (!$(id)) return; deslizar(id, f, fn); const c = $(id).onchange; $(id).onchange = () => { limpiarTam(e); c(); }; };
  si('p-lt', unaComa, v => { L.tam = v; verCapas(); }); si('p-lk', pc, v => { e.k = Math.abs(v - 100) < 4 ? 1 : v / 100; verCapas(); });
  si('p-lp', pc, v => { if (!e.esc) e.esc = Array(e.t.length).fill(1); const s = Math.abs(v - 100) < 4 ? 1 : v / 100; for (const a of elegidas) e.esc.fill(s, a, finDe(e, a)); verCapas(); });
}
function tocarTamano(b, g, v) { // devuelve si había que redibujar el panel
  const L = E.pr.letra, i = estrofaVista(L); if (g === 'l-amb') { if (v !== ambito) elegidas.clear(); ambito = v; verCapas(); return true; } if (b.dataset.pa) { elegir(i, +b.dataset.pa); verCapas(); return true; }
  if (b.dataset.le === 'ant' || b.dataset.le === 'sig') { const e = L.estrofas[i + (b.dataset.le === 'ant' ? -1 : 1)]; if (e) irA(Math.min((e.a + e.b) / 2, e.a + .8)); return true; }
  if (b.dataset.le === 'pareja') { cambiar(q => { const l = q.letra.estrofas; (ambito === 'todo' ? l : [l[i]]).forEach(e => { if (!sueltas()) delete e.k; if (ambito !== 'estrofa') delete e.esc; }); }); return true; } return false;
}
