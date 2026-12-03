import { describe, expect, it } from 'vitest'
import { mismosUmbrales, textoUmbrales, umbralGeneral, validarUmbrales } from './umbrales'

describe('umbralGeneral', () => {
  it('elige el juego que usan más tipos', () => {
    expect(umbralGeneral([{ umbrales: [90, 60, 30, 15] }, { umbrales: [60, 30, 15, 7] }, { umbrales: [60, 30, 15, 7] }])).toEqual([60, 30, 15, 7])
  })
  it('con empate gana el primero y sin datos el estándar', () => {
    expect(umbralGeneral([{ umbrales: [90, 60, 30, 15] }, { umbrales: [60, 30, 15, 7] }])).toEqual([90, 60, 30, 15])
    expect(umbralGeneral([])).toEqual([60, 30, 15, 7])
  })
})

describe('validarUmbrales', () => {
  it('acepta valores enteros de mayor a menor', () => {
    expect(validarUmbrales(['60', '30', '15', '7'])).toBeNull()
  })
  it('rechaza orden incorrecto, vacíos, ceros y decimales', () => {
    expect(validarUmbrales([60, 30, 30, 7])).toMatch(/mayor a menor/)
    expect(validarUmbrales(['60', '', '15', '7'])).toMatch(/entre 1 y 365/)
    expect(validarUmbrales([60, 30, 15, 0])).toMatch(/entre 1 y 365/)
    expect(validarUmbrales([60, 30, 15.5, 7])).toMatch(/entre 1 y 365/)
  })
})

describe('utilidades', () => {
  it('compara y describe umbrales', () => {
    expect(mismosUmbrales([60, 30, 15, 7], [60, 30, 15, 7])).toBe(true)
    expect(mismosUmbrales([60, 30, 15, 7], [90, 30, 15, 7])).toBe(false)
    expect(textoUmbrales([60, 30, 15, 7])).toBe('60, 30, 15 y 7 días antes')
  })
})
