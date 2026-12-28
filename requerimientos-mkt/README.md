# Requerimientos de Marketing

Sitio para que las áreas pidan trabajos a Marketing. Está hecho en Google Apps Script:
los tickets se guardan en una hoja de Google y los correos salen solos.

- **Formulario:** departamento, requerimiento (la lista depende del departamento), detalle, nombre,
  email y fecha opcional. Todo es obligatorio salvo la fecha.
- **Asignación automática:** cada requerimiento tiene un responsable. Los valores de fábrica están en
  `CONFIG_INICIAL` (`Codigo.gs`) y se cambian desde el panel.
- **Concordancia:** si el detalle no corresponde al requerimiento elegido, el formulario propone el correcto (de
  cualquier departamento) antes de crear el ticket, y queda anotado en el historial. Se basa en palabras clave: la
  lista `PISTAS` de `Codigo.gs`. Si hay dudas, no pregunta nada.
- **Cupo por día:** cuando un responsable ya tiene 2 requerimientos para un día (se cambia en el panel), ese día se
  bloquea en el calendario para lo que atiende esa persona. Los cancelados liberan su cupo.
- **Días no laborables:** sábados, domingos y feriados están bloqueados. Vienen los feriados nacionales de 2027; en el
  panel se agregan los locales y los de los años siguientes. Los administradores sí pueden usar cualquier fecha.
- **Correos:** cada ticket nuevo avisa solo a `requerimientosmkt@one.com.ec` (grupo que incluye al equipo) y confirma
  al solicitante.
- **Panel** para cuatro administradores, cada uno con su clave: Andrés Naranjo, Diego Cedeño, Verónica Gómez
  y Jesús Zambrano. Los cuatro tienen los mismos permisos.
- **Actualizaciones:** el administrador cambia el estado, escribe un mensaje y adjunta Word, PDF, Excel, MP4, MP3,
  WAV, AI, JPG, PNG o URLs; al solicitante le llega por correo. Todo queda en el historial del ticket.
- **Delegar:** cualquier administrador puede pasar un ticket a otro. El aviso le llega solo a esa persona.
- **Recordatorio** de pendientes una vez por semana, el lunes a las 08:00 (si es feriado, el siguiente día laborable).
  Sin pendientes no se envía. La hora se cambia, o se apaga, en el panel.

## Instalar (una sola vez)

Usa la cuenta de Google que será la dueña: los correos saldrán desde esa cuenta.

1. Entra a <https://script.google.com> y abre (o crea) el proyecto. Ponle de nombre "Requerimientos de Marketing".
2. En `Código.gs` borra todo, pega el contenido completo de `PEGAR-EN-GOOGLE.txt` y **guarda** (Ctrl+S).
3. Elige la función `instalar` y pulsa **Ejecutar**. Autoriza los permisos. Si aparece
   "Google no ha verificado esta aplicación", entra a *Configuración avanzada → Ir a Requerimientos de Marketing*.
4. En el registro de ejecución aparecen las **claves de los cuatro administradores**. Entrega a cada persona la suya.
5. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: **Yo**.
   Acceso: **Cualquier persona**. Copia el enlace que termina en `/exec`.
6. Entra al panel, abre **Configuración** y escribe el correo de cada administrador.
7. Envía un ticket de prueba y confirma que lleguen los correos.

El enlace es el formulario para las áreas. El panel es el mismo enlace más `?vista=admin`.

## Actualizar el código

Edita `Codigo.gs` o `Index.html`, ejecuta `node empaquetar.js`, pega el nuevo `PEGAR-EN-GOOGLE.txt`,
**ejecuta `instalar`** (conserva los tickets y pide los permisos nuevos, si los hay) y usa **Implementar → Administrar implementaciones → Editar → Versión: Nueva**.
Así el enlace no cambia.

## Conviene saber

- Cualquiera que tenga el enlace puede enviar tickets. Si `one.com.ec` usa Google Workspace, en el paso 5
  se puede limitar a personas de la organización.
- Google limita los correos diarios: 100 con una cuenta de Gmail y 1.500 con Workspace. Si un correo falla,
  el ticket queda guardado y el panel lo marca como "Correo sin enviar", con opción de reenviar.
- La hora del recordatorio es aproximada: Google lo envía dentro de esa hora.
- Clave olvidada: en *Configuración del proyecto → Propiedades de la secuencia de comandos* borra la propiedad
  `CLAVE_…` de esa persona y ejecuta `instalar` otra vez.
- Los adjuntos se guardan en la carpeta de Drive "Requerimientos de Marketing — Adjuntos" y cualquiera que tenga
  el enlace puede verlos. Hasta 40 MB por archivo; los que no caben en el correo (17 MB en total) van como enlace.
- La confirmación al solicitante no repite el nombre ni el detalle a propósito: el formulario es público y así
  nadie puede usarlo para enviar textos a direcciones ajenas.
- Para cambiar a los administradores se edita la lista `USUARIOS` en `Codigo.gs`.

## Pendientes de cada persona en Claude (`claude/`)

- `panel.html`: panel instalable desde la aplicación de Claude (https://claude.ai/artifact/PoroDPMmqRvYAxgCUg7DLf).
  Lee la hoja cada minuto con el conector de Google Sheets de quien lo usa, sin tocar el script de Google. Pregunta una
  vez quién usa la computadora y muestra solo sus pendientes. Es de solo lectura.
- `plugin/`: skill `pendientes-mkt` para pedir los pendientes conversando con Claude.
- Cada persona necesita el conector Google Sheets conectado y acceso a la hoja.

## Aplicación para Windows (`app/`)

Abre el panel, queda junto al reloj y avisa en la PC de cada ticket nuevo y de lo que le delegan a la persona.
El instalador no pide permisos de administrador.

- La primera vez pide el enlace del sitio (`…/exec`), el nombre y la clave. La clave no se guarda: se cambia por una
  llave propia de esa computadora, cifrada con la cuenta de Windows. Cambiar la clave desconecta todas las PC de esa
  persona; se admiten 5 por persona.
- Consulta el sitio cada minuto (`doPost` en `Codigo.gs`). Lo ocurrido con la PC apagada se avisa al encenderla.
- Los cambios del sitio se ven sin reinstalar. Solo hay que reinstalar si cambia algo dentro de `app/`.
- `node app/construir.js <carpeta>` crea el instalador en Linux (requiere `apt install nsis`). Pesa unos 300 KB: al
  instalar descarga Electron, el motor (150 MB), desde sus publicaciones oficiales en GitHub y comprueba su huella.
  Si la red lo bloquea, usa el `.zip` de Electron que esté junto al instalador.
- El instalador no está firmado, así que Windows muestra un aviso la primera vez.

## Probar en local

`node --test pruebas/*.test.js` prueba el servidor con los servicios de Google simulados.
`node pruebas/vista-previa.js` abre el sitio en <http://localhost:8123>; `/correo` muestra el último correo.
