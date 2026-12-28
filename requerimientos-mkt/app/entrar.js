const $ = id => document.getElementById(id);
const error = (id, m) => { $(id).textContent = m || ''; $(id).hidden = !m; };
async function ocupar(form, texto, tarea) {
  const b = form.querySelector('button'), antes = b.textContent;
  if (b.disabled) return;
  b.disabled = true; b.textContent = texto;
  try { return await tarea(); } finally { b.disabled = false; b.textContent = antes; }
}
async function continuar() {
  error('error1');
  const r = await ocupar($('paso1'), 'Conectando…', () => window.escritorio.usuarios($('sitio').value));
  if (!r) return;
  if (r.error) { error('error1', r.error); $('sitio').focus(); return; }
  $('usuario').replaceChildren(new Option('Selecciona tu nombre', ''), ...r.usuarios.map(u => new Option(u.nombre, u.id)));
  $('paso1').hidden = true; $('paso2').hidden = false; $('usuario').focus();
}
$('paso1').addEventListener('submit', e => { e.preventDefault(); continuar(); });
$('paso2').addEventListener('submit', async e => {
  e.preventDefault(); error('error2');
  if (!$('usuario').value) { error('error2', 'Selecciona tu nombre.'); $('usuario').focus(); return; }
  if (!$('clave').value) { error('error2', 'Escribe tu clave.'); $('clave').focus(); return; }
  const r = await ocupar($('paso2'), 'Ingresando…', () => window.escritorio.entrar({ sitio: $('sitio').value, usuario: $('usuario').value, clave: $('clave').value }));
  if (r && r.error) { error('error2', r.error); $('clave').select(); }
});
$('volver').onclick = () => { $('paso2').hidden = true; $('paso1').hidden = false; $('sitio').focus(); };
window.escritorio.inicio().then(r => { if (r && r.sitio) { $('sitio').value = r.sitio; continuar(); } else $('sitio').focus(); });
