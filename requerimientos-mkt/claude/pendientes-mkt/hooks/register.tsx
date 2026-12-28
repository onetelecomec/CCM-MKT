import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Ticket, Vista } from '../types'
import { EQUIPO, HOJA, hoyEn, pendientesDe, plazo, resumen } from './hoja'

const PANEL = 'pendientes-mkt'
const COLOR = '#DF1683'
const CADA = 60000
const VACIA: Vista = { quien: '', tickets: [], nuevos: [], abierto: '', leido: 0, error: '' }
const vista = atom({ plugin: 'pendientes-mkt', key: 'vista' } as const, VACIA, { shape: 'vista-1' })

type Motor = EngineInterface
const poner = ($: Motor, cambio: Partial<Vista>) => update($, vista, v => ({ ...v, ...cambio }))

/** Las filas de la hoja, leídas con el conector de Google Sheets de quien usa Claude. */
async function filas($: Motor): Promise<unknown> {
  const nombres = (await $.tool.list()).map(t => /^mcp__(.+)__get_values$/.exec(t.name)?.[1]).filter(n => n !== undefined)
  const servidor = nombres.find(n => /google.?sheets/i.test(n)) ?? nombres[0]
  if (servidor === undefined) throw new Error('conector')
  const r = await $.mcp.call(servidor, 'get_values', { spreadsheetId: HOJA, range: 'Tickets!A:M' })
  if (r.isError) throw new Error('acceso')
  const texto = r.content.map(b => ('text' in b && typeof b.text === 'string' ? b.text : '')).find(t => t.trim().startsWith('{'))
  const datos = (r.structuredContent ?? JSON.parse(texto ?? '{}')) as { values?: unknown }
  return datos.values
}

const ERRORES: Record<string, string> = {
  conector: 'Conecta Google Sheets en la configuración de Claude, en Conectores.',
  acceso: 'Google no dejó leer la hoja. Pide que la compartan con tu cuenta de Google.',
  columnas: 'La hoja cambió: no encuentro las columnas de los tickets.',
}

async function avisar($: Motor, titulo: string, texto: string, key: string) {
  $.ui.toast(`${titulo}. ${texto}`, { timeoutMs: 12000 })
  await $.ui.notify(texto, { title: titulo, key }).catch(() => undefined)
}

/** Lee la hoja, actualiza el panel y avisa de lo que no se había avisado. Devuelve si pudo leer. */
async function consultar($: Motor): Promise<boolean> {
  const { quien } = await read($, vista)
  if (!quien) return true
  let tickets: Ticket[]
  const ahora = await $.clock.now()
  try {
    tickets = pendientesDe(await filas($), quien, hoyEn(ahora))
  } catch (e) {
    const clave = e instanceof Error ? e.message : ''
    await poner($, { error: ERRORES[clave] ?? 'No pude leer la hoja. Lo intento otra vez en un minuto.' })
    return false
  }
  // Lo ya avisado se guarda en la computadora: abrir otra conversación no repite los avisos.
  const ids = tickets.map(t => t.id)
  const antes = (await $.store.get(`vistos:${quien}`)) as string[] | undefined
  const llegaron = antes ? tickets.filter(t => !antes.includes(t.id)) : []
  await $.store.set(`vistos:${quien}`, ids)
  await update($, vista, v => ({
    ...v, tickets, leido: ahora, error: '', nuevos: [...new Set([...v.nuevos, ...llegaron.map(t => t.id)])].filter(i => ids.includes(i)),
  }))
  const [uno] = llegaron
  if (uno && llegaron.length === 1) await avisar($, `Te asignaron ${uno.id}`, `${uno.tipo}. ${plazo(uno)}.`, uno.id)
  else if (uno) await avisar($, `Te asignaron ${llegaron.length} requerimientos`, llegaron.slice(0, 3).map(t => t.tipo).join(', ') + '.', 'varios')
  else await recordar($, quien, tickets, hoyEn(ahora))
  return true
}

/** Una vez al día, lo vencido y lo que es para hoy. */
async function recordar($: Motor, quien: string, tickets: Ticket[], hoy: string) {
  if (!tickets.some(t => t.dias !== null && t.dias <= 0) || (await $.store.get(`dia:${quien}`)) === hoy) return
  await $.store.set(`dia:${quien}`, hoy)
  await avisar($, `${quien.split(' ')[0]}, tus pendientes de hoy`, `${resumen(tickets)}.`, 'dia')
}

async function elegir($: Motor, quien: string) {
  await $.store.set('quien', quien)
  await poner($, { ...VACIA, quien })
  await consultar($)
}

