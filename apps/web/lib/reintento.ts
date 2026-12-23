/**
 * Con mala señal se puede perder la respuesta de algo que sí se guardó. Quien
 * vuelve a enviar dice hace cuánto fue el primer intento, para que el servidor
 * busque si aquel llegó y no lo repita. Se manda cuánto pasó y no la hora: el
 * reloj del celular puede no coincidir con el del servidor.
 */
const CAMPO = "reintento"
/** Un envío puede tardar más que otro en llegar. */
const MARGEN_MS = 5000

export function marcarReintento(datos: FormData, primerIntento: number) {
  datos.set(CAMPO, String(Date.now() - primerIntento))
}

/** Desde cuándo pudo guardarse el primer intento; null si este es el primero. */
export function primerIntentoDe(datos: FormData): Date | null {
  const hace = Number(datos.get(CAMPO))
  return hace > 0 ? new Date(Date.now() - hace - MARGEN_MS) : null
}
