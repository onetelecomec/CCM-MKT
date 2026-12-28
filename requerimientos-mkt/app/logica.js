// Lo que no depende de Windows ni de Electron, para poder probarlo.

/** Deja la dirección del sitio en su forma pública, o null si no es de Google Apps Script. */
function normalizarSitio(texto) {
  const m = /^https:\/\/script\.google\.com\/(?:a\/(?:macros\/)?[^/]+\/)?(?:macros\/)?s\/([\w-]{20,})\/(exec|dev)(?:[/?#].*)?$/.exec(String(texto || '').trim());
  return m && m[2] === 'exec' ? 'https://script.google.com/macros/s/' + m[1] + '/exec' : null;
}

/** Convierte las novedades en avisos; si son muchas, uno solo que las resume. */
function avisos(novedades, soloMios) {
  const lista = novedades.filter(n => n.clase === 'delegado' || n.mio || !soloMios);
  if (lista.length > 3) {
    const mios = lista.filter(n => n.mio).length;
    return [{ titulo: lista.length + ' novedades en requerimientos', texto: mios ? mios + (mios === 1 ? ' es tuya.' : ' son tuyas.') + ' Haz clic para verlas.' : 'Haz clic para verlas.', id: '' }];
  }
  return lista.map(n => n.clase === 'delegado'
    ? { titulo: n.quien + ' te delegó ' + n.id, texto: n.tipo + (n.nota ? '\n' + n.nota : ''), id: n.id }
    : { titulo: n.mio ? 'Nuevo requerimiento para ti: ' + n.id : 'Nuevo requerimiento: ' + n.id,
        texto: n.tipo + '\n' + n.area + ', ' + n.quien + (n.mio ? '' : '. Responsable: ' + (n.responsable || 'sin asignar')), id: n.id });
}

/** Segundos hasta la próxima consulta: cada minuto; si falla, espera cada vez más, hasta 10 minutos. */
const espera = fallos => Math.min(60 * 2 ** Math.min(fallos, 4), 600);

module.exports = { normalizarSitio, avisos, espera };
