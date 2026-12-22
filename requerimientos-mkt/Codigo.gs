/**
 * Requerimientos de Marketing — ONE Telecom
 *
 * Primera vez: ejecutar instalar() desde el editor y copiar la clave de
 * administrador que aparece en el registro de ejecución.
 *
 * OJO: en Apps Script toda función global SIN guion bajo final puede ser llamada
 * por cualquier visitante del sitio. Lo interno termina en "_"; lo público valida
 * sus datos y lo de administrador exige una sesión.
 */

const ZONA = 'America/Guayaquil';
const HOJA = 'Tickets';
const COLUMNAS = ['N.º', 'Ingreso', 'Área', 'Requerimiento', 'Detalle', 'Solicitante',
  'Fecha requerida', 'Estado', 'Notas de Marketing', 'Última actualización', 'Correo'];
const CAMPOS = ['id', 'ingreso', 'area', 'tipo', 'detalle', 'solicitante',
  'fecha', 'estado', 'notas', 'actualizado', 'correo'];
const ESTADOS = ['Pendiente', 'En proceso', 'Terminado', 'Cancelado'];
const ESTADOS_ABIERTOS = ['Pendiente', 'En proceso'];
const CONFIG_INICIAL = {
  areas: ['Operaciones', 'Cobranza', 'Contact Center', 'Comercial'],
  tipos: ['Editables de planes', 'Cambios en la promoción',
    'Modificación en pautas publicitarias', 'Campañas de Marketing', 'IVR', 'Perifoneos'],
  correo: 'requerimientosmkt@one.com.ec',
  recordatorio: true,
  hora: 8
};
const MAX_DETALLE = 4000;
const MAX_TICKETS_POR_HORA = 60;
const MAX_INTENTOS_CLAVE = 10;
const DURACION_SESION = 6 * 60 * 60; // segundos (máximo que permite CacheService)

/* ───────────── Instalación ───────────── */

/** Se puede repetir sin riesgo: solo crea lo que falte. */
function instalar() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('CONFIG')) props.setProperty('CONFIG', JSON.stringify(CONFIG_INICIAL));
  const libro = libro_();
  programarRecordatorio_(config_());
  console.log('Hoja con los tickets: ' + libro.getUrl());
  if (!props.getProperty('CLAVE_HASH')) {
    const clave = Utilities.getUuid().replace(/-/g, '').slice(0, 14);
    guardarClave_(clave);
    console.log('CLAVE DE ADMINISTRADOR: ' + clave + '  (cámbiala desde el panel)');
  } else {
    console.log('La clave de administrador ya existe y no se cambió. Si la olvidaste, borra la ' +
      'propiedad CLAVE_HASH en Configuración del proyecto y vuelve a ejecutar instalar.');
  }
}

/* ───────────── Sitio ───────────── */

