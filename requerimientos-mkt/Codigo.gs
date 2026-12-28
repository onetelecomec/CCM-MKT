/**
 * Requerimientos de Marketing — ONE Telecom
 *
 * Primera vez, y cada vez que se instale una versión nueva: ejecutar instalar()
 * desde el editor. Las claves que falten aparecen en el registro de ejecución.
 *
 * OJO: en Apps Script toda función global SIN guion bajo final puede ser llamada
 * por cualquier visitante del sitio. Lo interno termina en "_"; lo público valida
 * sus datos y lo de administrador exige una sesión.
 */

const ZONA = 'America/Guayaquil';
const HOJA = 'Tickets';
const HOJA_HISTORIAL = 'Historial';
// Las columnas nuevas van siempre al final: así los tickets anteriores siguen siendo válidos.
const COLUMNAS = ['N.º', 'Ingreso', 'Área', 'Requerimiento', 'Detalle', 'Solicitante', 'Fecha requerida', 'Estado',
  'Notas de Marketing', 'Última actualización', 'Correo', 'Email del solicitante', 'Responsable'];
const CAMPOS = ['id', 'ingreso', 'area', 'tipo', 'detalle', 'solicitante', 'fecha', 'estado',
  'notas', 'actualizado', 'correo', 'email', 'responsable'];
const COLUMNAS_HISTORIAL = ['Ticket', 'Fecha', 'Quién', 'Acción', 'Mensaje', 'Adjuntos', 'Correo'];
const ESTADOS = ['Pendiente', 'En proceso', 'Terminado', 'Cancelado'];
const ESTADOS_ABIERTOS = ['Pendiente', 'En proceso'];

const USUARIOS = [
  { id: 'andres', nombre: 'Andrés Naranjo' },
  { id: 'diego', nombre: 'Diego Cedeño' },
  { id: 'veronica', nombre: 'Verónica Gómez' },
  { id: 'jesus', nombre: 'Jesús Zambrano' }
];

/** Valores de fábrica: [requerimiento, responsable]. Después se cambian desde el panel. */
const CONFIG_INICIAL = {
  departamentos: [
    depto_('Cobranza', [
      ['Animaciones', 'jesus'], ['Campaña táctica de preventiva', 'diego'], ['IVR', 'jesus'], ['Post estático', 'andres']]),
    depto_('Comercial', [
      ['Actualización de material BTL y PoP', 'veronica'], ['Benchmarketing actual', 'diego'],
      ['Cambios en la oferta comercial', 'veronica'], ['Cuñas', 'jesus'], ['Editables de planes actualizados', 'diego'],
      ['Implementación o edición de anuncios', 'diego'], ['Perifoneos', 'jesus'],
      ['Renovación de diseño de oficinas', 'veronica'], ['Renovación de vía pública (vallas, buses y otros)', 'veronica'],
      ['Revisión de presupuestos', 'veronica']]),
    depto_('Operaciones', [['Comunicados de cortes fortuitos', 'andres']]),
    depto_('Contact Center', [
      ['Campañas de fidelización', 'veronica'], ['Campañas de servicio al cliente', 'diego'],
      ['Renovación de habladores', 'andres'], ['Otros tipos de comunicación', 'diego']]),
    depto_('Logística y bodega', [
      ['Brandeo de Vans, camionetas y otros vehículos', 'veronica'], ['Diseño de rosetas y otros stickers', 'andres'],
      ['Retiro de encomienda en bodega', 'diego']]),
    depto_('Talento Humano', [
      ['Creación de FanPage para asesores / distribuidores', 'diego'], ['Diseño de editables para reclutamiento', 'andres'],
      ['Diseño de pie de firma', 'andres'], ['Diseño de post para LinkedIn', 'andres']])
  ],
  correo: 'requerimientosmkt@one.com.ec',
  correos: {}, // correo de cada administrador, por id
  recordatorio: true,
  hora: 8,
  maxPorDia: 2, // requerimientos de un mismo responsable para el mismo día; 0 = sin límite
  // Feriados nacionales de Ecuador que caen entre semana, ya trasladados. Se editan en el panel.
  feriados: [
    { fecha: '2027-01-01', nombre: 'Año Nuevo' }, { fecha: '2027-02-08', nombre: 'Carnaval' }, { fecha: '2027-02-09', nombre: 'Carnaval' },
    { fecha: '2027-03-26', nombre: 'Viernes Santo' }, { fecha: '2027-04-30', nombre: 'Día del Trabajo' },
    { fecha: '2027-05-24', nombre: 'Batalla de Pichincha' }, { fecha: '2027-08-09', nombre: 'Primer Grito de Independencia' },
    { fecha: '2027-10-08', nombre: 'Independencia de Guayaquil' }, { fecha: '2027-11-01', nombre: 'Independencia de Cuenca' },
    { fecha: '2027-11-02', nombre: 'Día de los Difuntos' }
  ]
};

/**
 * Pistas para saber si el detalle concuerda con el requerimiento: [claras, leves], separadas por coma,
 * sin tildes ni eñes. Cualquiera indica concordancia con lo elegido;
 * para proponer otro requerimiento hace falta al menos una clara. "*" acepta cualquier terminación y el plural ya se incluye.
 * Los requerimientos que no estén aquí se reconocen por las palabras de su nombre.
 */
