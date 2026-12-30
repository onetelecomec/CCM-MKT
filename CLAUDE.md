# CCM-MKT — Reglas de trabajo (Community & Content Manager, ONE Telecom)

Responder siempre en español.

## Carpeta de trabajo (Synology Drive del NAS)

- Carpeta compartida "Community & Content Manager", accesible por QuickConnect.
- Para navegarla y descargar archivos usar `tools/nas.js`:
  - `node tools/nas.js ls 2026 "One Telecom" Post Diciembre`
  - `node tools/nas.js get /ruta/destino 2026 "One Telecom" Post Diciembre Arbol arbol.mp4`
- El enlace de la carpeta va en la variable de entorno `NAS_SHARE_URL` (no está en el repositorio).
  Si no está definida, pedírselo al usuario.
- La sesión debe usar el entorno de nube **CCM-MKT**, que autoriza los sitios de QuickConnect
  (`onetelecom.quickconnect.to`, `global.quickconnect.to`, `synostatic.synology.com`,
  `onetelecom.us5.quickconnect.to`). Con otro entorno la carpeta no abre.
- Estructura: `<Año>/<Marca>/<Área>/...`. Marcas en 2026: One Telecom, ArcaTelecom, El Trapiche,
  One Empresas, Vigía Smart (y "Claude Capacitación"). Si no se indica la marca, usar **One Telecom**.
- El año y el mes "en curso" se toman con la hora de Ecuador (America/Guayaquil).

## Regla 1 — Cuando se pida "postear" algo

1. Buscar el material en `<Año en curso>/<Marca>/Post/<Mes en curso>/`
   (meses en español con mayúscula inicial: Enero, Febrero, ..., Diciembre).
2. Dentro del mes hay una carpeta por tema/pieza (p. ej. `Arbol`, `Fiestas de Quito`).
   Si no se indica cuál, listar las opciones y preguntar.
3. Si se pide otro mes o año, usar esa carpeta en lugar de la del mes en curso.

## Regla 2 — Cuando se pida presupuesto o manejo de pautas publicitarias

1. Ir a `<Año en curso>/<Marca>/Pautas/<Mes en curso>/Semana N/`.
   El usuario dice "Sem 1", "Sem 2", etc.; en la carpeta se llaman `Semana 1`, `Semana 2`, ...
2. Dentro de cada semana hay variantes `V1`, `V2`, `V3`, `V4`.
3. Las pautas se crean con el conector **Meta Ads**. Cuenta principal: ONETELECOM CIA.LTDA.
   (ver `configuracion-meta.md`). Todo anuncio se crea **en pausa** y solo se activa con
   confirmación explícita del usuario; mostrar siempre el plan y el presupuesto antes de crear.

## Regla 3 — Publicación en redes sociales

- Publicar siempre en la nube a través de **Metricool** (marca `one.com.ecu`, zona horaria
  America/Guayaquil): Facebook (OneTelecom), Instagram, Threads, TikTok y YouTube.
- No hace falta la PC del usuario encendida.
- Antes de publicar o programar, confirmar con el usuario: pieza, texto, redes y fecha/hora.

## Referencias

- `configuracion-meta.md`: cuentas publicitarias, páginas e Instagram configurados.
- Skill de pauta de Andrés: carpeta `Edit Claude` (renombrada), en la PC del usuario:
  `D:\SynologyDrive\ONE\MARKETING DISEÑOS\Editables\AI\Redes editable\2027\Pautas\Edit Claude`.
  Es una ruta local: desde la nube no se abre directamente. Si se necesita el skill y no hay
  acceso a esa carpeta, pedir al usuario que adjunte el archivo o comparta un enlace de Synology.
