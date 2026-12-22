// Ejecuta Codigo.gs con los servicios de Google simulados en memoria.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const raiz = path.join(__dirname, '..');

module.exports = function crear() {
  const props = {}, cache = {}, correos = [], registro = [];
  let filas = null, activadores = [], fallaCorreo = false, reloj = null;
  const celda = v => { v = String(v); return v[0] === "'" ? v.slice(1) : v[0] === '=' ? '#FÓRMULA' : v; };
  const rango = (f, c, nf = 1, nc = 1) => {
    const r = {
      getDisplayValues: () => filas.slice(f - 1, f - 1 + nf).map(x => x.slice(c - 1, c - 1 + nc)),
      setValues: v => { v.forEach((x, i) => { filas[f - 1 + i] = filas[f - 1 + i] || []; x.forEach((y, j) => filas[f - 1 + i][c - 1 + j] = celda(y)); }); return r; },
      setValue: v => r.setValues([[v]]),
      setFontWeight: () => r, setBackground: () => r, setFontColor: () => r
    };
    return r;
  };
  const hoja = { setName: () => hoja, getRange: rango, setFrozenRows() {}, setColumnWidth() {},
    getLastRow: () => filas.length, appendRow: v => filas.push(v.map(celda)) };
  const libro = { getSheets: () => [hoja], getSheetByName: () => hoja, getId: () => 'ID', getUrl: () => 'https://docs.google.com/hoja' };
  const P = { getProperty: k => k in props ? props[k] : null, setProperty: (k, v) => { props[k] = String(v); }, setProperties: o => Object.assign(props, o) };
  const FechaSim = class extends Date { constructor(...a) { a.length ? super(...a) : super(reloj || Date.now()); } };
  const ctx = vm.createContext({
    Date: FechaSim,
    console: { log: m => registro.push(m), error: m => registro.push('ERROR ' + m) },
    PropertiesService: { getScriptProperties: () => P },
    CacheService: { getScriptCache: () => ({ get: k => k in cache ? cache[k] : null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    SpreadsheetApp: { create: () => { filas = []; return libro; }, openById: () => libro, flush() {} },
    ScriptApp: {
      getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/PRUEBA/exec' }),
      getProjectTriggers: () => activadores, deleteTrigger: t => { activadores = activadores.filter(x => x !== t); },
      newTrigger: fn => { const t = { fn, getHandlerFunction: () => fn, getUniqueId: () => 'uid-1' };
        const b = { timeBased: () => b, inTimezone: () => b, everyDays: () => b, atHour: h => { t.hora = h; return b; }, create: () => activadores.push(t) }; return b; }
    },
    MailApp: { sendEmail: m => { if (fallaCorreo) throw new Error('cupo agotado'); correos.push(m); } },
    Utilities: {
      getUuid: () => crypto.randomUUID(), Charset: { UTF_8: 1 }, base64Encode: b => b.toString('base64'),
      computeHmacSha256Signature: (v, k) => crypto.createHmac('sha256', k).update(v).digest(),
      formatDate: (d, z, f) => {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d).map(x => [x.type, x.value]));
        const u = new Date(`${p.year}-${p.month}-${p.day}T00:00:00Z`).getUTCDay() || 7;
        return f.replace(/yyyy|MM|dd|HH|mm|u/g, k => ({ yyyy: p.year, MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, u }[k]));
      }
    }
  });
  vm.runInContext(fs.readFileSync(path.join(raiz, 'Codigo.gs'), 'utf8'), ctx);
  // google.script.run copia los datos; se imita con JSON.
  const llamar = (fn, ...a) => { if (/_$/.test(fn)) throw new Error('función privada'); const r = ctx[fn](...JSON.parse(JSON.stringify(a))); return r && JSON.parse(JSON.stringify(r)); };
  return { llamar, ctx, props, cache, correos, registro, filas: () => filas, activadores: () => activadores,
    fallarCorreo: v => { fallaCorreo = v; }, fijarReloj: v => { reloj = v; } };
};
