// Crea el instalador de Windows desde Linux: node app/construir.js <carpeta de salida>   (requiere: apt install nsis)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { version } = require('./package.json');
// Al cambiar de versión, copiar la huella de SHASUMS256.txt en las publicaciones de Electron.
const ELECTRON = '45.8.2', HUELLA = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3';
const ARCHIVOS = ['package.json', 'main.js', 'logica.js', 'preload.js', 'entrar.html', 'entrar.js', 'logo.png', 'icono.png', 'icono.ico', 'lexend.woff2', 'lexend-LICENCIA.txt'];
const instalador = path.resolve(process.argv[2] || '.', 'Instalar-Requerimientos-Marketing.exe');
const def = { VERSION: version, ELECTRON, HUELLA, ICONO: path.join(__dirname, 'icono.ico'), IMAGEN: path.join(__dirname, 'instalador.bmp'), SALIDA: instalador, ARCHIVOS: ARCHIVOS.map(f => `"${path.join(__dirname, f)}"`).join(' ') };
execFileSync('makensis', ['-V2', ...Object.entries(def).map(([k, v]) => `-D${k}=${v}`), path.join(__dirname, 'instalador.nsi')], { stdio: 'inherit' });
console.log(instalador, Math.round(fs.statSync(instalador).size / 1024) + ' KB');
