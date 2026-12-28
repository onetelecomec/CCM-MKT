const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, net, nativeImage, powerMonitor, safeStorage, shell } = require('electron');
const fs = require('fs'), path = require('path');
const { normalizarSitio, avisos, espera } = require('./logica');

const NOMBRE = 'Requerimientos de Marketing', ID = 'ec.com.one.requerimientos';
// Solo al desarrollar se puede apuntar a otro sitio; la aplicación instalada siempre habla con Google.
const SITIO_PRUEBA = !app.isPackaged && process.env.MKT_SITIO;
const ICONO = path.join(__dirname, process.platform === 'win32' ? 'icono.ico' : 'icono.png');

if (SITIO_PRUEBA && process.env.MKT_DATOS) app.setPath('userData', process.env.MKT_DATOS);
app.setAppUserModelId(ID);
if (!app.requestSingleInstanceLock()) app.exit();

/* ── Datos guardados en esta computadora ── */
const archivo = () => path.join(app.getPath('userData'), 'estado.json');
let estado = { sitio: '', llave: '', nombre: '', cursor: 0, soloMios: false, avisado: false };
function leer() { try { estado = { ...estado, ...JSON.parse(fs.readFileSync(archivo(), 'utf8')) }; } catch {} }
function guardar(cambios) {
  Object.assign(estado, cambios);
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(archivo() + '.tmp', JSON.stringify(estado));
  fs.renameSync(archivo() + '.tmp', archivo());
}
// La llave se guarda cifrada con la cuenta de Windows de la persona.
const cifrar = t => safeStorage.isEncryptionAvailable() ? 'c:' + safeStorage.encryptString(t).toString('base64') : 't:' + t;
function llave() {
  if (!estado.llave) return '';
  try { return estado.llave[0] === 'c' ? safeStorage.decryptString(Buffer.from(estado.llave.slice(2), 'base64')) : estado.llave.slice(2); } catch { return ''; }
}

/* ── Conversación con el sitio ── */
async function pedir(sitio, datos) {
  let texto;
  try {
    const r = await net.fetch(sitio, { method: 'POST', body: JSON.stringify(datos), headers: { 'content-type': 'text/plain' }, cache: 'no-store', signal: AbortSignal.timeout(45000) });
    texto = await r.text();
  } catch { throw new Error('No se pudo conectar. Revisa tu conexión a internet.'); }
  let r;
  try { r = JSON.parse(texto); } catch { throw new Error('El sitio no respondió como se esperaba. Revisa el enlace y que esté publicada la última versión.'); }
  if (!r.ok) throw Object.assign(new Error(r.error || 'Ocurrió un error inesperado.'), { sesion: !!r.sesion });
  return r;
}

let reloj, fallos = 0, consultando = false;
function programar() { clearTimeout(reloj); if (estado.llave) reloj = setTimeout(consultar, espera(fallos) * 1000); }
async function consultar() {
  if (consultando || !estado.llave) return;
  consultando = true; clearTimeout(reloj);
  const usada = estado.llave;
  try {
    const r = await pedir(estado.sitio, { accion: 'novedades', llave: llave(), cursor: estado.cursor });
    if (usada !== estado.llave) return;
    fallos = 0;
    if (r.cursor !== estado.cursor) guardar({ cursor: r.cursor });
    avisos(r.novedades, estado.soloMios).forEach(notificar);
  } catch (e) {
    fallos++;
    if (e.sesion && usada === estado.llave) {
      desconectar();
      notificar({ titulo: 'Vuelve a ingresar', texto: 'Tu acceso cambió. Ingresa otra vez para seguir recibiendo avisos.', id: '' });
    }
  } finally { consultando = false; pintarBandeja(); programar(); }
}