function doGet(e) {
  recordarUrl_();
  const pagina = HtmlService.createTemplateFromFile('Index');
  pagina.vista = e && e.parameter && e.parameter.vista === 'admin' ? 'admin' : 'form';
  return pagina.evaluate()
    .setTitle('Requerimientos de Marketing | ONE')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function obtenerOpciones() {
  return responder_(function () {
    const c = config_();
    return { areas: c.areas, tipos: c.tipos, hoy: hoy_(), maxDetalle: MAX_DETALLE };
  });
}

function crearTicket(datos) {
  return responder_(function () {
    const d = datos || {};
    const c = config_();
    const area = texto_(d.area), tipo = texto_(d.tipo), detalle = texto_(d.detalle);
    const solicitante = texto_(d.solicitante), fecha = texto_(d.fecha);

    if (texto_(d.sitioWeb)) fallar_('No se pudo registrar el requerimiento.'); // trampa para robots
    if (c.areas.indexOf(area) < 0) fallar_('Selecciona el área que solicita.');
    if (c.tipos.indexOf(tipo) < 0) fallar_('Selecciona el tipo de requerimiento.');
    if (!detalle) fallar_('El detalle del requerimiento es obligatorio.');
    if (detalle.length > MAX_DETALLE) fallar_('El detalle supera los ' + MAX_DETALLE + ' caracteres.');
    if (!solicitante) fallar_('Escribe tu nombre.');
    if (solicitante.length > 100) fallar_('El nombre es demasiado largo.');
    if (fecha && !esFecha_(fecha)) fallar_('La fecha no es válida.');
    if (fecha && fecha < hoy_()) fallar_('La fecha requerida no puede ser anterior a hoy.');

    const ticket = conCandado_(function () {
      limitarIngresos_();
      const props = PropertiesService.getScriptProperties();
      const n = Number(props.getProperty('ULTIMO') || 0) + 1;
      props.setProperty('ULTIMO', String(n));
      const t = {
        id: 'MKT-' + ('0000' + n).slice(-Math.max(4, String(n).length)), ingreso: ahora_(), area: area, tipo: tipo,
        detalle: detalle, solicitante: solicitante, fecha: fecha, estado: 'Pendiente',
        notas: '', actualizado: '', correo: 'Sin enviar'
      };
      hoja_().appendRow(fila_(t));
      SpreadsheetApp.flush();
      return t;
    });
    // El ticket ya quedó guardado: si el correo falla, no se pierde.
    avisar_(ticket);
    return { id: ticket.id };
  });
}

/* ───────────── Administración ───────────── */

function iniciarSesion(clave) {
  return responder_(function () {
    const cache = CacheService.getScriptCache();
    const fallos = Number(cache.get('fallos') || 0);
    if (fallos >= MAX_INTENTOS_CLAVE) fallar_('Demasiados intentos. Espera 10 minutos.');
    if (!claveCorrecta_(clave)) {
      cache.put('fallos', String(fallos + 1), 600);
      fallar_('Clave incorrecta.');
    }
    cache.remove('fallos');
    const token = Utilities.getUuid() + Utilities.getUuid();
    cache.put('sesion:' + token, epoca_(), DURACION_SESION);
    return { token: token };
  });
}

function cerrarSesion(token) {
  return responder_(function () {
    CacheService.getScriptCache().remove('sesion:' + String(token));
    return {};
  });
}

function cargarPanel(token) {
  return responder_(function () {
    exigirSesion_(token);
    return { tickets: leerTickets_().reverse(), config: config_(), estados: ESTADOS,
      abiertos: ESTADOS_ABIERTOS, hoy: hoy_(), hoja: libro_().getUrl() };
  });
}

function actualizarTicket(token, id, cambios) {
  return responder_(function () {
    exigirSesion_(token);
    const c = config_(), d = cambios || {};
    return conCandado_(function () {
      const pos = buscar_(id), t = pos.ticket;
      const area = texto_(d.area), tipo = texto_(d.tipo), estado = texto_(d.estado);
      const detalle = texto_(d.detalle), solicitante = texto_(d.solicitante);
      const fecha = texto_(d.fecha), notas = texto_(d.notas);
      // Se admite conservar un área o tipo que ya no esté en la lista.
      if (area !== t.area && c.areas.indexOf(area) < 0) fallar_('Selecciona un área válida.');
      if (tipo !== t.tipo && c.tipos.indexOf(tipo) < 0) fallar_('Selecciona un requerimiento válido.');
      if (ESTADOS.indexOf(estado) < 0) fallar_('Selecciona un estado válido.');
      if (!detalle) fallar_('El detalle del requerimiento es obligatorio.');
      if (detalle.length > MAX_DETALLE || notas.length > MAX_DETALLE) fallar_('El texto es demasiado largo.');
      if (!solicitante || solicitante.length > 100) fallar_('Revisa el nombre del solicitante.');
      if (fecha && fecha !== t.fecha && !esFecha_(fecha)) fallar_('La fecha no es válida.');
      const nuevo = Object.assign({}, t, { area: area, tipo: tipo, estado: estado, detalle: detalle,
        solicitante: solicitante, fecha: fecha, notas: notas, actualizado: ahora_() });
      hoja_().getRange(pos.numeroFila, 1, 1, COLUMNAS.length).setValues([fila_(nuevo)]);
      return { ticket: nuevo };
    });
  });
}

function reenviarCorreo(token, id) {
  return responder_(function () {
    exigirSesion_(token);
    const ticket = buscar_(id).ticket;
    if (!avisar_(ticket)) fallar_('No se pudo enviar el correo. Puede haberse agotado el cupo diario de Google.');
    return { ticket: ticket };
  });
}

function guardarConfiguracion(token, nueva) {
  return responder_(function () {
    exigirSesion_(token);
    const n = nueva || {};
    const c = {
      areas: lista_(n.areas, 'áreas'),
      tipos: lista_(n.tipos, 'requerimientos'),
      correo: texto_(n.correo),
      recordatorio: n.recordatorio === true,
      hora: Number(n.hora)
    };
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(c.correo)) fallar_('El correo no es válido.');
    if (!(c.hora >= 0 && c.hora <= 23 && c.hora % 1 === 0)) fallar_('La hora no es válida.');
    PropertiesService.getScriptProperties().setProperty('CONFIG', JSON.stringify(c));
    programarRecordatorio_(c);
    return { config: c };
  });
}

