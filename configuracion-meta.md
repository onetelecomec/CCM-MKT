# Configuración actual de Meta (Facebook / Instagram)

Última verificación: 2026-12-18 (consultado en vivo desde los conectores Meta Ads y Metricool).

## 1. ¿Qué se puede publicar y con qué herramienta?

| Tipo de publicación | Herramienta | Estado |
|---|---|---|
| Publicaciones orgánicas (posts, reels, historias) en Facebook e Instagram | **Metricool** (programar publicaciones / enviarlas a revisión) | Conectado |
| Anuncios pagados (campañas, conjuntos de anuncios, anuncios, creativos) | **Meta Ads** | Conectado |
| Promocionar (boost) un post existente de Instagram | **Meta Ads** (`boost IG post`) | Conectado |

> El conector Meta Ads **no publica posts orgánicos**; para eso se usa Metricool.
> Todo anuncio creado con Meta Ads queda **en PAUSA** hasta que se active de forma explícita.

## 2. Marca en Metricool

| Campo | Valor |
|---|---|
| Marca | `one.com.ecu` (ID 8719362) |
| Zona horaria | America/Guayaquil |
| Facebook (página) | 104772652095176 — OneTelecom |
| Instagram | @one.com.ecu |
| Threads | @one.com.ecu |
| TikTok | @one.com.ec |
| YouTube | UC3DC452ioELYVa9mp6yGLjg |
| Facebook Ads | act_931983177996310 |
| TikTok Ads | 7322596807689797633 |

## 3. Cuentas publicitarias de Meta

Todas activas, moneda USD, presupuesto diario mínimo USD 1,00.

| Cuenta | ID | Negocio (Business Manager) | Método de pago |
|---|---|---|---|
| **ONETELECOM CIA.LTDA.** (principal) | 931983177996310 | OneTelecom Cia.Ltda. (218066930642864) | Sí |
| ArcaTelecom S.A. | 2972543942953437 | ArcaTelecom S.A. (1000446549512373) | Sí |
| SOLUCIONES INMOBILIARIAS INTEGRALES ONE | 3304941896346320 | Soluciones Inmobiliarias Integrales One Inmointegral (1132888588923763) | Sí |
| El Trapiche | 2292831924964940 | Soluciones Inmobiliarias Integrales One Inmointegral (1132888588923763) | **No** |
| OneBusinessEcuador | 1493435782090798 | (sin negocio propietario) | **No** |
| (sin nombre) | 1186047052324114 | (sin negocio propietario) | Sí |

Las cuentas sin método de pago no pueden entregar anuncios hasta que se agregue uno.

## 4. Páginas de Facebook

| Página | ID | Negocio | Uso en anuncios |
|---|---|---|---|
| OneTelecom | 104772652095176 | OneTelecom Cia.Ltda. | Sí (acceso directo del usuario) |
| Vigía Smart | 1356414714213638 | OneTelecom Cia.Ltda. | Vía Business Manager |

## 5. Instagram vinculado a la cuenta ONETELECOM CIA.LTDA.

| Usuario | ID de Instagram | Página de Facebook enlazada |
|---|---|---|
| @one.com.ecu | 17841450175623896 | 104772652095176 (OneTelecom) |

## 6. Datos en formato JSON

```json
{
  "verificado": "2026-12-18",
  "metricool": {
    "brand_id": 8719362,
    "label": "one.com.ecu",
    "timezone": "America/Guayaquil",
    "facebook_page_id": "104772652095176",
    "instagram": "one.com.ecu",
    "threads": "one.com.ecu",
    "tiktok": "one.com.ec",
    "youtube_channel_id": "UC3DC452ioELYVa9mp6yGLjg",
    "facebook_ads": "act_931983177996310",
    "tiktok_ads": "7322596807689797633"
  },
  "meta_ads": {
    "cuenta_principal": "931983177996310",
    "cuentas": [
      {"id": "931983177996310",  "nombre": "ONETELECOM CIA.LTDA.", "business_id": "218066930642864", "pago": true},
      {"id": "2972543942953437", "nombre": "ArcaTelecom S.A.", "business_id": "1000446549512373", "pago": true},
      {"id": "3304941896346320", "nombre": "SOLUCIONES INMOBILIARIAS INTEGRALES ONE", "business_id": "1132888588923763", "pago": true},
      {"id": "2292831924964940", "nombre": "El Trapiche", "business_id": "1132888588923763", "pago": false},
      {"id": "1493435782090798", "nombre": "OneBusinessEcuador", "business_id": null, "pago": false},
      {"id": "1186047052324114", "nombre": null, "business_id": null, "pago": true}
    ],
    "moneda": "USD",
    "presupuesto_diario_minimo_centavos": 100
  },
  "paginas_facebook": [
    {"id": "104772652095176", "nombre": "OneTelecom"},
    {"id": "1356414714213638", "nombre": "Vigía Smart"}
  ],
  "instagram": [
    {"id": "17841450175623896", "usuario": "one.com.ecu", "page_id": "104772652095176", "cuenta_publicitaria": "931983177996310"}
  ]
}
```
