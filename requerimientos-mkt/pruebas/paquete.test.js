const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
test('PEGAR-EN-GOOGLE.txt está al día y contiene la página completa', () => {
  const r = path.join(__dirname, '..'), f = path.join(r, 'PEGAR-EN-GOOGLE.txt'), actual = fs.readFileSync(f, 'utf8');
  require('../empaquetar.js');
  assert.equal(fs.readFileSync(f, 'utf8'), actual);
  let recibido; const pagina = { evaluate: () => pagina, setTitle: () => pagina, addMetaTag: () => pagina };
  const c = vm.createContext({ console, HtmlService: { createTemplate: h => { recibido = h; return pagina; } },
    ScriptApp: { getService: () => ({ getUrl: () => '' }) }, PropertiesService: { getScriptProperties: () => ({}) } });
  vm.runInContext(actual, c); c.doGet({ parameter: { vista: 'admin' } });
  assert.equal(recibido, fs.readFileSync(path.join(r, 'Index.html'), 'utf8')); assert.equal(pagina.vista, 'admin'); assert.equal(pagina.pase, ''); assert.equal(pagina.ticket, ''); assert.ok(pagina.logo.startsWith('iVBOR'));
});
