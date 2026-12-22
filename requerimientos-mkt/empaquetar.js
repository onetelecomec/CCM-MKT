// Une Codigo.gs e Index.html en un solo archivo para pegar: node empaquetar.js
const fs = require('fs'), path = require('path');
const leer = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const codigo = leer('Codigo.gs'), antes = "HtmlService.createTemplateFromFile('Index')";
if (codigo.split(antes).length !== 2) throw new Error('No se encontró la carga de Index en Codigo.gs');
const lineas = leer('Index.html').split('\n').map(l => '  ' + JSON.stringify(l)).join(',\n');
fs.writeFileSync(path.join(__dirname, 'PEGAR-EN-GOOGLE.txt'),
  codigo.replace(antes, 'HtmlService.createTemplate(paginaHtml_())') +
  '\n/* ───────────── Página (generada desde Index.html; no editar aquí) ───────────── */\n\n' +
  'function paginaHtml_() {\n  return [\n' + lineas + "\n  ].join('\\n');\n}\n");
