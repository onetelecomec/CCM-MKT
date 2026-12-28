// Abre el sitio en local con datos simulados: node pruebas/vista-previa.js  →  http://localhost:8123
const http = require('http'), fs = require('fs'), path = require('path'), sim = require('./simulador')();
const logo = fs.readFileSync(path.join(__dirname, '../Codigo.gs'), 'utf8').match(/LOGO_PNG = '([^']+)'/)[1];
sim.llamar('instalar'); sim.registro.forEach(l => console.log(l));
// Imita google.script.run, incluida la subida de archivos dentro de un <form>.
const puente = `<script>(function(){
const leer=f=>new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result.split(',')[1]||'');x.readAsDataURL(f)});
const arg=async a=>{if(!(a instanceof HTMLFormElement))return a;const d=new FormData(a),f=d.get('archivo');return{__form:1,token:d.get('token'),id:d.get('id'),nombre:f.name,datos:await leer(f)}};
const run=(a,b)=>new Proxy({},{get:(_,k)=>k==='withSuccessHandler'?h=>run(h,b):k==='withFailureHandler'?h=>run(a,h):async(...x)=>{try{const c=await Promise.all(x.map(arg));a(await(await fetch('/run/'+k,{method:'POST',body:JSON.stringify(c)})).json())}catch(e){b(e)}}});
window.google={script:{run:run()}}})()</script>`;
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST') { let c = ''; q.on('data', d => c += d).on('end', () => { try { if (u.pathname === '/exec') return r.end(JSON.stringify(sim.postear(c))); const x = JSON.parse(c), f = x[0] && x[0].__form && x[0]; r.end(JSON.stringify(f ? sim.subir(f.token, f.id, f.nombre, Buffer.from(f.datos, 'base64')) : sim.llamar(u.pathname.slice(5), ...x))); } catch (e) { r.statusCode = 500; r.end('x'); } }); return; }
  r.setHeader('content-type', 'text/html; charset=utf-8');
  if (u.pathname === '/correo') return r.end((sim.correos.at(-1 - Number(u.searchParams.get('n') || 0)) || { htmlBody: 'Sin correos' }).htmlBody.replace('cid:logo', 'data:image/png;base64,' + logo));
  r.end(fs.readFileSync(path.join(__dirname, '../Index.html'), 'utf8').replace('<?!= logo ?>', logo).replace('<?= vista ?>', u.searchParams.get('vista') === 'admin' ? 'admin' : 'form').replace('<?= pase ?>', (u.searchParams.get('pase') || '').replace(/[^\w-]/g, '')).replace('<?= ticket ?>', (u.searchParams.get('ticket') || '').replace(/[^\w-]/g, '')).replace('<head>', '<head><meta name="viewport" content="width=device-width, initial-scale=1">' + puente));
}).listen(8123, () => console.log('http://localhost:8123'));
