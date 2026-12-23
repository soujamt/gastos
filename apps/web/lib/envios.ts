/**
 * Si a una familia ya se le mandó su estado de cuenta del mes. La app no puede
 * ver WhatsApp: lo da por enviado al mandar o copiar la imagen, abrir el mensaje
 * o copiar el enlace, y se corrige a mano en el estado de cuenta.
 */
export type Envio =
  /** No debe nada: no hace falta mandárselo. */
  | "no-debe"
  | "falta"
  /** Sus cargos cambiaron después: el mensaje que recibió ya no vale. */
  | "cambio"
  | "enviado"

export function envioDe(cuenta: {
  balance: unknown
  chargesTotal: unknown
  sentAt: Date | null
  sentCharges: unknown
}): Envio {
  const debe = Number(cuenta.balance) > 0
  if (!cuenta.sentAt) return debe ? "falta" : "no-debe"
  return debe && Number(cuenta.sentCharges) !== Number(cuenta.chargesTotal)
    ? "cambio"
    : "enviado"
}
