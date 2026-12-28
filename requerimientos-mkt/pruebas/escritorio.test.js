const test = require('node:test'), assert = require('node:assert/strict'), { normalizarSitio, avisos, espera } = require('../app/logica');
const id = 'AKfycbxEjemplo_1234567890-abc', bueno = `https://script.google.com/macros/s/${id}/exec`;
test('la aplicación solo acepta el enlace del sitio en Google', () => {
  for (const x of [bueno, ` ${bueno}?vista=admin `, `https://script.google.com/a/macros/one.com.ec/s/${id}/exec`, `https://script.google.com/a/one.com.ec/macros/s/${id}/exec#x`]) assert.equal(normalizarSitio(x), bueno, x);
  for (const x of ['', null, bueno.replace('https', 'http'), bueno.replace('/exec', '/dev'), bueno.replace('script.google.com', 'script.google.com.malo.com'), `https://malo.com/?${bueno}`, 'https://script.google.com/d/' + id + '/edit', `https://script.google.com/macros/library/d/${id}/1`]) assert.equal(normalizarSitio(x), null, String(x));
});
test('los avisos distinguen lo propio, lo delegado y se resumen si son muchos', () => {
  const n = (id, x) => ({ clase: 'nuevo', id, tipo: 'IVR', area: 'Cobranza', quien: 'Ana', responsable: 'Jesús Zambrano', mio: false, nota: '', ...x });
  assert.equal(avisos([n('A')], false)[0].titulo, 'Nuevo requerimiento: A'); assert.deepEqual(avisos([n('A')], true), []);
  assert.match(avisos([n('A', { responsable: '' })], false)[0].texto, /sin asignar/);
  assert.equal(avisos([n('A', { mio: true })], true)[0].titulo, 'Nuevo requerimiento para ti: A');
  assert.equal(avisos([n('A', { clase: 'delegado', quien: 'Diego', nota: 'hoy' })], true)[0].texto, 'IVR\nhoy');
  const r = avisos([n('A'), n('B', { mio: true }), n('C'), n('D')], false); assert.equal(r.length, 1); assert.match(r[0].titulo, /^4 novedades/); assert.match(r[0].texto, /^1 es tuya/);
});
test('consulta cada minuto y espera más si falla', () => assert.deepEqual([0, 1, 2, 3, 4, 50].map(espera), [60, 120, 240, 480, 600, 600]));
