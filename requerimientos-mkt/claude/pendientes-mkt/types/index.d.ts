export type Ticket = {
  id: string
  area: string
  tipo: string
  detalle: string
  solicitante: string
  fecha: string
  estado: string
  /** Días que faltan; negativo si ya venció, null si no tiene fecha. */
  dias: number | null
}

export type Vista = {
  /** Nombre de la persona, o '' mientras no se sepa. */
  quien: string
  tickets: Ticket[]
  /** Los que llegaron y todavía no abre. */
  nuevos: string[]
  /** El ticket desplegado, o ''. */
  abierto: string
  /** Cuándo se leyó la hoja (milisegundos), 0 si aún no. */
  leido: number
  error: string
}

declare module 'claude-code' {
  interface PluginState {
    'pendientes-mkt': { vista: Shaped<Vista> }
  }
}
