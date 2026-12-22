// node --test pruebas/
const test = require('node:test'), assert = require('node:assert/strict'), crear = require('./simulador');
const BASE = { area: 'Comercial', tipo: 'IVR', detalle: 'Cambiar saludo', solicitante: 'Ana', fecha: '' };
function listo() {
  const s = crear(); s.fijarReloj(Date.parse('2026-12-22T15:00:00Z')); s.llamar('instalar');
  s.clave = s.registro.join('\n').match(/ADMINISTRADOR: (\w+)/)[1];
  s.entrar = () => s.llamar('iniciarSesion', s.clave).token;
  return s;
}

test('cada ticket se guarda y envía un correo a requerimientosmkt', () => {
  const s = listo(), r = s.llamar('crearTicket', { ...BASE, fecha: '2026-12-30' });
  assert.deepEqual(r, { ok: true, id: 'MKT-0001' });
  assert.equal(s.correos.length, 1);
  assert.equal(s.correos[0].to, 'requerimientosmkt@one.com.ec');
  assert.match(s.correos[0].body, /Cambiar saludo/);
  assert.equal(s.filas()[1][10], 'Enviado');
  s.llamar('crearTicket', { ...BASE, detalle: 'Otro' });
  assert.match(s.correos[1].body, /También tienes pendiente:\n- MKT-0001/);
});

test('el detalle, el área y el tipo son obligatorios también en el servidor', () => {
  const s = listo();
  for (const malo of [{ detalle: '  \n ' }, { detalle: null }, { area: '' }, { area: 'Otra' }, { tipo: 'X' }, { solicitante: '' },
    { fecha: '2026-12-21' }, { fecha: '2026-02-31' }, { detalle: 'x'.repeat(4001) }, { sitioWeb: 'spam' }]) {
    assert.equal(s.llamar('crearTicket', { ...BASE, ...malo }).ok, false, JSON.stringify(malo).slice(0, 60));
  }
  assert.equal(s.filas().length, 1); assert.equal(s.correos.length, 0);
});

test('si el correo falla el ticket queda guardado y se puede reenviar', () => {
  const s = listo(); s.fallarCorreo(true);
  assert.equal(s.llamar('crearTicket', BASE).ok, true);
  assert.equal(s.filas()[1][10], 'Sin enviar');
  s.fallarCorreo(false);
  assert.equal(s.llamar('reenviarCorreo', s.entrar(), 'MKT-0001').ticket.correo, 'Enviado');
});

test('no se ejecutan fórmulas ni HTML que escriba un visitante', () => {
  const s = listo(); s.llamar('crearTicket', { ...BASE, detalle: '=IMPORTXML("x")', solicitante: '<img src=x>' });
  assert.equal(s.filas()[1][4], '=IMPORTXML("x")');
  assert.ok(!s.correos[0].htmlBody.includes('<img')); 
});

test('sin sesión no se puede leer ni editar nada', () => {
  const s = listo(); s.llamar('crearTicket', BASE);
  for (const t of [undefined, '', 'x'.repeat(72), { a: 1 }]) {
    for (const f of ['cargarPanel', 'actualizarTicket', 'reenviarCorreo', 'guardarConfiguracion', 'cambiarClave']) {
      const r = s.llamar(f, t === undefined ? null : t, 'MKT-0001', {}); assert.equal(r.ok, false); assert.equal(r.sesion, true);
    }
  }
  const n = s.correos.length;
  s.ctx.recordatorioDiario(); s.ctx.recordatorioDiario({ triggerUid: 'inventado' });
  assert.equal(s.correos.length, n, 'un visitante no puede disparar el recordatorio');
});

test('la clave se bloquea tras 10 intentos fallidos', () => {
  const s = listo(); for (let i = 0; i < 10; i++) s.llamar('iniciarSesion', 'mala');
  assert.match(s.llamar('iniciarSesion', s.clave).error, /Demasiados/);
});

test('el administrador edita tickets, listas y clave', () => {
  const s = listo(); s.llamar('crearTicket', BASE); const t = s.entrar();
  const cambio = { ...BASE, estado: 'Terminado', notas: 'Listo', detalle: 'Nuevo' };
  assert.equal(s.llamar('actualizarTicket', t, 'MKT-0001', { ...cambio, detalle: '' }).ok, false);
  assert.equal(s.llamar('actualizarTicket', t, 'MKT-0001', cambio).ticket.estado, 'Terminado');
  const conf = { areas: ['Comercial', ' comercial ', 'Legal'], tipos: ['Volantes'], correo: 'otro@one.com.ec', recordatorio: true, hora: 10 };
  assert.deepEqual(s.llamar('guardarConfiguracion', t, conf).config.areas, ['Comercial', 'Legal']);
  assert.equal(s.activadores().length, 1); assert.equal(s.activadores()[0].hora, 10);
  assert.deepEqual(s.llamar('obtenerOpciones').tipos, ['Volantes']);
  // El ticket conserva un tipo que ya no está en la lista.
  assert.equal(s.llamar('actualizarTicket', t, 'MKT-0001', cambio).ok, true);
  assert.equal(s.llamar('guardarConfiguracion', t, { ...conf, tipos: [] }).ok, false);
  const t2 = s.entrar();
  assert.equal(s.llamar('cambiarClave', t, s.clave, 'clave-nueva-1').ok, true);
  assert.equal(s.llamar('cargarPanel', t).ok, true); assert.equal(s.llamar('cargarPanel', t2).sesion, true);
  assert.equal(s.llamar('iniciarSesion', s.clave).ok, false);
});

test('el recordatorio diario sale solo en días laborables y con pendientes', () => {
  const s = listo(), ev = { triggerUid: 'uid-1' };
  s.ctx.recordatorioDiario(ev); assert.equal(s.correos.length, 0);
  s.llamar('crearTicket', { ...BASE, fecha: '2026-12-22' });
  s.fijarReloj(Date.parse('2026-12-23T13:00:00Z')); s.ctx.recordatorioDiario(ev);
  assert.equal(s.correos.length, 2); assert.match(s.correos[1].subject, /1 actividad pendiente/); assert.match(s.correos[1].htmlBody, /Venció el 22\/12\/2026/);
  s.fijarReloj(Date.parse('2026-12-26T13:00:00Z')); s.ctx.recordatorioDiario(ev); assert.equal(s.correos.length, 2);
});

test('repetir instalar no cambia la clave ni duplica el activador', () => {
  const s = listo(); s.llamar('instalar'); assert.equal(s.activadores().length, 1); assert.ok(s.entrar());
});