/* ── Avisos ── */
const vivas = new Set(); // sin esta referencia, el clic en el aviso deja de funcionar
function notificar(a) {
  if (global.prueba) global.prueba.avisos.push(a);
  if (!Notification.isSupported()) return globo(a);
  const n = new Notification({ title: a.titulo, body: a.texto, icon: path.join(__dirname, 'icono.png') });
  vivas.add(n);
  if (vivas.size > 20) vivas.delete(vivas.values().next().value);
  n.on('click', () => { vivas.delete(n); abrir(a.id); });
  n.on('failed', () => globo(a));
  n.show();
}
/** El aviso clásico, para cuando Windows no admite o rechaza el moderno. */
function globo(a) {
  if (process.platform !== 'win32') return;
  bandeja.removeAllListeners('balloon-click');
  bandeja.once('balloon-click', () => abrir(a.id));
  bandeja.displayBalloon({ title: a.titulo, content: a.texto || ' ' });
}

/* ── Ventanas ── */
let ventana, tipo = '';
function crearVentana(cual, opciones, preferencias) {
  if (ventana) { const v = ventana; ventana = null; v.destroy(); }
  tipo = cual;
  const v = ventana = new BrowserWindow({ show: false, backgroundColor: '#ffffff', title: NOMBRE, icon: ICONO, autoHideMenuBar: true, ...opciones,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, ...preferencias } });
  v.once('ready-to-show', () => { v.show(); v.focus(); });
  v.on('page-title-updated', e => e.preventDefault());
  v.on('closed', () => { if (ventana === v) { ventana = null; tipo = ''; } });
  // Los enlaces (hoja, adjuntos) se abren en el navegador; la ventana solo muestra el sitio.
  v.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  v.webContents.on('will-navigate', e => { if (!permitida(e.url)) e.preventDefault(); });
  return v;
}
function permitida(url) {
  try {
    const u = new URL(url);
    return !!SITIO_PRUEBA && u.origin === new URL(SITIO_PRUEBA).origin || u.protocol === 'https:' && /(^|\.)(google\.com|googleusercontent\.com)$/.test(u.hostname);
  } catch { return false; }
}
function mostrar() { if (ventana.isMinimized()) ventana.restore(); ventana.show(); ventana.focus(); }

function abrirEntrar() {
  if (tipo === 'entrar') return mostrar();
  crearVentana('entrar', { width: 460, height: 640, resizable: false, maximizable: false }, { preload: path.join(__dirname, 'preload.js') }).loadFile('entrar.html');
}

let abriendo = false;
async function abrir(ticket) {
  if (!estado.llave) return abrirEntrar();
  if (tipo === 'panel' && !ticket) return mostrar();
  if (abriendo) return;
  abriendo = true;
  try {
    const { pase } = await pedir(estado.sitio, { accion: 'pase', llave: llave() });
    const v = crearVentana('panel', { width: 1200, height: 820, minWidth: 380, minHeight: 500 });
    await v.loadURL(estado.sitio + '?' + new URLSearchParams({ vista: 'admin', pase, ticket: ticket || '' }));
  } catch (e) {
    if (e.sesion) { desconectar(); abrirEntrar(); }
    else if (e.code !== 'ERR_ABORTED') notificar({ titulo: 'No se pudo abrir el panel', texto: /^ERR_/.test(e.code || '') ? 'Revisa tu conexión a internet.' : e.message, id: ticket });
  } finally { abriendo = false; }
}

