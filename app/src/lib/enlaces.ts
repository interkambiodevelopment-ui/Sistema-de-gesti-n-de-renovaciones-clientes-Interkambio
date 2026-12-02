/** Enlace que abre el programa de correo con destinatario, asunto y texto listos. */
export function enlaceCorreo(correo: string, asunto: string, cuerpo: string): string {
  // mailto usa %20 para espacios (URLSearchParams pondría "+", que algunos programas muestran tal cual).
  return `mailto:${encodeURIComponent(correo.trim()).replace(/%40/g, '@')}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`
}

/**
 * Número en formato internacional solo con dígitos, como lo pide WhatsApp.
 * Un celular peruano de 9 dígitos (empieza con 9) recibe el código 51.
 * Devuelve null si no parece un número válido.
 */
export function numeroWhatsapp(telefono: string | null | undefined): string | null {
  if (!telefono) return null
  let d = telefono.replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.length === 9 && d.startsWith('9')) d = `51${d}`
  return d.length >= 10 && d.length <= 15 ? d : null
}

/** Enlace que abre WhatsApp (web o app) con el número y el mensaje escritos. */
export function enlaceWhatsapp(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}
