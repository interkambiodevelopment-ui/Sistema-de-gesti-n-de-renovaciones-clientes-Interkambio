import { describe, expect, it } from 'vitest'
import { columnasDuracion, duracionDe, leerDuracion, renovacionesPorAno, sumarDuracion, textoDuracion, validarDuracion } from './duracion'

describe('duración', () => {
  it('lee la duración guardada en días o en meses', () => {
    expect(duracionDe({ periodo_meses: 12, periodo_dias: null })).toEqual({ cantidad: 12, unidad: 'meses' })
    expect(duracionDe({ periodo_meses: 1, periodo_dias: 15 })).toEqual({ cantidad: 15, unidad: 'dias' })
  })
  it('suma días o meses a una fecha', () => {
    expect(sumarDuracion('2026-12-03', { cantidad: 15, unidad: 'dias' })).toBe('2026-12-18')
    expect(sumarDuracion('2026-12-03', { cantidad: 3, unidad: 'meses' })).toBe('2027-03-03')
  })
  it('describe la duración', () => {
    expect(textoDuracion({ cantidad: 1, unidad: 'dias' })).toBe('1 día')
    expect(textoDuracion({ cantidad: 15, unidad: 'dias' })).toBe('15 días')
    expect(textoDuracion({ cantidad: 1, unidad: 'meses' })).toBe('1 mes')
    expect(textoDuracion({ cantidad: 24, unidad: 'meses' })).toBe('2 años')
  })
  it('prepara las columnas de la base de datos', () => {
    expect(columnasDuracion({ cantidad: 15, unidad: 'dias' })).toEqual({ periodo_dias: 15, periodo_meses: 1 })
    expect(columnasDuracion({ cantidad: 6, unidad: 'meses' })).toEqual({ periodo_dias: null, periodo_meses: 6 })
  })
  it('valida los límites', () => {
    expect(validarDuracion({ cantidad: 365, unidad: 'dias' })).toBeNull()
    expect(validarDuracion({ cantidad: 400, unidad: 'dias' })).toMatch(/365 días/)
    expect(validarDuracion({ cantidad: 0, unidad: 'meses' })).toMatch(/120 meses/)
  })
  it('entiende lo que se escribe en el Excel', () => {
    expect(leerDuracion('12')).toEqual({ cantidad: 12, unidad: 'meses' })
    expect(leerDuracion(6)).toEqual({ cantidad: 6, unidad: 'meses' })
    expect(leerDuracion('15 días')).toEqual({ cantidad: 15, unidad: 'dias' })
    expect(leerDuracion('3 Meses')).toEqual({ cantidad: 3, unidad: 'meses' })
    expect(leerDuracion('1 año')).toEqual({ cantidad: 12, unidad: 'meses' })
    expect(leerDuracion('2 semanas')).toEqual({ cantidad: 14, unidad: 'dias' })
    expect(leerDuracion('pronto')).toBeNull()
  })
  it('anualiza según la duración', () => {
    expect(renovacionesPorAno({ cantidad: 3, unidad: 'meses' })).toBe(4)
    expect(renovacionesPorAno({ cantidad: 73, unidad: 'dias' })).toBe(5)
  })
})
