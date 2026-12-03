import { describe, expect, it } from 'vitest'
import { correoValido, nombreComparable, revisarDocumento, revisarDocumentoComo, rucValido, tipoDocumentoDe } from './documentos'

describe('documentos', () => {
  it('valida el dígito verificador del RUC', () => {
    expect(rucValido('20100047218')).toBe(true) // RUC público de una empresa conocida
    expect(rucValido('20100047219')).toBe(false)
  })
  it('reconoce RUC, DNI y errores', () => {
    expect(revisarDocumento('')).toEqual({ estado: 'vacio' })
    expect(revisarDocumento('20100047218')).toEqual({ estado: 'ruc', tipo: 'empresa' })
    expect(revisarDocumento('12345678')).toEqual({ estado: 'dni' })
    expect(revisarDocumento('2010004721')).toMatchObject({ estado: 'invalido', grave: true })
    expect(revisarDocumento('20A00047218')).toMatchObject({ estado: 'invalido', grave: true })
    // Dígito verificador o prefijo dudosos: solo se avisa, para poder editar datos ya cargados
    expect(revisarDocumento('30100047218')).toMatchObject({ estado: 'invalido', grave: false })
    expect(revisarDocumento('20100047219')).toMatchObject({ estado: 'invalido', grave: false })
  })
  it('revisa según el tipo elegido', () => {
    expect(revisarDocumentoComo('ruc', '20100047218')).toEqual({ estado: 'ruc', tipo: 'empresa' })
    expect(revisarDocumentoComo('ruc', '12345678')).toMatchObject({ estado: 'invalido', grave: true })
    expect(revisarDocumentoComo('dni', '12345678')).toEqual({ estado: 'dni' })
    expect(revisarDocumentoComo('dni', '20100047218')).toMatchObject({ estado: 'invalido', grave: true })
    expect(tipoDocumentoDe('12345678')).toBe('dni')
    expect(tipoDocumentoDe('20100047218')).toBe('ruc')
    expect(tipoDocumentoDe(null)).toBe('ruc')
  })
  it('valida correos', () => {
    expect(correoValido('ana@empresa.pe')).toBe(true)
    expect(correoValido('ana@empresa')).toBe(false)
  })
  it('compara nombres sin tildes ni forma societaria', () => {
    expect(nombreComparable('Clínica San Martín E.I.R.L.')).toBe(nombreComparable('clinica san martin'))
    expect(nombreComparable('Transportes del Sur S.A.')).toBe('transportes del sur')
  })
})
