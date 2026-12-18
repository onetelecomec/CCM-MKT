# Métricas orgánicas → Google Sheets

Recolecta todos los días las métricas orgánicas de **Facebook, Instagram y YouTube**
y las guarda en una hoja de Google Sheets. Esa hoja es tu histórico: crece sola,
no tiene el límite de un mes de Metricool, y Claude la puede leer desde Google Drive.

TikTok y LinkedIn quedan para una segunda fase (ver al final).

## Qué vas a tener en la hoja

| Pestaña | Una fila por | Contenido |
|---|---|---|
| `facebook_diario` | día y página | alcance, vistas, interacciones, seguidores ganados/perdidos, vistas de video |
| `facebook_posts` | publicación | reacciones, comentarios, compartidos, link |
| `instagram_diario` | día y cuenta | alcance, vistas, cuentas que interactuaron, likes, comentarios, compartidos, guardados, visitas al perfil |
| `instagram_posts` | publicación (feed y reels) | alcance, vistas, likes, comentarios, compartidos, guardados, link |
| `youtube_diario` | día y canal | vistas, minutos vistos, duración promedio, suscriptores ganados/perdidos, likes, comentarios |
| `youtube_videos` | video (top 200) | acumulado total de cada video |
| `seguidores` | día y cuenta | foto diaria de seguidores en cada red |

Las corridas no duplican filas: si un día se vuelve a pedir, se reemplaza con el dato más reciente.

---

## Instalación (una sola vez, ~1 hora)

### 1. Crear el repositorio
1. En GitHub, crea un repositorio **privado** (ej. `metricas-organicas`).
2. Ya está dentro del repo CCM-MKT, en la carpeta `metricas-organicas/` (el flujo automático vive en `.github/workflows/metricas.yml`).

### 2. La hoja de Google Sheets
1. En Google Drive crea una hoja nueva llamada **Métricas orgánicas**.
2. Copia su ID: es la parte de la URL entre `/d/` y `/edit`.
3. Ve a [Google Cloud Console](https://console.cloud.google.com/), crea un proyecto
   y activa **Google Sheets API**, **YouTube Analytics API** y **YouTube Data API v3**.
4. En *IAM y administración → Cuentas de servicio*, crea una cuenta de servicio
   y descarga una llave **JSON**.
5. Comparte la hoja con el correo de esa cuenta de servicio (termina en
   `iam.gserviceaccount.com`) como **Editor**.

### 3. Token de Meta (Facebook + Instagram)
1. En [developers.facebook.com](https://developers.facebook.com/) crea una app tipo **Empresa**.
2. En **Meta Business Suite → Configuración del negocio → Usuarios del sistema**,
   crea un usuario del sistema (rol Administrador), asígnale tus páginas y la app.
3. Genera un token para ese usuario con estos permisos:
   `pages_show_list`, `pages_read_engagement`, `read_insights`,
   `instagram_basic`, `instagram_manage_insights`, `business_management`.
   Elige caducidad **Nunca**.
4. Pon el ID de tu(s) página(s) de Facebook en `config.yaml` (lo ves en la página →
   *Información* → *Transparencia de la página*, o en Business Suite).
   La cuenta de Instagram vinculada se encuentra sola.

### 4. YouTube
1. En la misma consola de Google Cloud: *APIs y servicios → Pantalla de consentimiento OAuth*.
   Tipo **Externo**, agrega tu correo como usuario de prueba y luego pulsa
   **Publicar app** (si se queda en "Prueba", el permiso caduca cada 7 días).
2. *Credenciales → Crear credenciales → ID de cliente OAuth → App de escritorio*.
   Descarga el JSON y guárdalo como `scripts/client_secret.json` (no lo subas a GitHub).
3. En tu computadora:
   ```
   pip install google-auth-oauthlib
   python scripts/obtener_token_youtube.py
   ```
   Entra con la cuenta dueña del canal. Google avisará que la app no está verificada:
   es tu propia app, dale *Continuar*. El script imprime tres valores.

### 5. Secrets del repositorio
En GitHub: *Settings → Secrets and variables → Actions → New repository secret*.

| Nombre | Valor |
|---|---|
| `SHEET_ID` | el ID de la hoja (paso 2) |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | el contenido completo del JSON de la cuenta de servicio |
| `META_ACCESS_TOKEN` | el token del usuario del sistema (paso 3) |
| `YT_CLIENT_ID` | lo imprime el script del paso 4 |
| `YT_CLIENT_SECRET` | lo imprime el script del paso 4 |
| `YT_REFRESH_TOKEN` | lo imprime el script del paso 4 |

### 6. Cargar el histórico
*Actions → Métricas orgánicas → Run workflow*, y llena **Desde** con la fecha más antigua
que quieras. Hasta dónde llega cada red:

- **YouTube:** desde que existe el canal.
- **Facebook:** unos 2 años hacia atrás.
- **Instagram:** unos 2 años hacia atrás. Se pide día por día, así que dos años
  pueden tardar un par de horas por los límites de Meta; si se corta, vuelve a
  correrlo desde la última fecha guardada.

Sugerencia: corre primero un mes (ej. `2026-11-01`) para comprobar que todo funciona,
y después el histórico completo.

Desde ahí corre solo todos los días a las 6:17 am (hora de Ecuador).

---

## Cómo lo consulta Claude
Pídele algo como: *"Revisa la hoja Métricas orgánicas en mi Drive y compárame el
alcance de Instagram de 2025 contra 2026, mes por mes."*

## Mantenimiento
- **Meta cambia nombres de métricas** de vez en cuando. Si una deja de existir, el
  registro de la corrida lo avisa y las demás siguen funcionando; solo hay que
  quitarla o cambiarla en `config.yaml`.
- Si Meta retira la versión de su API, sube `api_version` en `config.yaml`.
- Si una corrida falla, GitHub te manda un correo.

## Fase 2: TikTok y LinkedIn
- **TikTok:** requiere crear una app en TikTok for Developers y pedir acceso a la
  *Display API* (métricas por video) o a la *Business API* (métricas de la cuenta
  de empresa). La cuenta en general guarda poca historia, así que conviene empezar
  a guardarla cuanto antes.
- **LinkedIn:** requiere que LinkedIn apruebe la app para la *Community Management API*.
  La aprobación puede tardar varias semanas; vale la pena pedirla ya.
