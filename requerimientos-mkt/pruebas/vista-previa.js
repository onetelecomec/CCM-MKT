// Abre el sitio en local con datos simulados: node pruebas/vista-previa.js  →  http://localhost:8123
const http = require('http'), fs = require('fs'), path = require('path'), sim = require('./simulador')();
sim.llamar('instalar'); sim.registro.forEach(l => console.log(l));
const puente = `<script>window.google={script:{run:(function f(a,b){return new Proxy({},{get:(_,k)=>k==='withSuccessHandler'?h=>f(h,b):k==='withFailureHandler'?h=>f(a,h):(...x)=>{fetch('/run/'+k,{method:'POST',body:JSON.stringify(x)}).then(r=>r.json()).then(a,b)}})})()}}</script>`;
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST') { let c = ''; q.on('data', d => c += d).on('end', () => { try { r.end(JSON.stringify(sim.llamar(u.pathname.slice(5), ...JSON.parse(c)))); } catch (e) { r.statusCode = 500; r.end('x'); } }); return; }
  r.setHeader('content-type', 'text/html; charset=utf-8');
  if (u.pathname === '/correo') return r.end((sim.correos.at(-1) || { htmlBody: 'Sin correos' }).htmlBody);
  r.end(fs.readFileSync(path.join(__dirname, '../Index.html'), 'utf8').replace('<?= vista ?>', u.searchParams.get('vista') === 'admin' ? 'admin' : 'form').replace('<head>', '<head><meta name="viewport" content="width=device-width, initial-scale=1">' + puente));
}).listen(8123, () => console.log('http://localhost:8123'));
