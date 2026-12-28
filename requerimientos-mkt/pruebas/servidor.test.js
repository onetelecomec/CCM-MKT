// node --test pruebas/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), crear = require('./simulador');
const BASE = { area: 'Cobranza', tipo: 'IVR', detalle: 'Cambiar saludo', solicitante: 'Ana', email: 'ana@one.com.ec', fecha: '' };
const MKT = 'requerimientosmkt@one.com.ec';
function listo() {
  const s = crear(); s.fijarReloj(Date.parse('2026-12-22T15:00:00Z')); s.llamar('instalar');
  s.claves = Object.fromEntries([...s.registro.join('\n').matchAll(/CLAVE DE (.+?): (\w+)/g)].map(m => [m[1], m[2]]));
  const ids = { diego: 'Diego Cedeño', andres: 'Andrés Naranjo', veronica: 'Verónica Gómez', jesus: 'Jesús Zambrano' };
  s.entrar = (u = 'diego') => s.llamar('iniciarSesion', u, s.claves[ids[u]]).token;
  s.config = t => s.llamar('cargarPanel', t).config;
  return s;
}

test('los requerimientos y responsables coinciden con las tablas de Marketing', () => {
  const s = listo(), t = s.entrar(), nombre = Object.fromEntries(s.llamar('obtenerOpciones').usuarios.map(u => [u.id, u.nombre]));
  const real = {}; s.config(t).departamentos.forEach(d => d.tipos.forEach(x => { (real[nombre[x.responsable] || 'NADIE'] ||= []).push(x.nombre); }));
  Object.values(real).forEach(l => l.sort());
  const orden = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.sort()]));
  assert.deepEqual(real, orden({
    'Andrés Naranjo': ['Post estático', 'Diseño de post para LinkedIn', 'Comunicados de cortes fortuitos', 'Diseño de editables para reclutamiento', 'Diseño de rosetas y otros stickers', 'Renovación de habladores', 'Diseño de pie de firma'],
    'Diego Cedeño': ['Campaña táctica de preventiva', 'Benchmarketing actual', 'Editables de planes actualizados', 'Implementación o edición de anuncios', 'Campañas de servicio al cliente', 'Retiro de encomienda en bodega', 'Creación de FanPage para asesores / distribuidores', 'Otros tipos de comunicación'],
    'Jesús Zambrano': ['IVR', 'Animaciones', 'Perifoneos', 'Cuñas'],
    'Verónica Gómez': ['Campañas de fidelización', 'Cambios en la oferta comercial', 'Revisión de presupuestos', 'Renovación de diseño de oficinas', 'Renovación de vía pública (vallas, buses y otros)', 'Brandeo de Vans, camionetas y otros vehículos', 'Actualización de material BTL y PoP']
  }));
  assert.deepEqual(s.llamar('obtenerOpciones').departamentos.map(d => [d.nombre, d.tipos.length]),
    [['Cobranza', 4], ['Comercial', 10], ['Operaciones', 1], ['Contact Center', 4], ['Logística y bodega', 3], ['Talento Humano', 4]]);
});

test('un ticket se asigna solo, avisa solo al correo general y confirma al solicitante', () => {
  const s = listo(), t = s.entrar(), c = s.config(t);
  assert.equal(s.llamar('guardarConfiguracion', t, { ...c, correos: { jesus: 'jesus@one.com.ec' } }).ok, true);
  assert.deepEqual(s.llamar('crearTicket', { ...BASE, fecha: '2026-12-30' }), { ok: true, id: 'MKT-0001', email: 'ana@one.com.ec', confirmado: true });
  assert.equal(s.filas()[1][12], 'Jesús Zambrano');
  const [aviso, conf] = s.correos;
  assert.equal(aviso.to, MKT, 'sin copia al responsable: ya está en el grupo'); assert.ok(!aviso.cc && !aviso.bcc); assert.equal(s.correos.length, 2); assert.match(aviso.body, /Responsable: Jesús Zambrano/); assert.match(aviso.body, /Cambiar saludo/); assert.equal(aviso.replyTo, 'ana@one.com.ec');
  assert.equal(conf.to, 'ana@one.com.ec'); assert.equal(conf.replyTo, MKT); assert.match(conf.body, /Responsable: Jesús Zambrano/);
  assert.ok(!/Cambiar saludo|Ana/.test(conf.body + conf.htmlBody), 'la confirmación no repite texto libre');
  assert.ok(!conf.body.includes('vista=admin')); assert.ok(aviso.inlineImages.logo);
});