const PISTAS = {
  'Animaciones': ['animacion, animad*, animar, motion, gif', 'video, reel, dinamic*, movimiento'],
  'Campaña táctica de preventiva': ['preventiva', 'vencimiento, vencer, vence, mora, recordatorio, recordar, pago, pagar, factura, cobranza, deuda'],
  'IVR': ['ivr, contestador*, menu telefonico, mensaje de espera, audio de espera, grabacion telefonica, central telefonica, al llamar', 'llamada, llamar, llaman, telefonic*, grabacion, grabar, saludo, locucion, mensaje, menu, escuchar'],
  'Post estático': ['post, posteo, publicacion en redes, arte para redes, arte para instagram, arte para facebook', 'publicacion, publicar, arte, diseno, disenar, grafica, instagram, facebook, whatsapp, historia, imagen, redes'],
  'Actualización de material BTL y PoP': ['btl, pop, material publicitario, afiche, volante, roll up, rollup, activacion, inflable, carpa', 'flyer, banner, stand, evento, feria, impreso, imprimir, impresion, material, punto de venta'],
  'Benchmarketing actual': ['benchmark*, competencia, competidor*', 'comparativ*, comparar, mercado, precio, analisis'],
  'Cambios en la oferta comercial': ['oferta comercial, cambio de oferta, cambio de precio, cambiar el precio, cambiar los precios, cambio* en la promocion, modificar la promocion, cambiar la promocion', 'promocion, promo, oferta, descuento, precio, plan, combo, tarifa, megas'],
  'Cuñas': ['cuna, radial*, emisora, jingle', 'radio, spot, locucion, audio, segundos'],
  'Editables de planes actualizados': ['editable de plan, editable de los planes, planes editables, tabla de planes, portafolio de planes', 'editable, plan, tarifa, megas, tabla'],
  'Implementación o edición de anuncios': ['anuncio, pauta, pautar, meta ads, facebook ads, google ads, tiktok ads, ads', 'campana, segmentacion, publicidad, facebook, instagram, tiktok, google, redes, lead'],
  'Perifoneos': ['perifone*, parlante, megafono, altavoz, altavoces', 'recorrido, recorrer, audio, locucion, barrio, sector, promocion, promo'],
  'Renovación de diseño de oficinas': ['diseno de oficina, diseno de la oficina, fachada, rotulo, letrero, senaletica, remodela*', 'oficina, agencia, local, pintura, pintar, vinil*'],
  'Renovación de vía pública (vallas, buses y otros)': ['valla, via publica, bus, mupi, gigantografia, publicidad exterior', 'parada, carretera, avenida, lona'],
  'Revisión de presupuestos': ['presupuest*', 'costo, cotizacion, gasto, inversion, dinero, valor'],
  'Comunicados de cortes fortuitos': ['corte fortuito, cortes fortuitos, corte de fibra, corte programado, cortes programados, mantenimiento programado, comunicado de corte, comunicado del corte, comunicado por corte, caida del servicio, interrupcion, intermitencia', 'sin servicio, corte, comunicado, comunicar, informar, afectacion, afectad*, falla, mantenimiento, fibra'],
  'Campañas de fidelización': ['fideliza*, lealtad, referido, retencion, cliente antiguo, clientes antiguos', 'premio, beneficio, sorteo, aniversario, cumpleanos, campana, cliente'],
  'Campañas de servicio al cliente': ['servicio al cliente, atencion al cliente, canales de atencion', 'reclamo, encuesta, soporte, satisfaccion, campana, cliente, atencion'],
  'Renovación de habladores': ['hablador*', 'escritorio, mostrador, acrilico'],
  'Otros tipos de comunicación': ['', ''],
  'Brandeo de Vans, camionetas y otros vehículos': ['brande*, vehiculo, vehicular*, camioneta, furgoneta, vans', 'moto, auto, carro, unidad'],
  'Diseño de rosetas y otros stickers': ['roseta, sticker, adhesivo, calcomania', 'etiqueta, impresion, imprimir'],
  'Retiro de encomienda en bodega': ['encomienda, courier, servientrega, retirar un paquete, retirar el paquete, retiro de paquete', 'bodega, retiro, retirar, recoger, paquete, envio, llego, llegaron, caja'],
  'Creación de FanPage para asesores / distribuidores': ['fanpage, fan page, pagina de facebook', 'asesor, distribuidor, pagina, facebook'],
  'Diseño de editables para reclutamiento': ['recluta*, vacante, oferta laboral, ofertas laborales, oferta de trabajo, oferta de empleo, hoja de vida, hojas de vida, postula*, contratar personal, buscamos personal', 'empleo, personal, candidato, asesor, vendedor, tecnico, contratar, trabajo'],
  'Diseño de pie de firma': ['pie de firma, firma de correo, firma del correo, firma para correo, firma para el correo, firma de email', 'firma, correo, email, cargo'],
  'Diseño de post para LinkedIn': ['linkedin, linked in', 'post, publicacion, publicar']
};
const PALABRAS_COMUNES = ['diseno', 'creacion', 'renovacion', 'revision', 'cambios', 'cambio', 'otros', 'otras', 'tipos', 'para', 'del', 'los', 'las', 'con', 'por', 'una', 'actual'];

const EXTENSIONES = ['doc', 'docx', 'pdf', 'xls', 'xlsx', 'mp4', 'mp3', 'wav', 'ai', 'jpg', 'jpeg', 'png'];
const MAX_ARCHIVO = 40 * 1024 * 1024;        // Google corta las subidas en 50 MB
const MAX_ADJUNTO_CORREO = 17 * 1024 * 1024; // en total por correo; lo demás va como enlace
const MAX_ADJUNTOS = 10;
const MAX_DETALLE = 4000;
const MAX_TICKETS_POR_HORA = 60;
const MAX_INTENTOS_CLAVE = 10;
const DURACION_SESION = 6 * 60 * 60; // segundos (máximo que permite CacheService)

/* ───────────── Instalación ───────────── */

/** Se puede repetir sin riesgo: solo crea lo que falte y conserva los tickets. */
function instalar() {
  const props = PropertiesService.getScriptProperties();
  const libro = libro_();
  encabezado_(libro.getSheetByName(HOJA), COLUMNAS);
  encabezado_(libro.getSheetByName(HOJA_HISTORIAL) || libro.insertSheet(HOJA_HISTORIAL), COLUMNAS_HISTORIAL);
  const c = config_();
  // Completa los requerimientos guardados sin responsable cuando el valor de fábrica sí tiene uno.
  c.departamentos.forEach(function (d) {
    const base = CONFIG_INICIAL.departamentos.filter(function (x) { return x.nombre === d.nombre; })[0];
    d.tipos.forEach(function (t) {
      const inicial = base && base.tipos.filter(function (x) { return x.nombre === t.nombre; })[0];
      if (!t.responsable && inicial) t.responsable = inicial.responsable;
    });
  });
  props.setProperty('CONFIG', JSON.stringify(c));
  carpeta_();
  programarRecordatorio_(c);
  // La clave única de la primera versión ya no se usa: ahora hay una por persona.
  props.deleteProperty('CLAVE_HASH');
  props.deleteProperty('CLAVE_SAL');
  console.log('Hoja con los tickets: ' + libro.getUrl());
  USUARIOS.forEach(function (u) {
    if (props.getProperty('CLAVE_' + u.id)) {
      console.log(u.nombre + ': ya tiene clave y no se cambió.');
    } else {
      const clave = Utilities.getUuid().replace(/-/g, '').slice(0, 14);
      guardarClave_(u.id, clave);
      console.log('CLAVE DE ' + u.nombre + ': ' + clave);
    }
  });
  console.log('Cada persona puede cambiar su clave en Configuración. Si alguien la olvida, borra su propiedad ' +
    'CLAVE_… en Configuración del proyecto y ejecuta instalar otra vez.');
}

/* ───────────── Sitio ───────────── */

