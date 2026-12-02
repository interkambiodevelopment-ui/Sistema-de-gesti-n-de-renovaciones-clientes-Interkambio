import { describe, expect, it } from 'vitest'
import { agruparPorRevision } from './revisiones'

describe('agruparPorRevision', () => {
  const revisiones = [
    { id: 'r2', ejecutada_en: '2026-12-02T18:31:05Z' },
    { id: 'r1', ejecutada_en: '2026-12-02T17:34:10Z' },
  ]
  it('asigna cada aviso a la revisión que terminó justo después', () => {
    const avisos = [
      { id: 'a', simulado_en: '2026-12-02T17:34:08Z' },
      { id: 'b', simulado_en: '2026-12-02T17:34:10Z' },
      { id: 'c', simulado_en: '2026-12-02T18:31:01Z' },
    ]
    const g = agruparPorRevision(avisos, revisiones)
    expect(g.get('r1')?.map((a) => a.id)).toEqual(['a', 'b'])
    expect(g.get('r2')?.map((a) => a.id)).toEqual(['c'])
  })
  it('deja aparte los avisos posteriores a la última revisión registrada', () => {
    const g = agruparPorRevision([{ id: 'x', simulado_en: '2026-12-02T19:00:00Z' }], revisiones)
    expect(g.get(null)?.map((a) => a.id)).toEqual(['x'])
  })
})