test('el servidor exige departamento, requerimiento de ese departamento, detalle y email', () => {
  const s = listo();
  for (const malo of [{ detalle: '  \n ' }, { detalle: null }, { area: '' }, { area: 'Otra' }, { tipo: 'X' }, { tipo: 'Perifoneos' }, { solicitante: '' },
    { email: '' }, { email: 'ana' }, { email: 'a@b.c,otro@x.com' }, { email: null }, { fecha: '2026-12-21' }, { fecha: '2026-02-31' }, { detalle: 'x'.repeat(4001) }, { sitioWeb: 'spam' }]) {
    assert.equal(s.llamar('crearTicket', { ...BASE, ...malo }).ok, false, JSON.stringify(malo).slice(0, 60));
  }
  assert.equal(s.filas().length, 1); assert.equal(s.correos.length, 0);
});

test('la respuesta llega al solicitante con archivos y URL, y queda en el historial', () => {
  const s = listo(); s.llamar('crearTicket', BASE); const t = s.entrar('jesus'); s.correos.length = 0;
  const a = s.subir(t, 'MKT-0001', 'locución final.mp3'), g = s.subir(t, 'MKT-0001', 'video.mp4', null, 30 * 1024 * 1024);
  assert.equal(a.ok, true); assert.equal(s.archivos[a.archivo.id].carpeta, 'MKT-0001'); assert.equal(s.archivos[a.archivo.id].acceso, 'ENLACE');
  const r = s.llamar('responderTicket', t, 'MKT-0001', { estado: 'Terminado', mensaje: 'Listo <b>', archivos: [a.archivo.id, g.archivo.id], urls: ['https://drive.google.com/x'] });
  assert.equal(r.enviado, true); assert.equal(r.ticket.estado, 'Terminado');
  const m = s.correos[0];
  assert.equal(m.to, 'ana@one.com.ec'); assert.deepEqual(m.attachments.map(x => x.getName()), ['locución final.mp3'], 'el video pesado va solo como enlace');
  assert.match(m.body, /video\.mp4: https:\/\/drive/); assert.match(m.body, /- https:\/\/drive\.google\.com\/x/); assert.ok(m.htmlBody.includes('Listo &lt;b&gt;'));
  const h = s.llamar('verHistorial', t, 'MKT-0001').historial;
  assert.equal(h[0].accion, 'Cambió el estado a Terminado'); assert.equal(h[0].quien, 'Jesús Zambrano'); assert.equal(h[0].adjuntos.length, 3); assert.equal(h[1].accion, 'Creó el ticket');
});

test('solo se aceptan los formatos pedidos y archivos subidos a ese ticket', () => {
  const s = listo(); s.llamar('crearTicket', BASE); s.llamar('crearTicket', BASE); const t = s.entrar();
  for (const n of ['a.doc', 'a.DOCX', 'a.pdf', 'a.xls', 'a.xlsx', 'a.mp4', 'a.mp3', 'a.wav', 'a.ai', 'a.JPG', 'a.jpeg', 'a.png']) assert.equal(s.subir(t, 'MKT-0001', n).ok, true, n);
  for (const n of ['a.exe', 'a.pdf.js', 'pdf', '']) assert.equal(s.subir(t, 'MKT-0001', n).ok, false, n);
  assert.equal(s.subir(t, 'MKT-0001', 'g.mp4', null, 41 * 1024 * 1024).ok, false); assert.equal(Object.values(s.archivos).at(-1).borrado, true);
  assert.equal(s.subir('x'.repeat(72), 'MKT-0001', 'a.pdf').sesion, true);
  const de1 = s.subir(t, 'MKT-0001', 'a.pdf').archivo.id;
  assert.equal(s.llamar('responderTicket', t, 'MKT-0002', { estado: 'Pendiente', archivos: [de1] }).ok, false);
  assert.equal(s.llamar('responderTicket', t, 'MKT-0001', { estado: 'Pendiente', urls: ['javascript:alert(1)'] }).ok, false);
  assert.equal(s.llamar('responderTicket', t, 'MKT-0001', { estado: 'Pendiente' }).ok, false);
  s.bloquearEnlace(true); assert.equal(s.archivos[s.subir(t, 'MKT-0001', 'a.pdf').archivo.id].acceso, 'DOMINIO');
});