/* ── Ingreso ── */
const deEntrar = e => ventana && tipo === 'entrar' && e.sender === ventana.webContents;
const sitioDe = texto => SITIO_PRUEBA || normalizarSitio(texto);
ipcMain.handle('inicio', e => deEntrar(e) ? { sitio: estado.sitio } : null);
ipcMain.handle('usuarios', async (e, texto) => {
  if (!deEntrar(e)) return null;
  const sitio = sitioDe(texto);
  if (!sitio) return { error: 'Pega el enlace completo del sitio. Empieza con https://script.google.com y termina en /exec.' };
  try { return { usuarios: (await pedir(sitio, { accion: 'usuarios' })).usuarios }; } catch (x) { return { error: x.message }; }
});
ipcMain.handle('entrar', async (e, d) => {
  if (!deEntrar(e)) return null;
  const sitio = sitioDe(d.sitio);
  try {
    const r = await pedir(sitio, { accion: 'entrar', usuario: String(d.usuario), clave: String(d.clave) });
    guardar({ sitio, llave: cifrar(r.llave), nombre: r.nombre, cursor: r.cursor });
    fallos = 0; if (!estado.avisado) iniciarConWindows(true); // después manda la casilla del menú
    pintarBandeja(); programar();
    abrir().then(() => {
      if (estado.avisado) return;
      guardar({ avisado: true });
      notificar({ titulo: 'Los avisos están activos', texto: 'Aunque cierres la ventana, la aplicación sigue junto al reloj.', id: '' });
    });
    return {};
  } catch (x) { return { error: x.message }; }
});
function desconectar() { guardar({ llave: '', nombre: '' }); clearTimeout(reloj); if (tipo === 'panel') ventana.close(); pintarBandeja(); }

/* ── Junto al reloj ── */
let bandeja;
const conWindows = () => process.platform === 'win32' && app.isPackaged;
const REGISTRO = { name: 'RequerimientosMKT', args: ['--oculto'] };
function iniciarConWindows(si) { if (conWindows()) app.setLoginItemSettings({ ...REGISTRO, openAtLogin: si }); }
function pintarBandeja() {
  if (!bandeja) return;
  const dentro = !!estado.llave;
  bandeja.setToolTip(!dentro ? NOMBRE + ': sin ingresar' : fallos > 1 ? NOMBRE + ': sin conexión' : NOMBRE);
  bandeja.setContextMenu(Menu.buildFromTemplate([
    { label: dentro ? 'Abrir panel' : 'Ingresar', click: () => abrir() },
    { type: 'separator' },
    { label: 'Avisarme solo de mis tickets', type: 'checkbox', checked: estado.soloMios, click: i => guardar({ soloMios: i.checked }) },
    ...(conWindows() ? [{ label: 'Abrir al encender la PC', type: 'checkbox', checked: app.getLoginItemSettings().executableWillLaunchAtLogin, click: i => iniciarConWindows(i.checked) }] : []),
    { label: 'Probar un aviso', click: () => notificar({ titulo: 'Así se ven los avisos', texto: 'Haz clic para abrir el panel.', id: '' }) },
    { type: 'separator' },
    ...(dentro ? [{ label: 'Cerrar sesión de ' + estado.nombre, click: () => { pedir(estado.sitio, { accion: 'salir', llave: llave() }).catch(() => {}); desconectar(); } }] : []),
    { label: 'Salir (dejarás de recibir avisos)', click: () => app.quit() }
  ]));
}
/** Windows solo muestra avisos de programas con acceso directo identificado en el menú Inicio. */
function identificarAcceso() {
  if (!conWindows()) return;
  const enlace = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', NOMBRE + '.lnk');
  const datos = { target: process.execPath, appUserModelId: ID, icon: process.execPath, iconIndex: 0, description: NOMBRE };
  try { if (!fs.existsSync(enlace) || !shell.writeShortcutLink(enlace, 'update', datos)) shell.writeShortcutLink(enlace, 'create', datos); } catch {}
}

app.on('second-instance', () => abrir());
app.on('window-all-closed', () => {}); // sigue junto al reloj
app.whenReady().then(() => {
  leer(); identificarAcceso();
  Menu.setApplicationMenu(process.platform === 'darwin' ? undefined : null);
  bandeja = new Tray(nativeImage.createFromPath(ICONO));
  bandeja.on('click', () => abrir());
  pintarBandeja();
  powerMonitor.on('resume', () => { fallos = 0; setTimeout(consultar, 8000); });
  if (!process.argv.includes('--oculto')) abrir();
  consultar();
});
if (SITIO_PRUEBA) global.prueba = { avisos: [], consultar, estado: () => estado, abrir, notificar };
