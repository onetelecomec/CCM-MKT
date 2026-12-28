// Ejecuta Codigo.gs con los servicios de Google simulados en memoria.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const raiz = path.join(__dirname, '..');

module.exports = function crear() {
  const props = {}, cache = {}, correos = [], registro = [];
  let activadores = [], fallaCorreo = false, bloqueaEnlace = false, reloj = null;
  const celda = v => { v = String(v); return v[0] === "'" ? v.slice(1) : v[0] === '=' ? '#FÓRMULA' : v; };
  const crearHoja = nombre => {
    const filas = [];
    const rango = (f, c, nf = 1, nc = 1) => {
      const r = {
        getDisplayValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => (filas[f - 1 + i] || [])[c - 1 + j] ?? '')),
        setValues: v => { v.forEach((x, i) => { filas[f - 1 + i] = filas[f - 1 + i] || []; x.forEach((y, j) => filas[f - 1 + i][c - 1 + j] = celda(y)); }); return r; },
        setValue: v => r.setValues([[v]]),
        setFontWeight: () => r, setBackground: () => r, setFontColor: () => r
      };
      return r;
    };
    const h = { filas, nombre, setName: n => { h.nombre = n; return h; }, getRange: rango, setFrozenRows() {}, setColumnWidth: () => h,
      getLastRow: () => filas.length, appendRow: v => filas.push(v.map(celda)) };
    return h;
  };
  const hojas = [];
  const libro = { getSheets: () => hojas, getSheetByName: n => hojas.find(h => h.nombre === n) || null,
    insertSheet: n => { const h = crearHoja(n); hojas.push(h); return h; }, getId: () => 'ID', getUrl: () => 'https://docs.google.com/hoja' };
  // Drive
  const archivos = {}, carpetas = {}; let serie = 0;
  const blob = (bytes, nombre, tipo) => { const b = { bytes, getName: () => nombre, setName: n => { nombre = n; return b; }, tipo }; return b; };
  const crearCarpeta = nombre => {
    const id = 'carpeta' + ++serie, hijas = [];
    return carpetas[id] = { nombre, getId: () => id, createFolder: n => { const c = crearCarpeta(n); hijas.push(c); return c; },
      getFoldersByName: n => { const l = hijas.filter(c => c.nombre === n); return { hasNext: () => l.length > 0, next: () => l.shift() }; },
      createFile: b => { const a = { id: 'archivo' + ++serie, carpeta: nombre, acceso: null, borrado: false, getId: () => a.id, getName: () => b.getName(), getSize: () => b.tamano || b.bytes.length,
        getUrl: () => 'https://drive.google.com/file/d/' + a.id, getBlob: () => b, setTrashed: v => { a.borrado = v; },
        setSharing: x => { if (bloqueaEnlace && x === 'ENLACE') throw new Error('política'); a.acceso = x; } }; return archivos[a.id] = a; } };
  };
  const P = { getProperty: k => k in props ? props[k] : null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } };
  const FechaSim = class extends Date { constructor(...a) { a.length ? super(...a) : super(reloj || Date.now()); } };
  const ctx = vm.createContext({
    Date: FechaSim,
    console: { log: m => registro.push(m), error: m => registro.push('ERROR ' + m) },
    PropertiesService: { getScriptProperties: () => P },
    CacheService: { getScriptCache: () => ({ get: k => k in cache ? cache[k] : null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    DriveApp: { Access: { ANYONE_WITH_LINK: 'ENLACE', DOMAIN_WITH_LINK: 'DOMINIO' }, Permission: { VIEW: 'VER' },
      createFolder: crearCarpeta, getFolderById: id => carpetas[id], getFileById: id => archivos[id] },
    SpreadsheetApp: { create: () => { hojas.push(crearHoja('Hoja 1')); return libro; }, openById: () => libro, flush() {} },
    ScriptApp: {
      getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/PRUEBA/exec' }),
      getProjectTriggers: () => activadores, deleteTrigger: t => { activadores = activadores.filter(x => x !== t); },
      newTrigger: fn => { const t = { fn, getHandlerFunction: () => fn, getUniqueId: () => 'uid-1' };
        const b = { timeBased: () => b, inTimezone: () => b, everyDays: () => b, atHour: h => { t.hora = h; return b; }, create: () => activadores.push(t) }; return b; }
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ texto: t, setMimeType() { return this; } }) },
    MailApp: { sendEmail: m => { if (fallaCorreo) throw new Error('cupo agotado'); correos.push(m); } },
    Utilities: {
      getUuid: () => crypto.randomUUID(), Charset: { UTF_8: 1 }, base64Encode: b => b.toString('base64'),
      base64Decode: t => Buffer.from(t, 'base64'), newBlob: (b, tipo, nombre) => blob(b, nombre, tipo),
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
  const subir = (token, id, nombre, bytes, tamano) => { const b = blob(bytes || Buffer.from('x'), nombre, ''); b.tamano = tamano; return JSON.parse(JSON.stringify(ctx.subirAdjunto({ token, id, archivo: b }))); };
  const postear = d => JSON.parse(ctx.doPost({ postData: { contents: typeof d === 'string' ? d : JSON.stringify(d) } }).texto);
  return { llamar, postear, subir, archivos, bloquearEnlace: v => { bloqueaEnlace = v; }, ctx, props, cache, correos, registro, filas: () => libro.getSheetByName('Tickets').filas, historial: () => libro.getSheetByName('Historial').filas, activadores: () => activadores,
    fallarCorreo: v => { fallaCorreo = v; }, fijarReloj: v => { reloj = v; } };
};