test('un administrador delega y el nuevo responsable recibe el aviso', () => {
  const s = listo(), t = s.entrar('jesus'); s.llamar('crearTicket', BASE); s.correos.length = 0;
  let r = s.llamar('delegarTicket', t, 'MKT-0001', 'veronica', 'Te paso este');
  assert.equal(r.ticket.responsable, 'Verónica Gómez'); assert.equal(r.sinCorreo, true); assert.equal(s.correos.length, 0, 'sin correo registrado no se avisa al general');
  assert.equal(s.llamar('delegarTicket', t, 'MKT-0001', 'veronica', '').ok, false); assert.equal(s.llamar('delegarTicket', t, 'MKT-0001', 'nadie', '').ok, false);
  s.llamar('guardarConfiguracion', t, { ...s.config(t), correos: { diego: 'diego@one.com.ec' } });
  r = s.llamar('delegarTicket', t, 'MKT-0001', 'diego', 'Te paso este'); assert.equal(r.sinCorreo, false); assert.equal(r.enviado, true);
  assert.equal(s.correos.length, 1); assert.equal(s.correos[0].to, 'diego@one.com.ec', 'sin copia al correo general'); assert.ok(!s.correos[0].cc && !s.correos[0].bcc);
  assert.match(s.correos[0].body, /Te paso este/); assert.match(s.correos[0].body, /Estado: Pendiente/);
  assert.equal(s.historial().at(-1)[3], 'Delegó a Diego Cedeño');
});

test('si el correo falla nada se pierde y el aviso se puede reenviar', () => {
  const s = listo(); s.fallarCorreo(true);
  assert.equal(s.llamar('crearTicket', BASE).confirmado, false); assert.equal(s.filas()[1][10], 'Sin enviar');
  const t = s.entrar(), r = s.llamar('responderTicket', t, 'MKT-0001', { estado: 'En proceso', mensaje: 'Hola' });
  assert.equal(r.ok, true); assert.equal(r.enviado, false); assert.equal(s.filas()[1][7], 'En proceso');
  s.fallarCorreo(false); assert.equal(s.llamar('reenviarCorreo', t, 'MKT-0001').ticket.correo, 'Enviado');
});

test('no se ejecutan fórmulas ni HTML que escriba un visitante', () => {
  const s = listo(); s.llamar('crearTicket', { ...BASE, detalle: '=IMPORTXML("x")', solicitante: '<img src=x>' });
  assert.equal(s.filas()[1][4], '=IMPORTXML("x")'); assert.ok(!s.correos[0].htmlBody.includes('<img src=x'));
});

test('sin sesión no se puede leer ni editar nada', () => {
  const s = listo(); s.llamar('crearTicket', BASE);
  for (const t of [null, '', 'x'.repeat(72), { a: 1 }]) for (const f of ['cargarPanel', 'verHistorial', 'actualizarTicket', 'delegarTicket', 'responderTicket', 'reenviarCorreo', 'guardarConfiguracion', 'cambiarClave']) {
    const r = s.llamar(f, t, 'MKT-0001', {}); assert.equal(r.ok, false); assert.equal(r.sesion, true, f);
  }
  const n = s.correos.length;
  s.ctx.recordatorioDiario(); s.ctx.recordatorioDiario({ triggerUid: 'inventado' });
  assert.equal(s.correos.length, n, 'un visitante no puede disparar el recordatorio');
});

test('cada persona tiene su clave, con bloqueo tras 10 intentos', () => {
  const s = listo(); assert.equal(new Set(Object.values(s.claves)).size, 4);
  assert.equal(s.llamar('iniciarSesion', 'diego', s.claves['Jesús Zambrano']).ok, false);
  for (let i = 0; i < 10; i++) s.llamar('iniciarSesion', 'andres', 'mala');
  assert.match(s.llamar('iniciarSesion', 'andres', s.claves['Andrés Naranjo']).error, /Demasiados/); assert.ok(s.entrar('diego'));
  const a = s.entrar('diego'), b = s.entrar('diego'), c = s.entrar('jesus');
  assert.equal(s.llamar('cambiarClave', a, s.claves['Diego Cedeño'], 'clave-nueva-1').ok, true);
  assert.equal(s.llamar('cargarPanel', a).yo, 'Diego Cedeño'); assert.equal(s.llamar('cargarPanel', b).sesion, true); assert.equal(s.llamar('cargarPanel', c).ok, true);
});

