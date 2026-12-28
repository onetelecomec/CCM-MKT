import { expect, mock, test } from 'claude-code/testing'

const T = ['N.º', 'Ingreso', 'Área', 'Requerimiento', 'Detalle', 'Solicitante', 'Fecha requerida', 'Estado', 'Notas de Marketing', 'Última actualización', 'Correo', 'Email del solicitante', 'Responsable']
const fila = (id: string, tipo: string, fecha: string, estado: string, quien: string) => [id, '', 'Comercial', tipo, 'Detalle de ' + id, 'Ana', fecha, estado, '', '', '', '', quien]
const J = 'Jesús Zambrano'
const AHORA = Date.parse('2026-12-28T21:00:00Z')
const PANE = { plugin: 'pendientes-mkt', component: 'Pane', requestId: 'pendientes-mkt', props: { title: 'x', isFocused: false, bodyColumns: 46, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as const

function preparar(on: any, filas: unknown[][], tienda: Record<string, unknown> = {}) {
  const toasts: string[] = []
  const clock = mock.clock(on, { now: AHORA })
  mock.store(on, tienda)
  on('command.register', () => ({ value: { command: 'pendientes' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', (_: unknown, e: any) => { toasts.push(e.text); return { value: undefined } })
  on('ui.notify', () => ({ value: { isSent: true, channel: 'client' } }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('tool.list', () => ({ value: [{ name: 'mcp__claude_ai_Google_Sheets__get_values', description: '', mcp: true }] }))
  on('mcp.call', () => ({ value: { content: [{ type: 'text', text: JSON.stringify({ values: [T, ...filas] }) }], isError: false } }))
  return { toasts, clock }
}
const inicio = { cwd: '/', surface: 'desktop', isInteractive: true } as const

test('pregunta quién una vez y muestra solo lo suyo', async ($, on) => {
  const { clock, toasts } = preparar(on, [
    fila('MKT-0002', 'IVR', '2026-12-30', 'Pendiente', J), fila('MKT-0001', 'Cuñas', '2026-12-27', 'En proceso', 'Jesus Zambrano'),
    fila('MKT-0003', 'Animaciones', '2026-12-28', 'Terminado', J), fila('MKT-0004', 'Post estático', '2026-12-28', 'Pendiente', 'Andrés Naranjo'), ['MKT-0005'],
  ])
  await $.session.start(inicio)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Quién eres/ }))?.text).toBe('¿Quién eres?')
  await ui.press({ key: 'soy-' + J })
  expect((await ui.find({ type: 'Text', text: /Jesús, tienes/ }))?.text).toBe('Jesús, tienes 2 pendientes')
  expect(await ui.find({ type: 'Text', text: /Post estático/ })).toBe(undefined)
  expect(await ui.find({ type: 'Text', text: /Animaciones/ })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: /Venció/ }))?.text).toBe('Venció ayer')
  expect(toasts).toEqual(['Jesús, tus pendientes de hoy. 1 vencido.'])
  await ui.press({ key: 'MKT-0002' })
  expect((await ui.find({ type: 'Text', text: /Detalle de/ }))?.text).toBe('Detalle de MKT-0002')
  await clock.advance(60000)
  expect(toasts.length).toBe(1)
  await ui.unmount()
})

test('avisa una vez de lo que le asignan', async ($, on) => {
  const filas = [fila('MKT-0001', 'IVR', '2027-01-05', 'Pendiente', J)]
  const { clock, toasts } = preparar(on, filas, { quien: J })
  await $.session.start(inicio)
  await clock.advance(1000)
  expect(toasts).toEqual([])
  filas.push(fila('MKT-0009', 'Cuñas', '2026-12-29', 'Pendiente', J))
  await clock.advance(60000)
  await clock.advance(60000)
  expect(toasts).toEqual(['Te asignaron MKT-0009. Cuñas. Es para mañana.'])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^Nuevo$/ }))?.text).toBe('Nuevo')
  await ui.unmount()
})

test('la persona elegida al instalar no se vuelve a preguntar', { options: { persona: 'Verónica Gómez' } }, async ($, on) => {
  const { clock } = preparar(on, [])
  await $.session.start(inicio)
  await clock.advance(1000)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /Verónica/ }))?.text).toBe('Verónica, estás al día')
    await ui.unmount()
  }
})
