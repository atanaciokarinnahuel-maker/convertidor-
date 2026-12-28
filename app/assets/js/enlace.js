// Traer un archivo desde un enlace directo: uno compartido en Drive o Dropbox, o el de una página que deje bajarlo.
let trayendo = '';
function enlaceDirecto(t) { // {u} o {error}
  let u; t = (/https?:\/\/\S+/i.exec(t) || [t.trim()])[0]; if (!/^https?:/i.test(t)) t = 'https://' + t; try { u = new URL(t.replace(/^http:/i, 'https:')); } catch (e) { return { error: 'Eso no parece un enlace.' }; } const h = u.hostname; if (!h.includes('.')) return { error: 'Eso no parece un enlace.' };
  if (/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|googlevideo\.com)$/.test(h)) return { error: 'YouTube no permite bajar videos por fuera de su app. Si el video es tuyo, bajalo desde YouTube Studio y abrilo acá. Si es de otro canal, pedile el archivo.' };
  if (/(^|\.)(drive|docs)\.google\.com$/.test(h)) { const id = (/\/d\/([\w-]{20,})/.exec(u.pathname) || [])[1] || u.searchParams.get('id'); return id ? { u: `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t` } : { error: 'Ese enlace es de una carpeta. Abrí el archivo en Drive y copiá su enlace.' }; }
  if (/(^|\.)dropbox\.com$/.test(h)) u.searchParams.set('dl', '1'); return { u: u.href };
}
function hojaEnlace() {
  abrirHoja(`<h2>Traer desde un enlace</h2><p class="nota" style="margin-top:8px">Sirve para un audio o un video que alguien te compartió en Google Drive o Dropbox, o que una página deja bajar.</p><div class="traer"><input class="texto" id="en-u" inputmode="url" placeholder="https://" autocomplete="off" aria-label="Enlace"><button class="chico" data-pega>Pegar</button></div><div class="barra" id="en-b" style="height:8px;margin-top:14px" hidden><i></i></div><p class="nota" id="en-n" style="margin-top:10px" role="status"></p><div class="par"><button class="chico" data-no>Cancelar</button><button class="grande" id="en-ya">Traer</button></div>`, b => {
    if ('no' in b.dataset) { if (trayendo) { A.dejarDescarga(trayendo); trayendo = ''; } return cerrarHoja(); } if ('pega' in b.dataset) { const t = A.textoCopiado(); if (t) $('en-u').value = t.trim().slice(0, 2000); else $('en-n').textContent = 'No hay nada copiado.'; return; }
    if (b.id !== 'en-ya' || trayendo) return; const r = enlaceDirecto($('en-u').value); if (r.error) { $('en-n').className = 'aviso'; $('en-n').textContent = r.error; return; } $('en-u').blur(); trayendo = 'en' + Date.now(); $('en-ya').disabled = true; $('en-n').className = 'nota'; $('en-n').textContent = 'Conectando'; A.traerEnlace(trayendo, r.u);
  });
}
oir('bajando', d => { if (d.ficha !== trayendo || !trayendo || !$('en-b')) return; $('en-b').hidden = false; const t = d.total > 0; $('en-b').querySelector('i').style.width = t ? d.bytes / d.total * 100 + '%' : '35%'; $('en-n').textContent = t ? `${peso(d.bytes)} de ${peso(d.total)}` : `Van ${peso(d.bytes)}`; });
oir('trajoEnlace', d => {
  if (d.ficha !== trayendo || !trayendo) { if (d.ok) A.borrar(d.archivo); return; } trayendo = ''; if (!d.ok) { if ($('en-n')) { $('en-b').hidden = true; $('en-n').className = 'aviso'; $('en-n').textContent = d.error; $('en-ya').disabled = false; } return; }
  if ($('en-n')) cerrarHoja(); const id = d.ficha; nativo('trae', { para: 'compartido', id, nombre: d.nombre, bytes: d.bytes }); nativo('trajo', { para: 'compartido', id, nombre: d.nombre, archivo: d.archivo, ext: d.ext, ruta: trabajo(d.archivo), web: enWeb(d.archivo), bytes: d.bytes });
});