test('se editan datos, departamentos y responsables', () => {
  const s = listo(); s.llamar('crearTicket', BASE); const t = s.entrar(), c = s.config(t);
  assert.equal(s.llamar('actualizarTicket', t, 'MKT-0001', { ...BASE, detalle: '' }).ok, false);
  assert.equal(s.llamar('actualizarTicket', t, 'MKT-0001', { ...BASE, area: 'Operaciones' }).ok, false);
  assert.equal(s.llamar('actualizarTicket', t, 'MKT-0001', { ...BASE, notas: 'ok' }).ticket.notas, 'ok');
  const nuevo = [{ nombre: 'Legal', tipos: [{ nombre: ' Avisos  legales ', responsable: 'andres' }, { nombre: '', responsable: '' }] }];
  assert.deepEqual(s.llamar('guardarConfiguracion', t, { ...c, departamentos: nuevo, hora: 10 }).config.departamentos, [{ nombre: 'Legal', tipos: [{ nombre: 'Avisos legales', responsable: 'andres' }] }]);
  assert.equal(s.activadores().length, 1); assert.equal(s.activadores()[0].hora, 10);
  assert.equal(s.llamar('actualizarTicket', t, 'MKT-0001', { ...BASE, notas: 'x' }).ok, true, 'conserva un requerimiento retirado');
  for (const malo of [{ departamentos: [] }, { departamentos: [{ nombre: 'A', tipos: [] }] }, { departamentos: [nuevo[0], nuevo[0]] }, { correo: 'x' }, { correos: { diego: 'x' } }, { hora: 30 }])
    assert.equal(s.llamar('guardarConfiguracion', t, { ...c, ...malo }).ok, false, JSON.stringify(malo));
});

test('actualizar desde la versión anterior conserva tickets, correo y hora', () => {
  const s = listo(), H = s.filas(); H.length = 0;
  H.push(['N.º', 'Ingreso', 'Área', 'Requerimiento', 'Detalle', 'Solicitante', 'Fecha requerida', 'Estado', 'Notas de Marketing', 'Última actualización', 'Correo'],
    ['MKT-0001', '2026-12-22 15:05', 'Cobranza', 'Campañas de Marketing', 'Solicito', 'Diego', '2026-12-30', 'Terminado', '', '2026-12-22 15:06', 'Enviado']);
  Object.assign(s.props, { ULTIMO: '1', CLAVE_HASH: 'x', CLAVE_SAL: 'y', CONFIG: JSON.stringify({ areas: ['Comercial'], tipos: ['IVR'], correo: 'otro@one.com.ec', recordatorio: false, hora: 9 }) });
  s.llamar('instalar'); const t = s.entrar(), p = s.llamar('cargarPanel', t);
  assert.equal(H[0].length, 13); assert.equal(s.props.CLAVE_HASH, undefined); assert.equal(p.config.departamentos.length, 6); assert.equal(p.config.correo, 'otro@one.com.ec'); assert.equal(p.config.hora, 9);
  assert.equal(p.tickets[0].estado, 'Terminado'); assert.equal(p.tickets[0].responsable, '');
  assert.match(s.llamar('responderTicket', t, 'MKT-0001', { estado: 'Pendiente' }).error, /email/);
  assert.equal(s.llamar('crearTicket', BASE).id, 'MKT-0002');
});

test('el recordatorio sale una vez por semana, el lunes, y solo con pendientes', () => {
  const s = listo(), dias = (desde, n) => { // simula el activador diario y devuelve los días en que envió
    const r = [];
    for (let k = 0; k < n; k++) {
      const d = new Date(Date.parse(desde + 'T13:00:00Z') + k * 864e5), antes = s.correos.length;
      s.fijarReloj(+d); s.ctx.recordatorioDiario({ triggerUid: 'uid-1' }); if (s.correos.length > antes) r.push(d.toISOString().slice(0, 10));
    }
    return r;
  };
  assert.deepEqual(dias('2026-12-28', 7), [], 'sin requerimientos no envía');
  s.fijarReloj(Date.parse('2026-12-22T15:00:00Z')); s.llamar('crearTicket', { ...BASE, fecha: '2026-12-22' }); s.correos.length = 0;
  assert.deepEqual(dias('2026-12-23', 20), ['2026-12-28', '2027-01-04', '2027-01-11']);
  assert.match(s.correos[0].subject, /1 actividad pendiente/); assert.match(s.correos[0].htmlBody, /Venció el 22\/12\/2026/); assert.match(s.correos[0].body, /Jesús Zambrano/); assert.equal(s.correos[0].to, MKT);
  assert.deepEqual(dias('2027-02-08', 7), ['2027-02-10'], 'Carnaval: pasa al miércoles');
  const t = s.entrar(), c = s.config(t); s.llamar('guardarConfiguracion', t, { ...c, feriados: [8, 9, 10, 11, 12].map(n => ({ fecha: '2027-03-' + String(n).padStart(2, '0'), nombre: 'F' })) });
  assert.deepEqual(dias('2027-03-08', 7), [], 'semana entera de feriado');
  s.llamar('responderTicket', s.entrar(), 'MKT-0001', { estado: 'Terminado' });
  assert.deepEqual(dias('2027-03-15', 7), [], 'todo terminado: no envía');
});