function doGet(e) {
  recordarUrl_();
  const pagina = HtmlService.createTemplateFromFile('Index');
  pagina.vista = e && e.parameter && e.parameter.vista === 'admin' ? 'admin' : 'form';
  pagina.pase = String(e && e.parameter && e.parameter.pase || '').slice(0, 100);
  pagina.ticket = String(e && e.parameter && e.parameter.ticket || '').slice(0, 20);
  pagina.logo = LOGO_PNG;
  return pagina.evaluate()
    .setTitle('Requerimientos de Marketing | ONE Telecom')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function obtenerOpciones() {
  return responder_(function () {
    return {
      departamentos: config_().departamentos.map(function (d) {
        return { nombre: d.nombre, tipos: d.tipos };
      }),
      usuarios: USUARIOS, hoy: hoy_(), maxDetalle: MAX_DETALLE, diasLlenos: diasLlenos_(), feriados: config_().feriados
    };
  });
}

function crearTicket(datos) {
  return responder_(function () {
    const d = datos || {};
    const area = texto_(d.area), detalle = texto_(d.detalle);
    let tipo = texto_(d.tipo), nota = '';
    const solicitante = texto_(d.solicitante), email = texto_(d.email).toLowerCase(), fecha = texto_(d.fecha);

    if (texto_(d.sitioWeb)) fallar_('No se pudo registrar el requerimiento.'); // trampa para robots
    let req = requerimiento_(area, tipo);
    if (!req.departamento) fallar_('Selecciona el departamento que solicita.');
    if (!req.tipo) fallar_('Selecciona un requerimiento de ese departamento.');
    if (!detalle) fallar_('El detalle del requerimiento es obligatorio.');
    if (detalle.length > MAX_DETALLE) fallar_('El detalle supera los ' + MAX_DETALLE + ' caracteres.');
    if (!solicitante) fallar_('Escribe tu nombre.');
    if (solicitante.length > 100) fallar_('El nombre es demasiado largo.');
    if (!esCorreo_(email)) fallar_('Escribe un email válido.');
    if (fecha && !esFecha_(fecha)) fallar_('La fecha no es válida.');
    if (fecha && fecha < hoy_()) fallar_('La fecha requerida no puede ser anterior a hoy.');
    if (fecha && esFinDeSemana_(fecha)) fallar_('Los sábados y domingos no laboramos. Elige un día de lunes a viernes.');
    const feriado = fecha && feriado_(fecha);
    if (feriado) fallar_('El ' + fechaCorta_(fecha) + ' es feriado (' + feriado.nombre + '). Elige otro día.');

    // Si el detalle no concuerda con lo elegido, primero se pregunta; el ticket aún no se crea.
    const mejor = sugerencia_(area, tipo, detalle);
    if (mejor && d.respuesta === 'cambiar') {
      nota = 'Eligió "' + tipo + '", pero el detalle corresponde a "' + mejor.nombre + '" y aceptó el cambio.';
      tipo = mejor.nombre;
      req = { departamento: req.departamento, tipo: mejor }; // el departamento sigue siendo el que solicita
    } else if (mejor && d.respuesta === 'mantener') {
      nota = 'Por el detalle podría ser "' + mejor.nombre + '", pero la persona mantuvo "' + tipo + '".';
    } else if (mejor) {
      return { sugerencia: mejor.nombre, responsable: mejor.responsable };
    }

    const ticket = conCandado_(function () {
      // Dentro del candado: dos personas no pueden tomar a la vez el último cupo de un día.
      if (fecha && (diasLlenos_()[req.tipo.responsable || ''] || []).indexOf(fecha) >= 0) {
        fallar_('El ' + fechaCorta_(fecha) + ' ya está completo para ese requerimiento. Elige otro día.');
      }
      limitarIngresos_();
      const props = PropertiesService.getScriptProperties();
      const n = Number(props.getProperty('ULTIMO') || 0) + 1;
      props.setProperty('ULTIMO', String(n));
      const t = {
        id: 'MKT-' + ('0000' + n).slice(-Math.max(4, String(n).length)), ingreso: ahora_(), area: area, tipo: tipo,
        detalle: detalle, solicitante: solicitante, fecha: fecha, estado: 'Pendiente', notas: '', actualizado: '',
        correo: 'Sin enviar', email: email, responsable: nombreDe_(req.tipo.responsable)
      };
      hoja_(HOJA).appendRow(fila_(CAMPOS.map(function (c) { return t[c]; })));
      return t;
    });
    // El ticket ya quedó guardado: si un correo falla, no se pierde.
    avisarNuevo_(ticket);
    const confirmado = confirmarSolicitante_(ticket);
    anotar_(ticket.id, solicitante, 'Creó el ticket', nota, [], confirmado ? 'Enviado' : 'Sin enviar');
    return { id: ticket.id, email: email, confirmado: confirmado };
  });
}

/* ───────────── Administración ───────────── */

function iniciarSesion(usuario, clave) {
  return responder_(function () { return { token: nuevaSesion_(autenticar_(usuario, clave).id) }; });
}

function cerrarSesion(token) {
  return responder_(function () {
    CacheService.getScriptCache().remove('sesion:' + String(token));
    return {};
  });
}

function cargarPanel(token) {
  return responder_(function () {
    const yo = exigirSesion_(token);
    return { yo: yo.nombre, usuarios: USUARIOS, tickets: leerTickets_().reverse(), config: config_(), estados: ESTADOS,
      abiertos: ESTADOS_ABIERTOS, hoy: hoy_(), hoja: libro_().getUrl(), extensiones: EXTENSIONES,
      maxArchivo: MAX_ARCHIVO, maxAdjuntos: MAX_ADJUNTOS };
  });
}

function verHistorial(token, id) {
  return responder_(function () {
    exigirSesion_(token);
    return { historial: filas_(HOJA_HISTORIAL, COLUMNAS_HISTORIAL.length)
      .filter(function (f) { return f[0] === String(id); })
      .map(function (f) {
        return { fecha: f[1], quien: f[2], accion: f[3], mensaje: f[4], adjuntos: leerAdjuntos_(f[5]), correo: f[6] };
      }).reverse() };
  });
}

/** Corrige los datos del ticket. No avisa al solicitante. */
function actualizarTicket(token, id, cambios) {
  return responder_(function () {
    const yo = exigirSesion_(token), d = cambios || {};
    const nuevo = modificar_(id, function (t) {
      const area = texto_(d.area), tipo = texto_(d.tipo), detalle = texto_(d.detalle), notas = texto_(d.notas);
      const solicitante = texto_(d.solicitante), email = texto_(d.email).toLowerCase(), fecha = texto_(d.fecha);
      // Se admite conservar un requerimiento que ya no esté en la lista.
      if ((area !== t.area || tipo !== t.tipo) && !requerimiento_(area, tipo).tipo) fallar_('Selecciona un requerimiento de ese departamento.');
      if (!detalle) fallar_('El detalle del requerimiento es obligatorio.');
      if (detalle.length > MAX_DETALLE || notas.length > MAX_DETALLE) fallar_('El texto es demasiado largo.');
      if (!solicitante || solicitante.length > 100) fallar_('Revisa el nombre del solicitante.');
      if (email !== t.email && !esCorreo_(email)) fallar_('El email del solicitante no es válido.');
      if (fecha && fecha !== t.fecha && !esFecha_(fecha)) fallar_('La fecha no es válida.');
      return { area: area, tipo: tipo, detalle: detalle, solicitante: solicitante, email: email, fecha: fecha, notas: notas };
    });
    anotar_(id, yo.nombre, 'Editó los datos', '', [], '');
    return { ticket: nuevo };
  });
}

/** Pasa el ticket a otro administrador y le avisa por correo. */
function delegarTicket(token, id, usuario, nota) {
  return responder_(function () {
    const yo = exigirSesion_(token), u = usuario_(usuario), comentario = texto_(nota);
    if (!u) fallar_('Selecciona a quién delegar.');
    if (comentario.length > MAX_DETALLE) fallar_('La nota es demasiado larga.');
    const nuevo = modificar_(id, function (t) {
      if (t.responsable === u.nombre) fallar_(u.nombre + ' ya es responsable de este ticket.');
      return { responsable: u.nombre };
    });
    const correoUsuario = config_().correos[u.id];
    // Solo a quien recibe el ticket: el correo general ya tuvo el aviso cuando se creó.
    const enviado = !!correoUsuario && intentar_('Delegación de ' + id, function () {
      const datos = datosTicket_(nuevo);
      enviar_({
        para: [correoUsuario], asunto: nuevo.id + ' delegado a ' + u.nombre + ' · ' + nuevo.tipo,
        titulo: nuevo.id + ': nuevo responsable', panel: true,
        html: parrafo_(yo.nombre + ' delegó este requerimiento a ' + u.nombre + '.') + (comentario ? cita_(comentario) : '') + ficha_(datos),
        plano: yo.nombre + ' delegó este requerimiento a ' + u.nombre + '.\n' + (comentario ? '\n' + comentario + '\n' : '') + '\n' + plano_(datos)
      });
    });
    anotar_(id, yo.nombre, 'Delegó a ' + u.nombre, comentario, [], enviado ? 'Enviado' : 'Sin enviar');
    return { ticket: nuevo, enviado: enviado, sinCorreo: !correoUsuario };
  });
}

/**
 * Recibe UN archivo desde un <form> con token, id y archivo. Se guarda en Drive;
 * al solicitante le llega cuando se envía la actualización con responderTicket().
 */
function subirAdjunto(form) {
  return responder_(function () {
    const f = form || {};
    exigirSesion_(f.token);
    const id = buscar_(f.id).ticket.id, blob = f.archivo;
    if (!blob || typeof blob.getName !== 'function' || !blob.getName()) fallar_('No se recibió el archivo.');
    const nombre = blob.getName().replace(/[\u0000-\u001f|\\/]+/g, ' ').trim().slice(-120);
    const extension = (nombre.match(/\.([a-z0-9]+)$/i) || ['', ''])[1].toLowerCase();
    if (EXTENSIONES.indexOf(extension) < 0) fallar_('"' + nombre + '" no es un formato permitido (Word, PDF, Excel, MP4, MP3, WAV, AI, JPG o PNG).');
    const archivo = carpetaTicket_(id).createFile(blob.setName(nombre));
    if (archivo.getSize() > MAX_ARCHIVO) {
      archivo.setTrashed(true);
      fallar_('"' + nombre + '" pesa demasiado. Compártelo con una URL.');
    }
    compartir_(archivo);
    CacheService.getScriptCache().put('adjunto:' + archivo.getId(), id, DURACION_SESION);
    return { archivo: { id: archivo.getId(), nombre: nombre } };
  });
}

/** Envía una actualización al solicitante: mensaje, estado, archivos ya subidos y URLs. */
function responderTicket(token, id, datos) {
  return responder_(function () {
    const yo = exigirSesion_(token), d = datos || {};
    const mensaje = texto_(d.mensaje), estado = texto_(d.estado);
    const urls = (Array.isArray(d.urls) ? d.urls : []).map(texto_).filter(String);
    const ids = (Array.isArray(d.archivos) ? d.archivos : []).map(texto_).filter(String);
    const antes = buscar_(id).ticket;

    if (!esCorreo_(antes.email)) fallar_('Este ticket no tiene el email del solicitante. Agrégalo en "Editar datos del ticket".');
    if (ESTADOS.indexOf(estado) < 0) fallar_('Selecciona un estado válido.');
    if (mensaje.length > MAX_DETALLE) fallar_('El mensaje es demasiado largo.');
    if (urls.length + ids.length > MAX_ADJUNTOS) fallar_('Puedes enviar hasta ' + MAX_ADJUNTOS + ' adjuntos por actualización.');
    urls.forEach(function (u) { if (!esUrl_(u)) fallar_('Esta URL no es válida: ' + u.slice(0, 80)); });
    if (!mensaje && !urls.length && !ids.length && estado === antes.estado) fallar_('Escribe un mensaje, agrega un adjunto o cambia el estado.');

    const cache = CacheService.getScriptCache();
    const archivos = ids.map(function (a) {
      // Solo archivos subidos a ESTE ticket: así nadie puede enviar otro documento del Drive.
      if (cache.get('adjunto:' + a) !== antes.id) fallar_('Un archivo ya no está disponible. Vuelve a adjuntarlo.');
      return DriveApp.getFileById(a);
    });
    const adjuntos = archivos.map(function (a) { return { nombre: a.getName(), url: a.getUrl() }; })
      .concat(urls.map(function (u) { return { nombre: u, url: u }; }));

    const nuevo = modificar_(id, function () { return { estado: estado }; });
    const enviado = intentar_('Actualización de ' + id, function () {
      let libre = MAX_ADJUNTO_CORREO;
      const pegados = archivos.filter(function (a) {
        const cabe = a.getSize() <= libre;
        if (cabe) libre -= a.getSize();
        return cabe;
      }).map(function (a) { return a.getBlob(); });
      const resumen = [['Requerimiento', nuevo.tipo], ['Estado', nuevo.estado], ['Responsable', nuevo.responsable || yo.nombre]];
      enviar_({
        para: [nuevo.email], responderA: config_().correo, adjuntos: pegados,
        asunto: 'Actualización de tu ticket ' + nuevo.id + ' · ' + nuevo.tipo,
        titulo: 'Tu ticket ' + nuevo.id + ' tiene una actualización',
        html: (mensaje ? cita_(mensaje) : '') + ficha_(resumen) + enlaces_(adjuntos),
        plano: (mensaje ? mensaje + '\n\n' : '') + plano_(resumen) + (adjuntos.length ? '\n\nAdjuntos:\n' +
          adjuntos.map(function (a) { return a.nombre === a.url ? '- ' + a.url : '- ' + a.nombre + ': ' + a.url; }).join('\n') : '')
      });
    });
    anotar_(id, yo.nombre, estado === antes.estado ? 'Envió una actualización' : 'Cambió el estado a ' + estado,
      mensaje, adjuntos, enviado ? 'Enviado' : 'Sin enviar');
    return { ticket: nuevo, enviado: enviado };
  });
}

function reenviarCorreo(token, id) {
  return responder_(function () {
    exigirSesion_(token);
    const ticket = buscar_(id).ticket;
    if (!avisarNuevo_(ticket)) fallar_('No se pudo enviar el correo. Puede haberse agotado el cupo diario de Google.');
    return { ticket: ticket };
  });
}

function guardarConfiguracion(token, nueva) {
  return responder_(function () {
    exigirSesion_(token);
    const n = nueva || {}, correos = {};
    USUARIOS.forEach(function (u) {
      const correo = texto_(n.correos && n.correos[u.id]).toLowerCase();
      if (correo && !esCorreo_(correo)) fallar_('El correo de ' + u.nombre + ' no es válido.');
      if (correo) correos[u.id] = correo;
    });
    const c = { departamentos: departamentos_(n.departamentos), correo: texto_(n.correo).toLowerCase(), correos: correos,
      recordatorio: n.recordatorio === true, hora: Number(n.hora), maxPorDia: typeof n.maxPorDia === 'number' ? n.maxPorDia : NaN,
      feriados: feriados_(n.feriados) };
    if (!esCorreo_(c.correo)) fallar_('El correo de avisos no es válido.');
    if (!(c.hora >= 0 && c.hora <= 23 && c.hora % 1 === 0)) fallar_('La hora no es válida.');
    if (!(c.maxPorDia >= 0 && c.maxPorDia <= 50 && c.maxPorDia % 1 === 0)) fallar_('El máximo por día debe ser un número entre 0 y 50.');
    const json = JSON.stringify(c);
    // Google admite 9 KB por propiedad; las tildes ocupan 2 bytes.
    if (unescape(encodeURIComponent(json)).length > 8800) fallar_('La lista es demasiado larga. Quita algunos requerimientos o feriados pasados.');
    PropertiesService.getScriptProperties().setProperty('CONFIG', json);
    programarRecordatorio_(c);
    return { config: c };
  });
}

function cambiarClave(token, actual, nueva) {
  return responder_(function () {
    const yo = exigirSesion_(token);
    if (!claveCorrecta_(yo.id, actual)) fallar_('La clave actual no es correcta.');
    if (String(nueva || '').length < 10) fallar_('La clave nueva debe tener al menos 10 caracteres.');
    guardarClave_(yo.id, String(nueva)); // cierra también las demás sesiones de esa persona
    abrirSesion_(token, yo.id);
    return {};
  });
}

/* ───────────── Aplicación de escritorio ───────────── */

/**
 * La aplicación de Windows habla con el sitio por aquí. "entrar" cambia la clave por una llave propia de esa
 * computadora; las demás acciones exigen esa llave. Cambiar la clave desconecta todas las computadoras de la persona.
 */
function doPost(e) {
  const r = responder_(function () {
    let d;
    try { d = JSON.parse(e.postData.contents) || {}; } catch (x) { fallar_('Solicitud no válida.'); }
    if (d.accion === 'usuarios') return { usuarios: USUARIOS };
    if (d.accion === 'entrar') {
      const u = autenticar_(d.usuario, d.clave);
      return { llave: conectarEquipo_(u.id), nombre: u.nombre, cursor: hoja_(HOJA_HISTORIAL).getLastRow() };
    }
    const yo = exigirEquipo_(d.llave);
    if (d.accion === 'novedades') return novedades_(yo, d.cursor);
    if (d.accion === 'pase') {
      const pase = Utilities.getUuid() + Utilities.getUuid();
      CacheService.getScriptCache().put('pase:' + pase, yo.id, 120);
      return { pase: pase };
    }
    if (d.accion === 'salir') {
      guardarEquipos_(yo.id, equipos_(yo.id).filter(function (h) { return h !== huella_(d.llave); }));
      return {};
    }
    fallar_('Solicitud no válida.');
  });
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

/** Cambia un pase de un solo uso, que la aplicación pone en la dirección, por una sesión del panel. */
function canjearPase(pase) {
  return responder_(function () {
    const cache = CacheService.getScriptCache(), clave = 'pase:' + String(pase);
    const u = conCandado_(function () {
      const id = cache.get(clave);
      cache.remove(clave);
      return usuario_(id);
    });
    if (!u) fallar_('Ingresa con tu clave.');
    return { token: nuevaSesion_(u.id) };
  });
}

/** Lo ocurrido desde la última consulta: tickets nuevos y los que le delegaron a esta persona. */
function novedades_(yo, cursor) {
  const h = hoja_(HOJA_HISTORIAL), ultima = h.getLastRow();
  const desde = Math.max(typeof cursor === 'number' && cursor >= 1 && cursor <= ultima ? Math.floor(cursor) : ultima, ultima - 200, 1);
  if (desde >= ultima) return { novedades: [], cursor: ultima };
  const tickets = {};
  leerTickets_().forEach(function (t) { tickets[t.id] = t; });
  const lista = h.getRange(desde + 1, 1, ultima - desde, COLUMNAS_HISTORIAL.length).getDisplayValues().map(function (f) {
    const t = tickets[f[0]], delegado = f[3] === 'Delegó a ' + yo.nombre;
    if (!t || (f[3] !== 'Creó el ticket' && !(delegado && f[2] !== yo.nombre))) return null;
    return { clase: delegado ? 'delegado' : 'nuevo', id: t.id, tipo: t.tipo, area: t.area, quien: f[2],
      responsable: t.responsable, mio: t.responsable === yo.nombre, nota: delegado ? f[4].slice(0, 200) : '' };
  }).filter(Boolean);
  return { novedades: lista, cursor: ultima };
}

const MAX_EQUIPOS = 5; // por persona; al conectar otra computadora se olvida la más antigua

function conectarEquipo_(id) {
  const llave = id + '.' + Utilities.getUuid() + Utilities.getUuid();
  conCandado_(function () { guardarEquipos_(id, equipos_(id).concat(huella_(llave)).slice(-MAX_EQUIPOS)); });
  return llave;
}
function exigirEquipo_(llave) {
  const u = usuario_(String(llave || '').split('.')[0]);
  if (!u || equipos_(u.id).indexOf(huella_(llave)) < 0) fallarSesion_();
  return u;
}
/** Solo se guarda la huella: con ella no se puede reconstruir la llave. */
function huella_(llave) { return hash_(String(llave), 'equipo'); }
function equipos_(id) { return JSON.parse(PropertiesService.getScriptProperties().getProperty('EQUIPOS_' + id) || '[]'); }
function guardarEquipos_(id, lista) { PropertiesService.getScriptProperties().setProperty('EQUIPOS_' + id, JSON.stringify(lista)); }

/* ───────────── Correos ───────────── */

/** La ejecuta el activador diario. Llamada desde el sitio no hace nada. */
function recordatorioDiario(e) {
  const uid = e && String(e.triggerUid || '');
  const esActivador = uid && ScriptApp.getProjectTriggers().some(function (t) { return t.getUniqueId() === uid; });
  if (!esActivador) return;
  const c = config_();
  if (!c.recordatorio || !iniciaSemana_(hoy_())) return;
  const abiertos = pendientes_();
  if (!abiertos.length) return;
  enviar_({
    para: [c.correo], asunto: 'Recordatorio: ' + cuantas_(abiertos.length) + ' de Marketing',
    titulo: 'Actividades pendientes', panel: true,
    html: parrafo_('Hay ' + cuantas_(abiertos.length) + '.') + tabla_(abiertos),
    plano: 'Hay ' + cuantas_(abiertos.length) + ':\n\n' + textoLista_(abiertos)
  });
}

/** Avisa a Marketing y al responsable. Anota el resultado y devuelve true si salió. */
function avisarNuevo_(t) {
  const enviado = intentar_('Correo de ' + t.id, function () {
    const otros = pendientes_().filter(function (x) { return x.id !== t.id; });
    const datos = datosTicket_(t);
    enviar_({
      // Solo al correo general: es un grupo que ya incluye a los responsables.
      para: [config_().correo], responderA: esCorreo_(t.email) ? t.email : '',
      asunto: t.id + ' · ' + t.tipo + ' · ' + t.area, titulo: 'Requerimiento ' + t.id, panel: true,
      html: ficha_(datos) + (otros.length ? subtitulo_('También hay pendiente') + tabla_(otros) : ''),
      plano: plano_(datos) + (otros.length ? '\n\nTambién hay pendiente:\n' + textoLista_(otros) : '')
    });
  });
  t.correo = enviado ? 'Enviado' : 'Sin enviar';
  intentar_('Estado del correo de ' + t.id, function () {
    conCandado_(function () {
      hoja_(HOJA).getRange(buscar_(t.id).numeroFila, CAMPOS.indexOf('correo') + 1).setValue(t.correo);
    });
  });
  return enviado;
}

/**
 * Confirmación al solicitante. A propósito NO repite el nombre ni el detalle: el formulario es
 * público y, si los repitiera, serviría para enviar textos ajenos a cualquier dirección.
 */
function confirmarSolicitante_(t) {
  return intentar_('Confirmación de ' + t.id, function () {
    const datos = [['Ticket', t.id], ['Departamento', t.area], ['Requerimiento', t.tipo], ['Responsable', t.responsable || 'Por asignar'],
      ['Para cuándo', t.fecha ? fechaCorta_(t.fecha) : 'Sin fecha'], ['Estado', t.estado]];
    const intro = 'Marketing recibió tu requerimiento. Te escribiremos a este correo cuando haya novedades.';
    enviar_({ para: [t.email], responderA: config_().correo, asunto: 'Recibimos tu requerimiento ' + t.id,
      titulo: 'Recibimos tu requerimiento', html: parrafo_(intro) + ficha_(datos), plano: intro + '\n\n' + plano_(datos) });
  });
}

/** m: para[], asunto, titulo, html, plano, y opcionales panel, responderA y adjuntos. */
function enviar_(m) {
  const url = PropertiesService.getScriptProperties().getProperty('URL');
  const panel = m.panel && url ? url + '?vista=admin' : '';
  const correo = {
    to: m.para.filter(function (p, i, todos) { return p && todos.indexOf(p) === i; }).join(','),
    subject: m.asunto.replace(/\s+/g, ' ').slice(0, 200),
    name: 'Marketing ONE Telecom',
    body: m.titulo + '\n\n' + m.plano + (panel ? '\n\nAbrir el panel: ' + panel : ''),
    inlineImages: { logo: Utilities.newBlob(Utilities.base64Decode(LOGO_PNG), 'image/png', 'one-telecom.png') },
    htmlBody: '<div style="font-family:Lexend,Arial,sans-serif;font-size:14px;line-height:1.5;color:#0b3654;max-width:640px">' +
      '<img src="cid:logo" alt="ONE Telecom" width="140" style="display:block;margin:8px 0 20px">' +
      '<div style="height:4px;background:#df1783"></div>' +
      '<h1 style="font-size:22px;line-height:1.3;margin:24px 0 12px;color:#df1783">' + html_(m.titulo) + '</h1>' + m.html +
      (panel ? '<p style="margin:28px 0"><a href="' + html_(panel) + '" style="background:#005289;color:#ffffff;' +
        'padding:12px 20px;border-radius:24px;text-decoration:none;font-weight:bold">Abrir el panel</a></p>' : '') + '</div>'
  };
  if (m.responderA) correo.replyTo = m.responderA;
  if (m.adjuntos && m.adjuntos.length) correo.attachments = m.adjuntos;
  MailApp.sendEmail(correo);
}

function datosTicket_(t) {
  return [['Departamento', t.area], ['Requerimiento', t.tipo], ['Responsable', t.responsable || 'Sin asignar'], ['Detalle', t.detalle],
    ['Solicita', t.solicitante + (t.email ? ' (' + t.email + ')' : '')], ['Para cuándo', t.fecha ? fechaCorta_(t.fecha) : 'Sin fecha'],
    ['Ingreso', fechaCorta_(t.ingreso.slice(0, 10)) + t.ingreso.slice(10)], ['Estado', t.estado]];
}
function plano_(datos) { return datos.map(function (p) { return p[0] + ': ' + p[1]; }).join('\n'); }
function ficha_(datos) {
  return '<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">' + datos.map(function (p) {
    return '<tr><td style="padding:8px 16px 8px 0;vertical-align:top;color:#5b7286;white-space:nowrap;width:1%">' + p[0] +
      '</td><td style="padding:8px 0;vertical-align:top;color:#0b3654">' + saltos_(p[1]) + '</td></tr>';
  }).join('') + '</table>';
}
function parrafo_(s) { return '<p style="margin:0 0 16px">' + html_(s) + '</p>'; }
function subtitulo_(s) { return '<h2 style="font-size:16px;margin:28px 0 8px;color:#005289">' + html_(s) + '</h2>'; }
function cita_(s) { return '<div style="background:#f1f7fb;border-radius:12px;padding:16px 18px;margin:0 0 16px">' + saltos_(s) + '</div>'; }
function saltos_(s) { return html_(s).replace(/\n/g, '<br>'); }
function enlaces_(adjuntos) {
  return adjuntos.length ? subtitulo_('Adjuntos') + adjuntos.map(function (a) {
    return '<p style="margin:0 0 8px;word-break:break-word"><a href="' + html_(a.url) + '" style="color:#005289;font-weight:bold">' + html_(a.nombre) + '</a></p>';
  }).join('') : '';
}

function pendientes_() {
  return leerTickets_().filter(function (t) { return ESTADOS_ABIERTOS.indexOf(t.estado) >= 0; })
    .sort(function (a, b) { return (a.fecha || '9999').localeCompare(b.fecha || '9999') || a.ingreso.localeCompare(b.ingreso); });
}

function tabla_(tickets) {
  const hoy = hoy_(), max = 25, celda = 'border-top:1px solid #d9e4ec;vertical-align:top;';
  return '<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">' +
    tickets.slice(0, max).map(function (t) {
      const vencido = t.fecha && t.fecha < hoy;
      return '<tr><td style="padding:10px 12px 10px 0;white-space:nowrap;' + celda + '"><b>' + html_(t.id) +
        '</b></td><td style="padding:10px 12px 10px 0;' + celda + '"><b>' + html_(t.tipo) + '</b><br>' + html_(t.area) + ', a cargo de ' +
        html_(t.responsable || 'nadie todavía') + '<br><span style="color:#5b7286">' + html_(resumen_(t.detalle)) + '</span></td>' +
        '<td style="padding:10px 0;white-space:nowrap;' + celda + (vencido ? 'color:#c01070;font-weight:bold' : '') + '">' +
        html_(t.fecha ? (vencido ? 'Venció el ' : '') + fechaCorta_(t.fecha) : 'Sin fecha') + '</td></tr>';
    }).join('') + '</table>' + (tickets.length > max ? '<p>Y ' + (tickets.length - max) + ' más en el panel.</p>' : '');
}

function textoLista_(tickets) {
  return tickets.slice(0, 25).map(function (t) {
    return '- ' + t.id + ' · ' + t.tipo + ' · ' + t.area + ' · ' + (t.responsable || 'Sin asignar') + ' · ' +
      (t.fecha ? fechaCorta_(t.fecha) : 'Sin fecha') + '\n  ' + resumen_(t.detalle);
  }).join('\n') + (tickets.length > 25 ? '\nY ' + (tickets.length - 25) + ' más en el panel.' : '');
}

function cuantas_(n) { return n + (n === 1 ? ' actividad pendiente' : ' actividades pendientes'); }
function resumen_(s) { s = s.replace(/\s+/g, ' '); return s.length > 140 ? s.slice(0, 137) + '…' : s; }

/** Un fallo de correo no debe deshacer lo que ya se guardó. */
function intentar_(que, fn) {
  try { fn(); return true; } catch (e) { console.error(que + ': ' + e); return false; }
}

function programarRecordatorio_(c) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'recordatorioDiario') ScriptApp.deleteTrigger(t);
  });
  if (c.recordatorio) {
    // Se revisa a diario y se envía una vez por semana: así el lunes feriado pasa al martes.
    ScriptApp.newTrigger('recordatorioDiario').timeBased().inTimezone(ZONA).everyDays(1).atHour(c.hora).create();
  }
}

