import { describe, expect, it } from 'vitest'
import { enlaceCorreo, enlaceWhatsapp, numeroWhatsapp } from './enlaces'

describe('numeroWhatsapp', () => {
  it('agrega el código de Perú a un celular de 9 dígitos', () => {
    expect(numeroWhatsapp('934 567 812')).toBe('51934567812')
  })
  it('respeta números que ya traen código de país', () => {
    expect(numeroWhatsapp('+51 934-567-812')).toBe('51934567812')
    expect(numeroWhatsapp('0051934567812')).toBe('51934567812')
    expect(numeroWhatsapp('+1 (305) 555-0100')).toBe('13055550100')
  })
  it('rechaza teléfonos fijos sin código, vacíos o inválidos', () => {
    expect(numeroWhatsapp('014567890')).toBeNull()
    expect(numeroWhatsapp('')).toBeNull()
    expect(numeroWhatsapp(null)).toBeNull()
    expect(numeroWhatsapp('anexo 12')).toBeNull()
  })
})

describe('enlaces', () => {
  it('arma el mailto con asunto y cuerpo codificados', () => {
    expect(enlaceCorreo('rosa@example.com', 'Renovación: dominio', 'Hola Rosa,\nvence pronto & más')).toBe(
      'mailto:rosa@example.com?subject=Renovaci%C3%B3n%3A%20dominio&body=Hola%20Rosa%2C%0Avence%20pronto%20%26%20m%C3%A1s',
    )
  })
  it('arma el enlace de WhatsApp', () => {
    expect(enlaceWhatsapp('51934567812', 'Hola Rosa')).toBe('https://wa.me/51934567812?text=Hola%20Rosa')
  })
})