function cambiarClave(token, actual, nueva) {
  return responder_(function () {
    exigirSesion_(token);
    if (!claveCorrecta_(actual)) fallar_('La clave actual no es correcta.');
    if (String(nueva || '').length < 10) fallar_('La clave nueva debe tener al menos 10 caracteres.');
    guardarClave_(String(nueva)); // cierra también las demás sesiones
    CacheService.getScriptCache().put('sesion:' + token, epoca_(), DURACION_SESION);
    return {};
  });
}

/* ───────────── Correos ───────────── */

/** La ejecuta el activador diario. Llamada desde el sitio no hace nada. */
function recordatorioDiario(e) {
  const uid = e && String(e.triggerUid || '');
  const esActivador = uid && ScriptApp.getProjectTriggers().some(function (t) { return t.getUniqueId() === uid; });
  if (!esActivador) return;
  const c = config_();
  const dia = Number(Utilities.formatDate(new Date(), ZONA, 'u')); // 1 = lunes … 7 = domingo
  if (!c.recordatorio || dia > 5) return;
  const abiertos = pendientes_();
  if (!abiertos.length) return;
  enviar_(c.correo, 'Recordatorio: ' + cuantas_(abiertos.length) + ' de Marketing',
    'Actividades pendientes', '<p style="margin:0 0 16px">Tienes ' + cuantas_(abiertos.length) + '.</p>' + tabla_(abiertos),
    'Tienes ' + cuantas_(abiertos.length) + ':\n\n' + textoLista_(abiertos));
}

/** Envía el correo del ticket y anota el resultado. Devuelve true si salió. */
function avisar_(t) {
  let enviado = false;
  try {
    const otros = pendientes_().filter(function (x) { return x.id !== t.id; });
    const datos = [['Área', t.area], ['Requerimiento', t.tipo], ['Detalle', t.detalle],
      ['Solicita', t.solicitante], ['Para cuándo', t.fecha ? fechaCorta_(t.fecha) : 'Sin fecha'],
      ['Ingreso', fechaCorta_(t.ingreso.slice(0, 10)) + t.ingreso.slice(10)], ['Estado', t.estado]];
    const html = '<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">' +
      datos.map(function (p) {
        return '<tr><td style="padding:8px 16px 8px 0;vertical-align:top;color:#5b7286;white-space:nowrap">' + p[0] +
          '</td><td style="padding:8px 0;vertical-align:top;color:#0b3654">' + html_(p[1]).replace(/\n/g, '<br>') + '</td></tr>';
      }).join('') + '</table>' +
      (otros.length ? '<h2 style="font-size:16px;margin:28px 0 8px;color:#005289">También tienes pendiente</h2>' + tabla_(otros) : '');
    const plano = datos.map(function (p) { return p[0] + ': ' + p[1]; }).join('\n') +
      (otros.length ? '\n\nTambién tienes pendiente:\n' + textoLista_(otros) : '');
    enviar_(config_().correo, t.id + ' · ' + t.tipo + ' · ' + t.area, 'Requerimiento ' + t.id, html, plano);
    enviado = true;
  } catch (err) {
    console.error('Correo de ' + t.id + ': ' + err);
  }
  t.correo = enviado ? 'Enviado' : 'Sin enviar';
  try {
    conCandado_(function () {
      hoja_().getRange(buscar_(t.id).numeroFila, COLUMNAS.length).setValue(t.correo);
    });
  } catch (err) {
    console.error('Estado del correo de ' + t.id + ': ' + err);
  }
  return enviado;
}

function enviar_(para, asunto, titulo, html, plano) {
  const url = PropertiesService.getScriptProperties().getProperty('URL');
  const panel = url ? url + '?vista=admin' : '';
  MailApp.sendEmail({
    to: para,
    subject: asunto.replace(/\s+/g, ' ').slice(0, 200),
    name: 'Requerimientos de Marketing',
    body: titulo + '\n\n' + plano + (panel ? '\n\nAbrir el panel: ' + panel : ''),
    htmlBody: '<div style="font-family:Lexend,Arial,sans-serif;font-size:14px;line-height:1.5;color:#0b3654;max-width:640px">' +
      '<div style="height:4px;background:#df1783"></div>' +
      '<h1 style="font-size:22px;margin:24px 0 12px;color:#df1783">' + html_(titulo) + '</h1>' + html +
      (panel ? '<p style="margin:28px 0"><a href="' + html_(panel) + '" style="background:#005289;color:#ffffff;' +
        'padding:12px 20px;border-radius:24px;text-decoration:none;font-weight:bold">Abrir el panel</a></p>' : '') + '</div>'
  });
}