/* ───────────── Datos ───────────── */

function libro_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('HOJA_ID');
  if (id) return SpreadsheetApp.openById(id);
  const libro = SpreadsheetApp.create('Requerimientos de Marketing — Tickets');
  libro.getSheets()[0].setName(HOJA).setColumnWidth(5, 420);
  props.setProperty('HOJA_ID', libro.getId());
  return libro;
}

function encabezado_(hoja, columnas) {
  hoja.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold').setBackground('#df1783').setFontColor('#ffffff');
  hoja.setFrozenRows(1);
}

function hoja_(nombre) {
  const h = libro_().getSheetByName(nombre);
  if (!h) throw new Error('Falta la pestaña "' + nombre + '" en la hoja de tickets. Ejecuta instalar.');
  return h;
}

function filas_(nombre, columnas) {
  const h = hoja_(nombre), ultima = h.getLastRow();
  return ultima < 2 ? [] : h.getRange(2, 1, ultima - 1, columnas).getDisplayValues();
}

/** El requerimiento que mejor concuerda con el detalle, o null si el elegido es razonable o hay dudas. */
function sugerencia_(area, tipo, detalle) {
  const texto = ' ' + simple_(detalle) + ' ';
  if (pistasEn_(tipo, texto).total) return null;
  const opciones = [];
  config_().departamentos.forEach(function (d) {
    d.tipos.forEach(function (t) {
      const p = pistasEn_(t.nombre, texto);
      if (t.nombre !== tipo && p.claras) opciones.push({ tipo: t, orden: p.total * 2 + (d.nombre === area ? 1 : 0) });
    });
  });
  opciones.sort(function (a, b) { return b.orden - a.orden; });
  if (!opciones.length || (opciones[1] && opciones[1].orden === opciones[0].orden && opciones[1].tipo.nombre !== opciones[0].tipo.nombre)) return null;
  return opciones[0].tipo;
}