test('instalar completa responsables vacíos sin tocar los cambiados', () => {
  const s = listo(), c = JSON.parse(s.props.CONFIG), tipo = n => c.departamentos.flatMap(d => d.tipos).find(x => x.nombre === n);
  tipo('Cuñas').responsable = ''; tipo('IVR').responsable = 'andres'; s.props.CONFIG = JSON.stringify(c); s.llamar('instalar');
  const f = s.config(s.entrar()).departamentos.flatMap(d => d.tipos), de = n => f.find(x => x.nombre === n).responsable;
  assert.equal(de('Cuñas'), 'jesus'); assert.equal(de('IVR'), 'andres');
});

test('dos requerimientos por día para cada responsable', () => {
  const s = listo(), t = s.entrar(), f = '2026-12-30', pedir = (fecha, x) => s.llamar('crearTicket', { ...BASE, fecha, ...x }), llenos = () => s.llamar('obtenerOpciones').diasLlenos;
  const andres = { tipo: 'Post estático', detalle: 'Un post' };
  pedir(f); assert.deepEqual(llenos().jesus, []); pedir(f, { tipo: 'Animaciones', detalle: 'Un video' }); assert.deepEqual(llenos().jesus, [f], 'suma todo lo que atiende la persona');
  assert.match(pedir(f).error, /30\/12\/2026 ya está completo/); assert.equal(s.filas().length, 3);
  assert.equal(pedir(f, andres).id, 'MKT-0003', 'otra persona sí tiene cupo'); assert.equal(pedir(f, andres).ok, true); assert.equal(pedir(f, andres).ok, false);
  for (let i = 0; i < 3; i++) assert.equal(pedir('').ok, true, 'sin fecha no hay límite');
  s.llamar('responderTicket', t, 'MKT-0001', { estado: 'Terminado' }); assert.deepEqual(llenos().jesus, [f], 'terminado sigue ocupando');
  s.llamar('delegarTicket', t, 'MKT-0001', 'veronica', ''); assert.deepEqual([llenos().jesus, llenos().veronica], [[], []], 'al delegar, el cupo pasa a la otra persona');
  s.llamar('responderTicket', t, 'MKT-0003', { estado: 'Cancelado' }); assert.deepEqual(llenos().andres, []);
  assert.equal(pedir(f, { detalle: 'Un sticker', respuesta: 'cambiar' }).ok, true, 'al reasignar cuenta para el nuevo responsable'); assert.deepEqual(llenos().andres, [f]);
  const c = s.config(t); assert.equal(c.maxPorDia, 2);
  for (const malo of [-1, 1.5, 'x', undefined, null, '', 51]) assert.equal(s.llamar('guardarConfiguracion', t, { ...c, maxPorDia: malo }).ok, false);
  s.llamar('guardarConfiguracion', t, { ...c, maxPorDia: 1 }); assert.deepEqual(llenos().jesus, [f]);
  s.llamar('guardarConfiguracion', t, { ...c, maxPorDia: 0 }); assert.deepEqual(llenos(), {});
});