function pendientes_() {
  return leerTickets_().filter(function (t) { return ESTADOS_ABIERTOS.indexOf(t.estado) >= 0; })
    .sort(function (a, b) { return (a.fecha || '9999').localeCompare(b.fecha || '9999') || a.ingreso.localeCompare(b.ingreso); });
}

function tabla_(tickets) {
  const hoy = hoy_(), max = 25;
  return '<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">' +
    tickets.slice(0, max).map(function (t) {
      const vencido = t.fecha && t.fecha < hoy;
      return '<tr><td style="padding:10px 12px 10px 0;border-top:1px solid #d9e4ec;vertical-align:top;white-space:nowrap"><b>' + html_(t.id) +
        '</b></td><td style="padding:10px 12px 10px 0;border-top:1px solid #d9e4ec;vertical-align:top"><b>' + html_(t.tipo) + '</b> · ' + html_(t.area) +
        '<br><span style="color:#5b7286">' + html_(resumen_(t.detalle)) + '</span></td>' +
        '<td style="padding:10px 0;border-top:1px solid #d9e4ec;vertical-align:top;white-space:nowrap;' + (vencido ? 'color:#c01070;font-weight:bold' : '') + '">' +
        html_(t.fecha ? (vencido ? 'Venció el ' : '') + fechaCorta_(t.fecha) : 'Sin fecha') + '</td></tr>';
    }).join('') + '</table>' + (tickets.length > max ? '<p>Y ' + (tickets.length - max) + ' más en el panel.</p>' : '');
}

function textoLista_(tickets) {
  return tickets.slice(0, 25).map(function (t) {
    return '- ' + t.id + ' · ' + t.tipo + ' · ' + t.area + ' · ' + (t.fecha ? fechaCorta_(t.fecha) : 'Sin fecha') + '\n  ' + resumen_(t.detalle);
  }).join('\n') + (tickets.length > 25 ? '\nY ' + (tickets.length - 25) + ' más en el panel.' : '');
}

function cuantas_(n) { return n + (n === 1 ? ' actividad pendiente' : ' actividades pendientes'); }
function resumen_(s) { s = s.replace(/\s+/g, ' '); return s.length > 140 ? s.slice(0, 137) + '…' : s; }

function programarRecordatorio_(c) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'recordatorioDiario') ScriptApp.deleteTrigger(t);
  });
  if (c.recordatorio) {
    ScriptApp.newTrigger('recordatorioDiario').timeBased().inTimezone(ZONA).everyDays(1).atHour(c.hora).create();
  }
}

/* ───────────── Datos ───────────── */

function libro_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('HOJA_ID');
  if (id) return SpreadsheetApp.openById(id);
  const libro = SpreadsheetApp.create('Requerimientos de Marketing — Tickets');
  const hoja = libro.getSheets()[0].setName(HOJA);
  hoja.getRange(1, 1, 1, COLUMNAS.length).setValues([COLUMNAS]).setFontWeight('bold').setBackground('#df1783').setFontColor('#ffffff');
  hoja.setFrozenRows(1);
  hoja.setColumnWidth(5, 420);
  props.setProperty('HOJA_ID', libro.getId());
  return libro;
}

function hoja_() {
  const h = libro_().getSheetByName(HOJA);
  if (!h) fallar_('No se encontró la pestaña "' + HOJA + '" en la hoja de tickets.');
  return h;
}

function leerTickets_() {
  const h = hoja_(), ultima = h.getLastRow();
  if (ultima < 2) return [];
  return h.getRange(2, 1, ultima - 1, COLUMNAS.length).getDisplayValues()
    .filter(function (f) { return f[0]; }).map(ticket_);
}

function buscar_(id) {
  const h = hoja_(), ultima = h.getLastRow();
  if (ultima > 1) {
    const filas = h.getRange(2, 1, ultima - 1, COLUMNAS.length).getDisplayValues();
    for (let i = 0; i < filas.length; i++) {
      if (filas[i][0] === String(id)) return { numeroFila: i + 2, ticket: ticket_(filas[i]) };
    }
  }
  fallar_('No se encontró el ticket ' + id + '.');
}