function pistasEn_(tipo, texto) {
  const pistas = PISTAS[tipo] || [simple_(tipo),
    simple_(tipo).split(' ').filter(function (p) { return p.length > 2 && PALABRAS_COMUNES.indexOf(p) < 0; }).join(',')];
  const n = pistas.map(function (lista) {
    return lista.split(',').filter(function (p) {
      p = p.trim();
      return p && new RegExp(' ' + p.replace(/\*/g, '[a-z0-9]*') + (p.slice(-1) === '*' ? '' : '(s|es)?') + ' ').test(texto);
    }).length;
  });
  return { claras: n[0], total: n[0] * 2 + n[1] };
}

/** Minúsculas, sin tildes, eñes ni signos. */
function simple_(t) {
  return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** El primer día laborable de la semana: el lunes o, si es feriado, el siguiente que no lo sea. */
function iniciaSemana_(hoy) {
  const d = new Date(hoy + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); // lunes de esta semana
  while (feriado_(d.toISOString().slice(0, 10))) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10) === hoy && !esFinDeSemana_(hoy);
}

function esFinDeSemana_(fecha) {
  return new Date(fecha + 'T00:00:00Z').getUTCDay() % 6 === 0;
}

/** Por responsable (id, o '' si no tiene): días desde hoy que ya no admiten más. Los cancelados liberan su cupo. */
function diasLlenos_() {
  const maximo = config_().maxPorDia, hoy = hoy_(), cuenta = {}, llenos = {};
  if (!maximo) return llenos;
  leerTickets_().forEach(function (t) {
    if (!(t.fecha >= hoy) || t.estado === 'Cancelado') return;
    const u = usuarioPorNombre_(t.responsable), id = u ? u.id : '';
    cuenta[id] = cuenta[id] || {};
    cuenta[id][t.fecha] = (cuenta[id][t.fecha] || 0) + 1;
  });
  Object.keys(cuenta).forEach(function (id) {
    llenos[id] = Object.keys(cuenta[id]).filter(function (f) { return cuenta[id][f] >= maximo; }).sort();
  });
  return llenos;
}

