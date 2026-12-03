import { describe, expect, it } from 'vitest'
import { TIPOS } from './catalogos'
import { textoPeriodo, TIPOS_SERVICIO } from './tiposServicio'

describe('tipos de servicio', () => {
  it('cada tipo del catálogo tiene su configuración completa', () => {
    for (const t of TIPOS) {
      const c = TIPOS_SERVICIO[t.valor]
      expect(c.descripcion.length).toBeGreaterThan(10)
      expect(c.nombre.ejemplo).toBeTruthy()
      expect(c.vencimiento).toBeTruthy()
      expect(c.periodoPorDefecto).toBeGreaterThan(0)
    }
  })
  it('describe la duración en meses o años', () => {
    expect(textoPeriodo(1)).toBe('1 mes')
    expect(textoPeriodo(6)).toBe('6 meses')
    expect(textoPeriodo(12)).toBe('1 año')
    expect(textoPeriodo(36)).toBe('3 años')
  })
})
