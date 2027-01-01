// La guía: la primera vez que se entra a una sección o se abre una herramienta, una burbuja cuenta para qué sirve.
const GUIA = {
  inicio: [
    ['[data-ir=editar]', 'Editar', 'Para trabajar un video o un audio que ya tenés: cortar, unir, poner texto, un logo, música, filtros y transiciones.'],
    ['[data-ir=letra]', 'Himno con letra', 'Lee la letra escrita en el video, o la escucha de la voz. Después le cambiás el paisaje, la fuente y lo que quieras.'],
    ['[data-ir=separar]', 'Quitar la voz', 'De una canción te deja la pista para cantar encima, o cada instrumento por su lado.'],
    ['[data-ir=convertir]', 'Convertir', 'Pasa archivos a otro formato, o los achica para mandarlos por WhatsApp. Podés elegir varios juntos.'],
    ['[data-ir=musical]', 'Audio a video', 'Le pone una imagen o un fondo a una canción, para subirla a YouTube. Si ya tenés el video, usá Editar.'],
    ['#pestanas', 'Todo lo tuyo', 'Tus ediciones sin terminar, lo que ya guardaste y los ajustes están acá abajo.']],
  editor: [
    ['#linea', 'La línea de tiempo', 'Deslizala para moverte por el video. Tocá una parte para cortarla, borrarla o cambiarle la velocidad.'],
    ['#herr', 'Las herramientas', 'Corré esta barra hacia el costado: hay más de las que se ven. Cada una se explica la primera vez que la abrís.'],
    ['#exportar', 'Exportar', 'Cuando te guste cómo quedó, guardalo desde acá. Mientras tanto, el proyecto se guarda solo.']],
  armar: [['#destino', 'Elegí el formato', 'Abajo de cada uno dice para qué sirve. MP4 y MP3 andan en cualquier teléfono.'], ['#previa', 'Ver cómo queda', 'Hace una muestra de unos segundos, para comparar antes de convertir todo.']],
  musical: [['#lienzo', 'Cómo se va a ver', 'Elegí la forma, un fondo o una imagen tuya, y si querés un título y ondas que se muevan con la música.']],
  separar: [['#sep-modos', 'Qué querés separar', 'Para cantar un himno alcanza con quitar la voz. Los instrumentos por separado tardan más.'], ['#sep-muestra', 'Probá antes', 'Separa un pedacito, para escuchar cómo sale sin esperar toda la canción.']],
  mezcla: [['#canales', 'Las partes de la canción', 'Bajá lo que no quieras oír. Tocá el nombre de una para apagarla del todo.'], ['#mez-guardar', 'Guardar', 'Guarda la mezcla tal como la estás escuchando.']],
  letra: [['#le-lista .estr', 'Corregí la letra', 'Tocá el texto para cambiarlo. Con los tres puntos la partís, la unís o la borrás.'], ['#le-lista .cuando', 'Los tiempos', 'Tocá la hora para escuchar desde ahí y ajustar cuándo entra y cuándo se va.'], ['#le-marcar', 'Marcar mientras suena', 'Otra forma: suena el himno y tocás un botón cuando empieza cada estrofa.']],
  proyectos: [['#pro-cual', 'Proyectos', 'Lo que editás se guarda acá solo. Abrilo cuando quieras y seguís donde estabas.']],
  guardados: [['#gua-lista', 'Guardados', 'Todo lo que exportaste. Desde acá lo ves, lo compartís o lo borrás.']],
  fotos: [['#fo-l', 'Tus fotos', 'Se ven en este orden. Para mover una, tocala y después tocá el lugar donde la querés.'], ['#fo-m', 'La música', 'Elegí la canción y las fotos se reparten solas hasta el final.'], ['#fo-ya', 'Armar el video', 'Pasa al editor, donde le podés sumar texto, tu logo o la letra.']],
  saludo: [['#sal-c', 'Así va quedando', 'Más abajo elegís el versículo, escribís de parte de quién es y ponés tu logo.'], ['#sal-b', 'Imagen o video', 'La imagen va bien en un chat. El video dura 10 segundos y sirve para el estado.']],
  comparar: [['#cmp-ops', 'Compará de verdad', 'Cada opción es una muestra real de tu archivo. Tocá una y otra mientras suena para notar la diferencia.']]
};
const GUIA_H = {
  parte: ['Elegiste esta parte', 'Estirá los bordes verdes para recortarla. Las herramientas de abajo ahora la cambian solo a ella.'],
  texto: ['Texto', 'Escribí lo que quieras, elegí la fuente y arrastralo sobre el video. Con Cómo entra le ponés movimiento.'],
  capa: ['Logo o foto', 'Arrastrala sobre el video para ubicarla. Borrar fondo le saca lo de atrás, y en Tiempo elegís cuándo aparece.'],
  letra: ['La letra', 'Le cambiás el tamaño a todo, a una estrofa o a una palabra: tocala en el video. Para corregir lo escrito, tocá Corregir y tiempos.'],
  fondo: ['Fondo', 'Reemplaza la imagen del video y deja el sonido. Podés usar varios y que cambien con cada estrofa.'],
  musica: ['Música', 'Suena junto con el video. Bajá el volumen del video si querés que se oiga solo la música.'],
  filtros: ['Filtros', 'Le cambian el clima a todo el video. Con Fuerza lo hacés más suave.'],
  estilo: ['Mi estilo', 'Guarda el logo, la fuente, el fondo y el filtro de este video, para ponerlos en otro con un toque.'],
  color: ['Color', 'Para un video oscuro subí el brillo. Para uno lavado, el contraste y la intensidad.'],
  transi: ['Transición', 'Cómo pasa de una parte a la otra. Tocá una y la ves al momento.'],
  encuadre: ['Encuadre', 'La forma del video: horizontal para YouTube, vertical para estados y reels. Con Acercar lo recortás.'],
  sonido: ['Sonido', 'Limpia el ruido, empareja el volumen o cambia el tono para cantar más grave o más agudo.'],
  fundidos: ['Fundidos', 'El video aparece de a poco al empezar, o se apaga al terminar, junto con el sonido.'],
  velocidad: ['Velocidad', 'Menos de 1x es cámara lenta. El tono de la voz no cambia.'],
  volumen: ['Volumen', 'Pasando el 100 % suena más fuerte que el original.'], girar: ['Girar', 'Para un video que quedó acostado, o para darlo vuelta como en un espejo.']
};
let guiaVa = null; // {pasos, i, libre, el}
const vistas31 = () => guardado('guia', {}), yaVio = k => { const g = vistas31(); return !!(g.todo || g[k]); }, vio = k => { const g = vistas31(); g[k] = 1; guardar('guia', g); };
function cerrarGuia() { if (!guiaVa) return false; guiaVa.el.remove(); guiaVa = null; return true; }
function guiar(clave, pasos, libre) {
  if (guiaVa || yaVio(clave)) return; pasos = pasos.filter(p => { const e = $q(p[0]); return e && e.getClientRects().length; }); if (!pasos.length) return; vio(clave);
  const el = document.createElement('div'); el.className = 'guia' + (libre ? ' libre' : ''); el.innerHTML = '<div class="foco"></div><div class="burbuja" role="dialog" aria-live="polite"></div>'; document.body.appendChild(el); guiaVa = { pasos, i: 0, libre, el, clave }; pasoGuia();
  el.onclick = e => { const b = e.target.closest('button'); if (b && 'no' in b.dataset) return cerrarGuia(); if (!b && e.target.closest('.burbuja')) return; toque(); if (++guiaVa.i < guiaVa.pasos.length) pasoGuia(); else cerrarGuia(); };
}
const $q = s => document.querySelector(s);
function pasoGuia() {
  const { pasos, i, el, libre } = guiaVa, [s, t, d] = pasos[i], q = $q(s), n = pasos.length, b = el.querySelector('.burbuja'), f = el.querySelector('.foco'); if (!q) return cerrarGuia(); if (!libre) q.scrollIntoView({ block: 'nearest' });
  b.innerHTML = `<b>${t}</b><p>${d}</p><div class="pasos"><span>${n > 1 ? `${i + 1} de ${n}` : ''}</span>${n > 1 && i < n - 1 ? '<button data-no>Saltar</button>' : ''}<button class="sigue">${i < n - 1 ? 'Siguiente' : 'Entendido'}</button></div><i class="pico"></i>`; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  const r = q.getBoundingClientRect(), H = innerHeight, W = innerWidth, arr = Math.max(4, r.top), aba = Math.min(H - 4, r.bottom), h = b.offsetHeight, baja = !libre && aba + h + 34 < H, y = baja ? aba + 20 : Math.max(12, arr - h - (libre ? 3 : 20)), p = b.querySelector('.pico'), bx = b.getBoundingClientRect();
  Object.assign(f.style, { left: Math.max(2, r.left - 5) + 'px', top: arr - 5 + 'px', width: Math.min(W - 4, r.width + 10) + 'px', height: aba - arr + 10 + 'px' }); b.style.top = y + 'px'; p.style.left = Math.max(20, Math.min(bx.width - 40, r.left + Math.min(r.width, W) / 2 - bx.left - 10)) + 'px'; p.style[baja ? 'top' : 'bottom'] = '-7px';
}
// Una burbuja de herramienta no tapa nada: se va sola al tocar cualquier otra cosa
document.addEventListener('pointerdown', e => { if (guiaVa && guiaVa.libre && !e.target.closest('.burbuja')) cerrarGuia(); }, true);
let guiaT = 0; function guiarLuego(fn, ms) { clearTimeout(guiaT); guiaT = setTimeout(fn, ms); }
const despejado = () => $('hoja').hidden && $('repro').hidden && $('recorte').hidden && $('detalle').hidden;
oir('vista', v => {
  cerrarGuia(); const k = v === 'armar' && modo === 'musical' ? 'musical' : v; if (!GUIA[k] || yaVio(k)) return; let n = 0;
  const mira = () => { if (vista !== v || ++n > 120) return; if (!despejado() || v === 'editor' && (!E || !$('prep').hidden || E.panel) || v === 'armar' && !archivos.length || v === 'guardados' && !listaG.length) return guiarLuego(mira, 500); guiar(k, GUIA[k]); }; guiarLuego(mira, 700);
});
oir('panel', k => { const g = GUIA_H[k.split(':')[0]]; if (!g || yaVio('h-' + k.split(':')[0])) return; const c = k.split(':')[0]; guiarLuego(() => { if (vista !== 'editor' || !E || !despejado() || E.suena || (c === 'parte' ? E.sel < 0 : E.panel !== k)) return; guiar('h-' + c, [[c === 'parte' ? '.pte.sel' : '#panel-ed', ...g]], true); }, 420); });
addEventListener('resize', () => { if (guiaVa) pasoGuia(); });