function feriado_(fecha) {
  return config_().feriados.filter(function (x) { return x.fecha === fecha; })[0];
}

function feriados_(lista) {
  if (!Array.isArray(lista)) fallar_('La lista de feriados no es válida.');
  const vistos = {};
  const limpia = lista.map(function (x) { return { fecha: texto_(x && x.fecha), nombre: texto_(x && x.nombre).replace(/\s+/g, ' ') }; })
    .filter(function (x) { return x.fecha || x.nombre; });
  limpia.forEach(function (x) {
    if (!esFecha_(x.fecha)) fallar_('Completa la fecha del feriado "' + x.nombre + '".');
    if (!x.nombre) fallar_('Escribe el nombre del feriado del ' + fechaCorta_(x.fecha) + '.');
    if (x.nombre.length > 60) fallar_('El nombre de un feriado es demasiado largo.');
    if (vistos[x.fecha]) fallar_('El ' + fechaCorta_(x.fecha) + ' está repetido en los feriados.');
    vistos[x.fecha] = true;
  });
  return limpia.sort(function (a, b) { return a.fecha.localeCompare(b.fecha); });
}

function leerTickets_() {
  return filas_(HOJA, COLUMNAS.length).filter(function (f) { return f[0]; }).map(ticket_);
}

function buscar_(id) {
  const filas = filas_(HOJA, COLUMNAS.length);
  for (let i = 0; i < filas.length; i++) {
    if (filas[i][0] === String(id)) return { numeroFila: i + 2, ticket: ticket_(filas[i]) };
  }
  fallar_('No se encontró el ticket ' + String(id).slice(0, 20) + '.');
}