test('los feriados se bloquean y se editan en el panel', () => {
  const s = listo(), t = s.entrar(), pedir = fecha => s.llamar('crearTicket', { ...BASE, fecha });
  assert.match(pedir('2027-01-01').error, /01\/01\/2027 es feriado \(Año Nuevo\)/); assert.equal(pedir('2027-01-04').ok, true);
  const c = s.config(t); assert.equal(c.feriados.length, 10);
  for (const x of c.feriados) assert.ok(!s.ctx.esFinDeSemana_(x.fecha) && s.ctx.esFecha_(x.fecha), x.fecha);
  for (const malo of [undefined, 'x', [{ fecha: '', nombre: 'X' }], [{ fecha: '2027-02-31', nombre: 'X' }], [{ fecha: '2027-07-23', nombre: '' }], [c.feriados[0], c.feriados[0]]])
    assert.equal(s.llamar('guardarConfiguracion', t, { ...c, feriados: malo }).ok, false, JSON.stringify(malo));
  const r = s.llamar('guardarConfiguracion', t, { ...c, feriados: [{ fecha: '2027-07-23', nombre: 'Cantonización' }, { fecha: '2026-12-23', nombre: 'Local' }, { fecha: '', nombre: '' }] });
  assert.deepEqual(r.config.feriados.map(x => x.fecha), ['2026-12-23', '2027-07-23']); assert.equal(pedir('2027-01-01').ok, true); assert.match(pedir('2027-07-23').error, /Cantonización/);
  const vieja = JSON.parse(s.props.CONFIG); delete vieja.maxPorDia; delete vieja.feriados; s.props.CONFIG = JSON.stringify(vieja);
  assert.equal(s.config(t).maxPorDia, 2, 'sin ejecutar instalar'); assert.equal(s.config(t).feriados.length, 10);
});

// Detalles escritos como lo haría una persona de cada área: [departamento, lo que necesita, detalle]
const EJEMPLOS = [
  ['Cobranza', 'Animaciones', 'Necesito un video animado de 15 segundos con el personaje'],
  ['Cobranza', 'Campaña táctica de preventiva', 'Mensajes de preventiva para clientes antes de la fecha de vencimiento'],
  ['Cobranza', 'IVR', 'Grabar el nuevo mensaje del contestador con las formas de pago'],
  ['Cobranza', 'Post estático', 'Un post para Instagram con las cuentas bancarias'],
  ['Comercial', 'Actualización de material BTL y PoP', 'Imprimir afiches y volantes para la feria de Machachi'],
  ['Comercial', 'Benchmarketing actual', 'Comparar nuestros precios con los de la competencia'],
  ['Comercial', 'Cambios en la oferta comercial', 'Hay que cambiar los precios desde febrero, nueva oferta de 500 megas'],
  ['Comercial', 'Cuñas', 'Una cuña de 30 segundos para la emisora local'],
  ['Comercial', 'Editables de planes actualizados', 'Enviar el editable de los planes hogar'],
  ['Comercial', 'Implementación o edición de anuncios', 'Pautar en Facebook un anuncio para el sector sur'],
  ['Comercial', 'Perifoneos', 'Carro con parlantes que recorra el barrio'],
  ['Comercial', 'Renovación de diseño de oficinas', 'Cambiar el rótulo y la fachada de la agencia'],
  ['Comercial', 'Renovación de vía pública (vallas, buses y otros)', 'Actualizar el arte de la valla de la entrada'],
  ['Comercial', 'Revisión de presupuestos', 'Revisar el presupuesto de enero'],
  ['Operaciones', 'Comunicados de cortes fortuitos', 'Comunicado por corte de fibra en el sector norte'],
  ['Contact Center', 'Campañas de fidelización', 'Premios para clientes antiguos por aniversario'],
  ['Contact Center', 'Campañas de servicio al cliente', 'Difundir los canales de atención al cliente'],
  ['Contact Center', 'Renovación de habladores', 'Cambiar los habladores de los escritorios'],
  ['Logística y bodega', 'Brandeo de Vans, camionetas y otros vehículos', 'Brandear dos camionetas nuevas'],
  ['Logística y bodega', 'Diseño de rosetas y otros stickers', 'Stickers para los equipos'],
  ['Logística y bodega', 'Retiro de encomienda en bodega', 'Retirar una encomienda que llegó ayer'],
  ['Talento Humano', 'Creación de FanPage para asesores / distribuidores', 'Crear la fan page del nuevo distribuidor'],
  ['Talento Humano', 'Diseño de editables para reclutamiento', 'Tenemos una vacante de técnico, recibimos hojas de vida'],
  ['Talento Humano', 'Diseño de pie de firma', 'Pie de firma para el correo de Ana'],
  ['Talento Humano', 'Diseño de post para LinkedIn', 'Publicación de LinkedIn por el día del trabajo']
];

