// Crea el instalador de Windows desde Linux: node construir.js <electron-win32-x64.zip> <carpeta de salida>
// Requiere makensis (apt install nsis), unzip y el paquete resedit (npm i --no-save resedit).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [zip, salida] = process.argv.slice(2).map(p => path.resolve(p));
const aqui = f => path.join(__dirname, f), { version, productName } = require('./package.json');
(async () => {
  const { NtExecutable, NtExecutableResource, Data, Resource } = await import(require.resolve('resedit', { paths: [salida, __dirname] })).then(m => m.default || m);
  const dir = path.join(salida, 'app-win');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  execFileSync('unzip', ['-q', zip, '-d', dir]);
  // Se quita lo que esta aplicación no usa para aligerar la descarga.
  fs.rmSync(path.join(dir, 'resources/default_app.asar'));
  for (const f of fs.readdirSync(path.join(dir, 'locales'))) if (!/^(es|es-419|en-US)\.pak$/.test(f)) fs.rmSync(path.join(dir, 'locales', f));
  const app = path.join(dir, 'resources/app'); fs.mkdirSync(app);
  for (const f of ['package.json', 'main.js', 'logica.js', 'preload.js', 'entrar.html', 'entrar.js', 'logo.png', 'icono.png', 'icono.ico', 'lexend.woff2', 'lexend-LICENCIA.txt']) fs.copyFileSync(aqui(f), path.join(app, f));
  // Icono y datos del programa.
  const exe = path.join(dir, 'RequerimientosMKT.exe'); fs.renameSync(path.join(dir, 'electron.exe'), exe);
  const pe = NtExecutable.from(fs.readFileSync(exe)), res = NtExecutableResource.from(pe);
  const grupo = Resource.IconGroupEntry.fromEntries(res.entries)[0];
  Resource.IconGroupEntry.replaceIconsForResource(res.entries, grupo.id, grupo.lang, Data.IconFile.from(fs.readFileSync(aqui('icono.ico'))).icons.map(i => i.data));
  const v = Resource.VersionInfo.fromEntries(res.entries)[0], n = version.split('.').map(Number);
  v.setFileVersion(n[0], n[1], n[2], 0); v.setProductVersion(n[0], n[1], n[2], 0);
  for (const l of v.getAllLanguagesForStringValues()) v.setStringValues(l, { ProductName: productName, FileDescription: productName, CompanyName: 'ONE Telecom', LegalCopyright: 'ONE Telecom', OriginalFilename: 'RequerimientosMKT.exe', InternalName: 'RequerimientosMKT' });
  v.outputToResourceEntries(res.entries); res.outputResource(pe); fs.writeFileSync(exe, Buffer.from(pe.generate()));
  const instalador = path.join(salida, 'Instalar-Requerimientos-Marketing.exe');
  execFileSync('makensis', ['-V2', `-DVERSION=${version}`, `-DORIGEN=${dir}`, `-DICONO=${aqui('icono.ico')}`, `-DSALIDA=${instalador}`, aqui('instalador.nsi')], { stdio: 'inherit' });
  console.log(instalador, (fs.statSync(instalador).size / 1048576).toFixed(1) + ' MB');
})().catch(e => { console.error(e); process.exit(1); });