/** Lee, cambia y guarda un ticket sin que otra persona lo pise a la vez. */
function modificar_(id, cambiar) {
  return conCandado_(function () {
    const pos = buscar_(id);
    const nuevo = Object.assign({}, pos.ticket, cambiar(pos.ticket), { actualizado: ahora_() });
    hoja_(HOJA).getRange(pos.numeroFila, 1, 1, COLUMNAS.length).setValues([fila_(CAMPOS.map(function (c) { return nuevo[c]; }))]);
    return nuevo;
  });
}

function anotar_(id, quien, accion, mensaje, adjuntos, correo) {
  intentar_('Historial de ' + id, function () {
    conCandado_(function () {
      hoja_(HOJA_HISTORIAL).appendRow(fila_([id, ahora_(), quien, accion, mensaje,
        adjuntos.map(function (a) { return a.nombre + ' | ' + a.url; }).join('\n'), correo]));
    });
  });
}

function leerAdjuntos_(celda) {
  return celda.split('\n').map(function (l) {
    const i = l.lastIndexOf(' | ');
    return { nombre: l.slice(0, i), url: l.slice(i + 3) };
  }).filter(function (a) { return a.nombre && esUrl_(a.url); });
}

function ticket_(f) {
  const t = {};
  CAMPOS.forEach(function (c, i) { t[c] = String(f[i]); });
  return t;
}