function ticket_(f) {
  const t = {};
  CAMPOS.forEach(function (c, i) { t[c] = String(f[i]); });
  return t;
}

/** El apóstrofo inicial obliga a Sheets a guardar texto: evita que "=…" se ejecute como fórmula. */
function fila_(t) {
  return CAMPOS.map(function (c) { return t[c] ? "'" + t[c] : ''; });
}

function config_() {
  const guardada = PropertiesService.getScriptProperties().getProperty('CONFIG');
  return Object.assign({}, CONFIG_INICIAL, guardada ? JSON.parse(guardada) : {});
}

function lista_(valores, nombre) {
  const vistos = {}, limpia = [];
  (Array.isArray(valores) ? valores : []).forEach(function (v) {
    const s = texto_(v).replace(/\s+/g, ' ');
    if (s && !vistos[s.toLowerCase()]) { vistos[s.toLowerCase()] = true; limpia.push(s); }
  });
  if (!limpia.length) fallar_('Deja al menos una opción en la lista de ' + nombre + '.');
  if (limpia.length > 30) fallar_('La lista de ' + nombre + ' admite hasta 30 opciones.');
  if (limpia.some(function (s) { return s.length > 60; })) fallar_('Cada opción admite hasta 60 caracteres.');
  return limpia;
}

/* ───────────── Seguridad y utilidades ───────────── */

function guardarClave_(clave) {
  const sal = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperties({ CLAVE_SAL: sal, CLAVE_HASH: hash_(clave, sal) });
}

function claveCorrecta_(clave) {
  const p = PropertiesService.getScriptProperties();
  const guardado = p.getProperty('CLAVE_HASH');
  return !!guardado && typeof clave === 'string' && clave !== '' && hash_(clave, p.getProperty('CLAVE_SAL')) === guardado;
}

function hash_(clave, sal) {
  return Utilities.base64Encode(Utilities.computeHmacSha256Signature(clave, sal, Utilities.Charset.UTF_8));
}

/** Cambia cada vez que se cambia la clave; así las sesiones anteriores dejan de valer. */
function epoca_() { return PropertiesService.getScriptProperties().getProperty('CLAVE_SAL'); }

function exigirSesion_(token) {
  const valida = typeof token === 'string' && token.length > 40 &&
    CacheService.getScriptCache().get('sesion:' + token) === epoca_();
  if (!valida) {
    const e = new Error('Tu sesión terminó. Ingresa de nuevo.');
    e.publico = true;
    e.sesion = true;
    throw e;
  }
}

function limitarIngresos_() {
  const cache = CacheService.getScriptCache();
  const clave = 'ingresos:' + Utilities.formatDate(new Date(), ZONA, 'yyyyMMddHH');
  const n = Number(cache.get(clave) || 0);
  if (n >= MAX_TICKETS_POR_HORA) fallar_('Se recibieron demasiados requerimientos en esta hora. Intenta más tarde.');
  cache.put(clave, String(n + 1), 3600);
}

function conCandado_(fn) {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(20000)) fallar_('El sistema está ocupado. Intenta de nuevo en unos segundos.');
  try { return fn(); } finally { SpreadsheetApp.flush(); candado.releaseLock(); }
}

function responder_(fn) {
  try {
    return Object.assign({ ok: true }, fn());
  } catch (e) {
    if (!e.publico) console.error(e && e.stack || e);
    return { ok: false, sesion: !!e.sesion, error: e.publico ? e.message : 'Ocurrió un error inesperado. Intenta de nuevo.' };
  }
}

function fallar_(mensaje) {
  const e = new Error(mensaje);
  e.publico = true;
  throw e;
}

function recordarUrl_() {
  const url = ScriptApp.getService().getUrl();
  const props = PropertiesService.getScriptProperties();
  if (url && /\/exec$/.test(url) && props.getProperty('URL') !== url) props.setProperty('URL', url);
}

function texto_(v) { return typeof v === 'string' ? v.trim() : ''; }
function hoy_() { return Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd'); }
function ahora_() { return Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HH:mm'); }
function fechaCorta_(f) { return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f.split('-').reverse().join('/') : f; }
function esFecha_(f) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return false;
  const d = new Date(f + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === f;
}
function html_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
