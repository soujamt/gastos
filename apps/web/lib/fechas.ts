/**
 * Fechas de la app. Dos reglas:
 *
 * - "Hoy" es el día en Lima, donde viven las familias, no el del reloj del
 *   servidor: Vercel corre en UTC y desde las 7 p. m. ya sería mañana.
 * - Una fecha de pago es un día del calendario, no un instante: se guarda como
 *   la medianoche UTC de ese día y se muestra con `timeZone: "UTC"`, así sale
 *   el mismo día en cualquier servidor.
 */

/** La zona horaria de las familias. */
export const ZONA_HORARIA = "America/Lima"

// Por partes y no con un formato de país: el orden no depende del idioma.
const formatoDeDia = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONA_HORARIA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

/** Qué día era en Lima en ese instante, como "AAAA-MM-DD". */
export function diaEnLima(instante: Date): string {
  const partes = Object.fromEntries(
    formatoDeDia.formatToParts(instante).map((p) => [p.type, p.value])
  )
  return `${partes.year}-${partes.month}-${partes.day}`
}

/** Hoy en Lima como "AAAA-MM-DD", el valor de un `<input type="date">`. */
export function hoyEnLima(): string {
  return diaEnLima(new Date())
}

/** El mes en curso en Lima: año y mes (1 a 12). */
export function mesEnLima(): { year: number; month: number } {
  const hoy = hoyEnLima()
  return { year: Number(hoy.slice(0, 4)), month: Number(hoy.slice(5, 7)) }
}

/**
 * Un día del calendario ("AAAA-MM-DD") como la medianoche UTC de ese día, que
 * es como se guardan las fechas de pago. Null si no es una fecha válida.
 */
export function fechaDeCalendario(valor: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null
  const fecha = new Date(`${valor}T00:00:00Z`)
  if (Number.isNaN(fecha.getTime())) return null
  // Un día que no existe, como el 30 de febrero, pasaría al mes siguiente.
  return fecha.toISOString().slice(0, 10) === valor ? fecha : null
}

/**
 * Lo contrario de `fechaDeCalendario`: un día guardado, como el valor de un
 * `<input type="date">`. Vacío si no hay fecha.
 */
export function diaDeCalendario(fecha?: Date | null): string {
  return fecha ? fecha.toISOString().slice(0, 10) : ""
}

/** Los días de un año, para filtrar fechas del calendario ya guardadas. */
export function enElAnio(anio: number) {
  return {
    gte: new Date(Date.UTC(anio, 0, 1)),
    lt: new Date(Date.UTC(anio + 1, 0, 1)),
  }
}

/** El mismo día del mes siguiente o, si ese mes es más corto, su último día. */
export function unMesDespues(fecha: Date): Date {
  const anio = fecha.getUTCFullYear()
  const mes = fecha.getUTCMonth()
  const ultimo = new Date(Date.UTC(anio, mes + 2, 0)).getUTCDate()
  return new Date(Date.UTC(anio, mes + 1, Math.min(fecha.getUTCDate(), ultimo)))
}

/** Días que faltan para un día del calendario, desde hoy en Lima. */
export function diasHasta(fecha: Date): number {
  return Math.round((fecha.getTime() - Date.parse(hoyEnLima())) / 86_400_000)
}

/** "Faltan 5 días", "Vence hoy", "Venció hace 3 días". */
export function textoDePlazo(fecha: Date): string {
  const dias = diasHasta(fecha)
  if (dias === 0) return "Vence hoy"
  if (dias === 1) return "Vence mañana"
  if (dias === -1) return "Venció ayer"
  return dias > 0 ? `Faltan ${dias} días` : `Venció hace ${-dias} días`
}
