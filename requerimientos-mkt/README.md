# Requerimientos de Marketing

Sitio para que las áreas pidan trabajos a Marketing. Está hecho en Google Apps Script:
los tickets se guardan en una hoja de Google y los correos salen solos.

- **Formulario:** área, tipo de requerimiento, detalle (obligatorio), nombre y fecha opcional.
- **Correo por ticket** a `requerimientosmkt@one.com.ec`, con el detalle y las demás actividades pendientes.
- **Recordatorio** de pendientes de lunes a viernes a las 08:00 (se cambia o apaga en el panel).
- **Panel de administrador** con clave: editar tickets, estados y notas; cambiar áreas, tipos,
  correo de avisos, recordatorio y clave.

## Instalar (una sola vez)

Usa la cuenta de Google que será la dueña: los correos saldrán desde esa cuenta.

1. Entra a <https://script.google.com> y crea un **Nuevo proyecto**. Ponle de nombre "Requerimientos de Marketing".
2. Borra lo que trae `Código.gs` y pega el contenido de `Codigo.gs`.
3. Junto a "Archivos" pulsa **+ → HTML**, llámalo `Index` (sin `.html`) y pega el contenido de `Index.html`.
4. En **Configuración del proyecto** activa "Mostrar el archivo de manifiesto appsscript.json",
   vuelve al editor y pega ahí el contenido de `appsscript.json`. Guarda.
5. Elige la función `instalar` y pulsa **Ejecutar**. Autoriza los permisos. Si aparece
   "Google no ha verificado esta aplicación", entra a *Configuración avanzada → Ir a Requerimientos de Marketing*.
6. En el registro de ejecución aparece la **clave de administrador**: cópiala.
7. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: **Yo**.
   Acceso: **Cualquier persona**. Copia el enlace que termina en `/exec`.
8. Abre el enlace, envía un ticket de prueba y confirma que llegue el correo.

El enlace es el formulario para las áreas. El panel es el mismo enlace más `?vista=admin`.

## Actualizar el código

Pega los archivos nuevos y usa **Implementar → Administrar implementaciones → Editar → Versión: Nueva**.
Así el enlace no cambia.

## Conviene saber

- Cualquiera que tenga el enlace puede enviar tickets. Si `one.com.ec` usa Google Workspace, en el paso 7
  se puede limitar a personas de la organización.
- Google limita los correos diarios: 100 con una cuenta de Gmail y 1.500 con Workspace. Si un correo falla,
  el ticket queda guardado y el panel lo marca como "Correo sin enviar", con opción de reenviar.
- La hora del recordatorio es aproximada: Google lo envía dentro de esa hora.
- Clave olvidada: en *Configuración del proyecto → Propiedades de la secuencia de comandos* borra
  `CLAVE_HASH` y ejecuta `instalar` otra vez.

## Probar en local

`node --test pruebas/servidor.test.js` prueba el servidor con los servicios de Google simulados.
`node pruebas/vista-previa.js` abre el sitio en <http://localhost:8123>; `/correo` muestra el último correo.
