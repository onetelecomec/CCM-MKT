// Herramienta para navegar la carpeta compartida de Synology Drive (QuickConnect).
//
// Uso:
//   node tools/nas.js ls  [carpeta] [subcarpeta] ...        lista el contenido
//   node tools/nas.js get <destino_local> [carpeta] ... <archivo>  descarga un archivo
//
// Ejemplos:
//   node tools/nas.js ls 2026 "One Telecom" Post
//   node tools/nas.js get ./descargas 2026 "One Telecom" Post Diciembre "pieza.jpg"
//
// La URL de la carpeta compartida se toma de la variable de entorno NAS_SHARE_URL
// (no se guarda en el repositorio porque el enlace da acceso a la carpeta).
// Requiere un entorno con acceso a: onetelecom.quickconnect.to, global.quickconnect.to,
// synostatic.synology.com y onetelecom.us5.quickconnect.to.
const fs = require('fs');
const pathMod = require('path');
const { chromium } = require('playwright');

const SHARE_URL = process.env.NAS_SHARE_URL;
if (!SHARE_URL) {
  console.error('Falta NAS_SHARE_URL: el enlace de la carpeta compartida de Synology Drive.');
  process.exit(1);
}

async function openShare() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  let ctx = null;
  page.on('request', r => {
    if (ctx || !/entry\.cgi/.test(r.url())) return;
    const body = r.postData() || '';
    if (!/SYNO\.SynologyDrive\.Files/.test(body) || !/method=list/.test(body)) return;
    const params = new URLSearchParams(body);
    ctx = { endpoint: r.url(), token: params.get('sharing_token'), rootPath: params.get('path') };
  });
  await page.goto(SHARE_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  for (let i = 0; i < 90 && !ctx; i++) await page.waitForTimeout(1000);
  if (!ctx) throw new Error('No se pudo abrir la carpeta compartida (¿red o enlace?).');
  return { browser, page, ctx };
}

async function list(page, ctx, pathValue) {
  return page.evaluate(async ({ endpoint, token, pathValue }) => {
    const body = new URLSearchParams({
      api: 'SYNO.SynologyDrive.Files', method: 'list', version: '2',
      offset: '0', limit: '1000', sort_by: '"name"', sort_direction: '"asc"',
      filter: '{"include_transient":true}', path: pathValue, sharing_token: token,
    });
    const res = await fetch(endpoint, { method: 'POST', body, credentials: 'include' });
    const j = await res.json();
    if (!j.success) throw new Error('Error del NAS: ' + JSON.stringify(j.error));
    return j.data.items;
  }, { endpoint: ctx.endpoint, token: ctx.token, pathValue });
}

const isDir = it => it.type === 'dir';
const idPath = it => JSON.stringify('id:' + it.file_id);

async function walk(page, ctx, names) {
  let items = await list(page, ctx, ctx.rootPath);
  let current = null;
  for (const name of names) {
    const hit = items.find(it => it.name === name) ||
      items.find(it => it.name.toLowerCase() === name.toLowerCase());
    if (!hit) throw new Error(`No existe "${name}". Opciones: ${items.map(i => i.name).join(', ')}`);
    current = hit;
    items = isDir(hit) ? await list(page, ctx, idPath(hit)) : null;
  }
  return { current, items };
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!['ls', 'get'].includes(cmd)) {
    console.log('Uso: node tools/nas.js ls [carpetas...] | get <destino> [carpetas...] <archivo>');
    process.exit(1);
  }
  const { browser, page, ctx } = await openShare();
  try {
    if (cmd === 'ls') {
      const { items } = await walk(page, ctx, args);
      if (!items) throw new Error('La ruta indicada es un archivo, no una carpeta.');
      for (const it of items) {
        const kind = isDir(it) ? '[carpeta]' : '[archivo]';
        const size = isDir(it) ? '' : ` ${(it.size / 1048576).toFixed(2)} MB`;
        console.log(`${kind} ${it.name}${size}`);
      }
      console.log(`Total: ${items.length}`);
    } else {
      const [dest, ...names] = args;
      const { current } = await walk(page, ctx, names);
      if (!current || isDir(current)) throw new Error('Indique un archivo, no una carpeta.');
      const b64 = await page.evaluate(async ({ endpoint, token, fileId }) => {
        const u = new URL(endpoint);
        u.search = new URLSearchParams({
          api: 'SYNO.SynologyDrive.Files', method: 'download', version: '2',
          files: JSON.stringify(['id:' + fileId]), force_download: 'true',
          sharing_token: token,
        }).toString();
        const res = await fetch(u.toString(), { credentials: 'include' });
        if (!res.ok) throw new Error('Descarga falló: HTTP ' + res.status);
        const buf = new Uint8Array(await res.arrayBuffer());
        let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        return btoa(s);
      }, { endpoint: ctx.endpoint, token: JSON.parse(ctx.token), fileId: current.file_id });
      fs.mkdirSync(dest, { recursive: true });
      const out = pathMod.join(dest, current.name);
      fs.writeFileSync(out, Buffer.from(b64, 'base64'));
      console.log('Descargado:', out, fs.statSync(out).size, 'bytes');
    }
  } finally {
    await browser.close();
  }
}

main().catch(e => { console.error(e.message); process.exit(1); });