const abrir = ($: Motor) => $.ui.open({ id: PANEL, title: 'Mis pendientes', columns: 46 })

/** Los conectores pueden tardar en estar listos al abrir la conversación: se insiste unas veces. */
async function empezar($: Motor, intento: number) {
  if (!(await consultar($)) && intento < 4) $.clock.after(6000, () => void empezar($, intento + 1))
}

export const register: Register = (on, options) => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'pendientes', description: 'Muestra tus pendientes de Marketing al lado del chat' })
    const elegida = EQUIPO.find(p => p === options.persona)
    const guardada = (await $.store.get('quien')) as string | undefined
    await poner($, { quien: elegida ?? guardada ?? '' })
    void abrir($)
    $.clock.after(500, () => void empezar($, 1))
    $.clock.every(CADA, () => void consultar($))
    return next(e)
  })

  on('command.run', { command: 'pendientes' }, async $ => {
    await abrir($)
    await consultar($)
    const v = await read($, vista)
    return { text: !v.quien ? 'Elige tu nombre en el panel.' : v.error || `${v.quien}: ${v.tickets.length} pendientes. ${resumen(v.tickets)}.` }
  })

  on('ui.render', { component: 'Pane', requestId: PANEL }, async ($, e) => {
    const { Box, Button, Link, Text } = $.ui.resolve(e)
    const v = await read($, vista)

    if (!v.quien) {
      return (
        <Box flexDirection="column" gap="md">
          <Box backgroundColor={COLOR} paddingX="md" paddingY="sm" flexDirection="column">
            <Text color="#ffffff" size="heading" weight="bold">¿Quién eres?</Text>
            <Text color="#ffffff">Verás solo tus pendientes. Se pregunta una vez.</Text>
          </Box>
          <Box flexDirection="column" gap="sm">
            {EQUIPO.map(p => <Button key={`soy-${p}`} label={p} variant="primary" onPress={() => elegir($, p)} />)}
          </Box>
        </Box>
      )
    }

    const n = v.tickets.length
    const cabeza = (
      <Box backgroundColor={COLOR} paddingX="md" paddingY="sm" flexDirection="column">
        <Text color="#ffffff" size="heading" weight="bold">
          {v.leido ? `${v.quien.split(' ')[0]}, ${n === 0 ? 'estás al día' : n === 1 ? 'tienes 1 pendiente' : `tienes ${n} pendientes`}` : `${v.quien.split(' ')[0]}, buscando tus pendientes…`}
        </Text>
        {v.leido > 0 && n > 0 && <Text color="#ffffff">{resumen(v.tickets)}</Text>}
      </Box>
    )
    if (e.props.placement === 'widget') return cabeza

    return (
      <Box flexDirection="column" gap="md">
        {cabeza}
        {v.error !== '' && <Text color={COLOR}>{v.error}</Text>}
        <Box flexDirection="column" gap="sm">
          {v.tickets.map(t => {
            const abierto = v.abierto === t.id
            const urgente = t.dias !== null && t.dias <= 0
            return (
              <Button
                key={t.id}
                label={`${t.tipo}, ${t.id}, ${plazo(t)}`}
                plain
                onPress={() => update($, vista, x => ({ ...x, abierto: x.abierto === t.id ? '' : t.id, nuevos: x.nuevos.filter(i => i !== t.id) }))}
              >
                <Box flexDirection="column" borderStyle="round" borderColor={urgente || v.nuevos.includes(t.id) ? COLOR : 'promptBorder'} paddingX="sm" paddingY="xs">
                  {v.nuevos.includes(t.id) && <Text color={COLOR} weight="bold">Nuevo</Text>}
                  <Text weight="semibold">{t.tipo}</Text>
                  <Text color={urgente ? COLOR : undefined} weight={urgente ? 'bold' : 'regular'}>{plazo(t)}</Text>
                  <Text dimColor size="footnote">{t.id}, {t.solicitante}, {t.estado.toLowerCase()}</Text>
                  {abierto && <Text>{t.detalle}</Text>}
                </Box>
              </Button>
            )
          })}
        </Box>
        <Box gap="sm" flexWrap="wrap" alignItems="center">
          <Button key="actualizar" label="Actualizar" onPress={() => consultar($)} />
          <Link href={`https://docs.google.com/spreadsheets/d/${HOJA}/edit`} label="Abrir la hoja" />
          {!EQUIPO.includes(String(options.persona)) && <Button key="cambiar" label={`No soy ${v.quien.split(' ')[0]}`} dimColor onPress={async () => { await $.store.delete('quien'); await poner($, VACIA) }} />}
        </Box>
      </Box>
    )
  })
}
