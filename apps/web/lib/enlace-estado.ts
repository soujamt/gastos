import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto"

/**
 * Enlaces de solo lectura al estado de cuenta de una familia en un mes, para
 * mandarlos por WhatsApp a quien no tiene usuario en la app.
 *
 * El enlace es `/e/<período>-<familia>-<firma>`. La firma es un HMAC de esos
 * dos números con una clave derivada del secreto de Auth.js, así que no se
 * puede adivinar ni cambiar el número de familia para ver a otra. No caduca:
 * el mismo mes y familia dan siempre el mismo enlace, y muestra los datos al
 * día (un pago registrado después ya se ve). Cambiar AUTH_SECRET invalida
 * todos los enlaces enviados (y cierra las sesiones abiertas).
 *
 * Solo para el servidor: usa node:crypto y el secreto.
 */

/** 22 caracteres base64url = 132 bits de firma. */
const LARGO_FIRMA = 22
const PATRON_TOKEN = new RegExp(
  `^([1-9][0-9]{0,8})-([1-9][0-9]{0,8})-([A-Za-z0-9_-]{${LARGO_FIRMA}})$`
)

let claveCache: Buffer | null = null

/**
 * Clave propia de los enlaces, derivada del secreto de Auth.js con otro
 * propósito: una firma de enlace nunca sirve para nada más.
 */
function clave(): Buffer {
  if (claveCache) return claveCache
  // Mismo orden que Auth.js para encontrar su secreto.
  const secreto = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!secreto) {
    throw new Error("Falta AUTH_SECRET: no se pueden firmar enlaces públicos")
  }
  claveCache = Buffer.from(
    hkdfSync("sha256", secreto, "gastosfam", "enlace-estado-de-cuenta/v1", 32)
  )
  return claveCache
}

function firmar(periodId: number, familyId: number): string {
  return createHmac("sha256", clave())
    .update(`${periodId}:${familyId}`)
    .digest("base64url")
    .slice(0, LARGO_FIRMA)
}

/** Ruta pública (sin dominio) del estado de cuenta de una familia en un mes. */
export function rutaEstadoPublico(periodId: number, familyId: number): string {
  return `/e/${periodId}-${familyId}-${firmar(periodId, familyId)}`
}

/** Valida un token de enlace. Devuelve null si está mal formado o la firma no coincide. */
export function leerTokenEstado(
  token: string
): { periodId: number; familyId: number } | null {
  const partes = PATRON_TOKEN.exec(token)
  if (!partes) return null
  const periodId = Number(partes[1])
  const familyId = Number(partes[2])
  const esperada = Buffer.from(firmar(periodId, familyId))
  const recibida = Buffer.from(partes[3]!)
  // Comparación en tiempo constante: no revela cuántos caracteres acertó.
  if (!timingSafeEqual(esperada, recibida)) return null
  return { periodId, familyId }
}