test('reconoce el requerimiento correcto y no molesta a quien eligió bien', () => {
  const s = listo(), deptos = s.llamar('obtenerOpciones').departamentos, fallas = [];
  let casos = 0, sugeridos = 0;
  for (const [area, tipo, detalle] of EJEMPLOS) {
    const bien = s.ctx.sugerencia_(area, tipo, detalle); if (bien) fallas.push(`bien elegido: ${tipo} -> ${bien.nombre}`);
    for (const d of deptos) for (const { nombre: otro } of d.tipos) if (otro !== tipo) {
      const r = s.ctx.sugerencia_(d.nombre, otro, detalle); casos++;
      if (r) { sugeridos++; if (r.nombre !== tipo) fallas.push(`${detalle} [${otro}] -> ${r.nombre}`); }
    }
  }
  assert.deepEqual(fallas, []); assert.ok(sugeridos / casos > 0.7, `sugirió ${sugeridos} de ${casos}`);
  for (const [area, tipo, detalle] of [['Comercial', 'Cuñas', 'Promoción de enero, plan de 500 megas'], ['Cobranza', 'IVR', 'Por favor es urgente'], ['Cobranza', 'Post estático', 'Van a necesitar un arte con la promo de Navidad'],
    ['Cobranza', 'IVR', 'Cambiar el mensaje cuando el cliente esté sin servicio por falta de pago'], ['Comercial', 'Perifoneos', 'Promoción de Navidad en Aloag, incluir la nueva oferta'],
    ['Comercial', 'Implementación o edición de anuncios', 'Cambiar el precio en la campaña que está activa'], ['Contact Center', 'Campañas de servicio al cliente', 'Campaña para informar de las intermitencias'],
    ['Talento Humano', 'Diseño de editables para reclutamiento', 'Post para buscar asesores comerciales'], ['Cobranza', 'IVR', 'Texto posterior al saludo'], ['Contact Center', 'Otros tipos de comunicación', 'Mensaje de WhatsApp para todos los clientes'], ['Cobranza', 'Animaciones', 'Recordar a los clientes la fecha de corte de su factura']])
    assert.equal(s.ctx.sugerencia_(area, tipo, detalle), null, detalle);
});

test('si el detalle no concuerda, pregunta antes de crear y reasigna al aceptar', () => {
  const s = listo(), malo = { ...BASE, tipo: 'IVR', detalle: 'Necesitamos una cuña para la emisora' };
  assert.deepEqual(s.llamar('crearTicket', malo), { ok: true, sugerencia: 'Cuñas', responsable: 'jesus' }); assert.equal(s.filas().length, 1); assert.equal(s.correos.length, 0);
  assert.equal(s.llamar('crearTicket', { ...malo, respuesta: 'cambiar' }).id, 'MKT-0001');
  assert.equal(s.filas()[1][2], 'Cobranza', 'conserva el departamento que solicita'); assert.equal(s.filas()[1][3], 'Cuñas'); assert.equal(s.filas()[1][12], 'Jesús Zambrano');
  assert.match(s.historial().at(-1)[4], /Eligió "IVR".*"Cuñas"/);
  assert.equal(s.llamar('crearTicket', { ...malo, respuesta: 'mantener' }).ok, true); assert.equal(s.filas()[2][3], 'IVR'); assert.match(s.historial().at(-1)[4], /mantuvo "IVR"/);
  assert.equal(s.llamar('crearTicket', { ...BASE, respuesta: 'cambiar' }).ok, true); assert.equal(s.filas()[3][3], 'IVR', 'sin sugerencia no se cambia nada');
  assert.equal(s.llamar('actualizarTicket', s.entrar(), 'MKT-0001', { ...BASE, tipo: 'Cuñas', notas: 'x' }).ok, true, 'el panel puede editarlo');
});

test('los requerimientos que agrega un administrador también se reconocen', () => {
  const s = listo(), t = s.entrar(), c = s.config(t); c.departamentos[0].tipos.push({ nombre: 'SMS masivo', responsable: 'diego' }); s.llamar('guardarConfiguracion', t, c);
  assert.equal(s.ctx.sugerencia_('Cobranza', 'IVR', 'Enviar SMS masivos a clientes').nombre, 'SMS masivo');
  const nombres = new Set(c.departamentos.flatMap(d => d.tipos.map(x => x.nombre)));
  assert.deepEqual(Object.keys(vm(s, 'PISTAS')).filter(n => !nombres.has(n)), [], 'las pistas usan los nombres exactos');
});
const vm = (s, x) => require('node:vm').runInContext(x, s.ctx);