/** El apóstrofo inicial obliga a Sheets a guardar texto: evita que "=…" se ejecute como fórmula. */
function fila_(valores) {
  return valores.map(function (v) { return v ? "'" + v : ''; });
}

function carpeta_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('CARPETA_ID');
  if (id) return DriveApp.getFolderById(id);
  const carpeta = DriveApp.createFolder('Requerimientos de Marketing — Adjuntos');
  props.setProperty('CARPETA_ID', carpeta.getId());
  return carpeta;
}

function carpetaTicket_(id) {
  const raiz = carpeta_(), hay = raiz.getFoldersByName(id);
  return hay.hasNext() ? hay.next() : raiz.createFolder(id);
}

/** Para que el solicitante y los demás administradores puedan abrir el archivo con su enlace. */
function compartir_(archivo) {
  const ver = DriveApp.Permission.VIEW;
  intentar_('Compartir con enlace', function () { archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, ver); }) ||
    intentar_('Compartir con la organización', function () { archivo.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, ver); });
}

function config_() {
  const guardada = JSON.parse(PropertiesService.getScriptProperties().getProperty('CONFIG') || '{}');
  const c = {};
  Object.keys(CONFIG_INICIAL).forEach(function (k) { c[k] = k in guardada ? guardada[k] : CONFIG_INICIAL[k]; });
  return c;
}

function depto_(nombre, tipos) {
  return { nombre: nombre, tipos: tipos.map(function (t) { return { nombre: t[0], responsable: t[1] }; }) };
}

function requerimiento_(area, tipo) {
  const d = config_().departamentos.filter(function (x) { return x.nombre === area; })[0];
  return { departamento: d, tipo: d && d.tipos.filter(function (x) { return x.nombre === tipo; })[0] };
}

function departamentos_(lista) {
  const limpiar = function (v) { return texto_(v).replace(/\s+/g, ' '); };
  const unicos = function (elementos, donde) {
    const vistos = {};
    elementos.forEach(function (x) {
      const k = x.nombre.toLowerCase();
      if (vistos[k]) fallar_('"' + x.nombre + '" está repetido en ' + donde + '.');
      if (x.nombre.length > 80) fallar_('Cada nombre admite hasta 80 caracteres.');
      vistos[k] = true;
    });
    return elementos;
  };
  const deptos = unicos((Array.isArray(lista) ? lista : []).map(function (d) {
    const nombre = limpiar(d && d.nombre);
    const tipos = unicos((d && Array.isArray(d.tipos) ? d.tipos : []).map(function (t) {
      return { nombre: limpiar(t && t.nombre), responsable: usuario_(t && t.responsable) ? t.responsable : '' };
    }).filter(function (t) { return t.nombre; }), nombre);
    if (!nombre && tipos.length) fallar_('Escribe el nombre de cada departamento.');
    if (nombre && !tipos.length) fallar_('Agrega al menos un requerimiento en ' + nombre + '.');
    return { nombre: nombre, tipos: tipos };
  }).filter(function (d) { return d.nombre; }), 'la lista de departamentos');
  if (!deptos.length) fallar_('Deja al menos un departamento.');
  return deptos;
}

/* ───────────── Seguridad y utilidades ───────────── */

function usuario_(id) { return USUARIOS.filter(function (u) { return u.id === id; })[0]; }
function usuarioPorNombre_(nombre) { return USUARIOS.filter(function (u) { return u.nombre === nombre; })[0]; }
function nombreDe_(id) { const u = usuario_(id); return u ? u.nombre : ''; }

function guardarClave_(usuario, clave) {
  const sal = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty('CLAVE_' + usuario, JSON.stringify({ sal: sal, hash: hash_(clave, sal) }));
  guardarEquipos_(usuario, []); // desconecta también sus aplicaciones de escritorio
}

function leerClave_(usuario) {
  return JSON.parse(PropertiesService.getScriptProperties().getProperty('CLAVE_' + usuario) || 'null');
}

function claveCorrecta_(usuario, clave) {
  const c = leerClave_(usuario);
  return !!c && typeof clave === 'string' && clave !== '' && hash_(clave, c.sal) === c.hash;
}

function hash_(clave, sal) {
  return Utilities.base64Encode(Utilities.computeHmacSha256Signature(clave, sal, Utilities.Charset.UTF_8));
}

/** La sesión guarda la sal: al cambiar la clave, las sesiones anteriores dejan de valer. */
/** Comprueba la clave, con bloqueo tras varios intentos fallidos. */
function autenticar_(usuario, clave) {
  const u = usuario_(usuario);
  if (!u) fallar_('Selecciona tu nombre.');
  const cache = CacheService.getScriptCache();
  const fallos = Number(cache.get('fallos:' + u.id) || 0);
  if (fallos >= MAX_INTENTOS_CLAVE) fallar_('Demasiados intentos. Espera 10 minutos.');
  if (!claveCorrecta_(u.id, clave)) {
    cache.put('fallos:' + u.id, String(fallos + 1), 600);
    fallar_('Clave incorrecta.');
  }
  cache.remove('fallos:' + u.id);
  return u;
}

function nuevaSesion_(id) {
  const token = Utilities.getUuid() + Utilities.getUuid();
  abrirSesion_(token, id);
  return token;
}

function abrirSesion_(token, usuario) {
  CacheService.getScriptCache().put('sesion:' + token, usuario + '|' + leerClave_(usuario).sal, DURACION_SESION);
}

function exigirSesion_(token) {
  const dato = typeof token === 'string' && token.length > 40 && CacheService.getScriptCache().get('sesion:' + token);
  const partes = dato ? dato.split('|') : [], u = usuario_(partes[0]), clave = u && leerClave_(u.id);
  if (!clave || clave.sal !== partes[1]) {
    fallarSesion_();
  }
  return u;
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

function fallarSesion_() {
  const e = new Error('Tu sesión terminó. Ingresa de nuevo.');
  e.publico = true;
  e.sesion = true;
  throw e;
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

function esCorreo_(v) { return v.length <= 120 && /^[^\s@,;<>"'()]+@[^\s@,;<>"'()]+\.[^\s@,;<>"'()]+$/.test(v); }
function esUrl_(v) { return v.length <= 1000 && /^https?:\/\/[^\s"<>|]+$/i.test(v); }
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

const LOGO_PNG = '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';
