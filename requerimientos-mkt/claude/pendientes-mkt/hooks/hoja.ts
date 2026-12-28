import type { Ticket } from '../types'

export const HOJA = '1qKu7mi0nREoSxMYsprZK8QgtgHO-nDWGsL7aAAiYh_k'
export const EQUIPO = ['Andrés Naranjo', 'Diego Cedeño', 'Jesús Zambrano', 'Verónica Gómez']
const ABIERTOS = ['Pendiente', 'En proceso']

const simple = (t: unknown) =>
  String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

/** La fecha de hoy en Ecuador (UTC-5 todo el año). */
export const hoyEn = (ahora: number) => new Date(ahora - 5 * 3600000).toISOString().slice(0, 10)

/** Las filas de la hoja convertidas en los pendientes de una persona, del más urgente al último. */
export function pendientesDe(filas: unknown, quien: string, hoy: string): Ticket[] {
  if (!Array.isArray(filas) || !Array.isArray(filas[0])) throw new Error('columnas')
  // Cada columna se busca por su título, por si cambia el orden.
  const titulos = (filas[0] as unknown[]).map(simple)
  const col = (n: string) => titulos.indexOf(simple(n))
  const c = {
    id: col('N.º'), area: col('Área'), tipo: col('Requerimiento'), detalle: col('Detalle'), solicitante: col('Solicitante'),
    fecha: col('Fecha requerida'), estado: col('Estado'), responsable: col('Responsable'),
  }
  if (c.id < 0 || c.estado < 0 || c.responsable < 0) throw new Error('columnas')
  return (filas.slice(1) as unknown[][])
    .filter(f => f[c.id] && ABIERTOS.includes(String(f[c.estado])) && simple(f[c.responsable]) === simple(quien))
    .map(f => {
      const de = (i: number) => String(f[i] ?? '').trim()
      const fecha = /^\d{4}-\d{2}-\d{2}$/.test(de(c.fecha)) ? de(c.fecha) : ''
      return {
        id: de(c.id), area: de(c.area), tipo: de(c.tipo), detalle: de(c.detalle).slice(0, 1500), solicitante: de(c.solicitante), fecha, estado: de(c.estado),
        dias: fecha ? Math.round((Date.parse(fecha) - Date.parse(hoy)) / 86400000) : null,
      }
    })
    .sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9') || a.id.localeCompare(b.id))
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export function plazo(t: Ticket): string {
  if (t.dias === null) return 'Sin fecha'
  if (t.dias < -1) return `Venció hace ${-t.dias} días`
  if (t.dias === -1) return 'Venció ayer'
  if (t.dias === 0) return 'Es para hoy'
  if (t.dias === 1) return 'Es para mañana'
  return `Para el ${Number(t.fecha.slice(8))} de ${MESES[Number(t.fecha.slice(5, 7)) - 1]}, en ${t.dias} días`
}

export const vencidos = (l: Ticket[]) => l.filter(t => t.dias !== null && t.dias < 0).length
export const deHoy = (l: Ticket[]) => l.filter(t => t.dias === 0).length
export function resumen(l: Ticket[]): string {
  const v = vencidos(l), h = deHoy(l)
  return [v ? `${v} ${v === 1 ? 'vencido' : 'vencidos'}` : '', h ? `${h} para hoy` : ''].filter(Boolean).join(' y ') || 'Nada vencido ni para hoy'
}