test('no se puede pedir para sábado ni domingo', () => {
  const s = listo(), t = s.entrar(), pedir = fecha => s.llamar('crearTicket', { ...BASE, fecha });
  assert.match(pedir('2026-12-26').error, /no laboramos/); assert.match(pedir('2026-12-27').error, /no laboramos/); assert.equal(s.filas().length, 1);
  assert.equal(pedir('2026-12-28').ok, true); assert.equal(pedir('2027-01-04').ok, true);
  assert.equal(s.llamar('actualizarTicket', t, 'MKT-0001', { ...BASE, fecha: '2026-12-26' }).ok, true, 'el equipo sí puede, por una urgencia');
});

test('la aplicación de escritorio recibe tickets nuevos y delegaciones', () => {
  const s = listo(), p = s.postear, clave = s.claves['Diego Cedeño'];
  assert.equal(p({ accion: 'usuarios' }).usuarios.length, 4);
  assert.equal(p({ accion: 'entrar', usuario: 'diego', clave: 'mala' }).ok, false);
  const e = p({ accion: 'entrar', usuario: 'diego', clave }), nov = c => p({ accion: 'novedades', llave: e.llave, cursor: c });
  assert.equal(e.nombre, 'Diego Cedeño'); assert.ok(!JSON.stringify(s.props).includes(e.llave), 'la llave no se guarda');
  assert.deepEqual(nov(e.cursor), { ok: true, novedades: [], cursor: e.cursor });
  s.llamar('crearTicket', BASE); s.llamar('crearTicket', { ...BASE, tipo: 'Campaña táctica de preventiva', detalle: 'preventiva' });
  const j = s.entrar('jesus'); s.llamar('delegarTicket', j, 'MKT-0001', 'veronica', ''); s.llamar('delegarTicket', j, 'MKT-0001', 'diego', 'Ayúdame');
  const r = nov(e.cursor);
  assert.deepEqual(r.novedades.map(x => [x.clase, x.id, x.mio]), [['nuevo', 'MKT-0001', true], ['nuevo', 'MKT-0002', true], ['delegado', 'MKT-0001', true]]);
  assert.deepEqual([r.novedades[2].quien, r.novedades[2].nota], ['Jesús Zambrano', 'Ayúdame']); assert.deepEqual(nov(r.cursor).novedades, []);
  for (const raro of [undefined, 'x', -4, 999, 1e9]) assert.deepEqual(nov(raro).novedades, [], String(raro));
});

test('las llaves de escritorio no dan acceso a nadie más', () => {
  const s = listo(), p = s.postear, clave = s.claves['Diego Cedeño'], entrar = () => p({ accion: 'entrar', usuario: 'diego', clave }).llave;
  for (const llave of [undefined, '', 'diego', 'diego.x', 'andres.' + 'x'.repeat(72)]) for (const accion of ['novedades', 'pase', 'salir']) assert.equal(p({ accion, llave }).sesion, true);
  for (const x of ['', 'no json', 'null', '{}']) assert.equal(p(x).ok, false);
  const a = entrar(), { pase } = p({ accion: 'pase', llave: a }), t = s.llamar('canjearPase', pase).token;
  assert.equal(s.llamar('cargarPanel', t).yo, 'Diego Cedeño'); assert.equal(s.llamar('canjearPase', pase).ok, false, 'el pase sirve una sola vez');
  for (const x of [null, '', 'inventado']) assert.equal(s.llamar('canjearPase', x).ok, false);
  assert.equal(s.llamar('cargarPanel', a).sesion, true, 'la llave no es una sesión');
  const b = entrar(); p({ accion: 'salir', llave: a }); assert.equal(p({ accion: 'novedades', llave: a }).sesion, true); assert.equal(p({ accion: 'novedades', llave: b }).ok, true);
  for (let i = 0; i < 5; i++) entrar(); assert.equal(p({ accion: 'novedades', llave: b }).sesion, true, 'máximo cinco equipos');
  const c = entrar(); s.llamar('cambiarClave', t, clave, 'clave-nueva-9'); assert.equal(p({ accion: 'novedades', llave: c }).sesion, true, 'cambiar la clave desconecta los equipos');
  for (let i = 0; i < 10; i++) p({ accion: 'entrar', usuario: 'andres', clave: 'mala' });
  assert.match(p({ accion: 'entrar', usuario: 'andres', clave: s.claves['Andrés Naranjo'] }).error, /Demasiados/);
});

test('repetir instalar no cambia claves ni duplica nada', () => {
  const s = listo(), n = s.registro.length; s.llamar('instalar');
  assert.equal(s.activadores().length, 1); assert.ok(s.entrar()); assert.ok(!s.registro.slice(n).join().includes('CLAVE DE'));
});
