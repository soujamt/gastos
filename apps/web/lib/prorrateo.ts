// Motor de prorrateo de un servicio medido (ej. luz) entre familias.
// Reparte el monto total del recibo proporcionalmente al consumo (kWh) de
// cada familia, usando el método del mayor residuo (Hamilton) para que la
// suma de los montos redondeados sea exactamente igual al total repartido.

/**
 * Unidad de redondeo, en soles. Con 1, cada familia paga soles enteros y la
 * suma cuadra con el recibo redondeado (no se pierde ni se inventa dinero).
 * Usar 0.5 para medios soles o 0.01 para céntimos exactos.
 */
export const ROUNDING_STEP = 1

/**
 * Redondea un monto en céntimos a la unidad de cobro (soles enteros por
 * defecto). Primero lo deja en céntimos exactos: tras una resta, 62.50 puede
 * llegar como 62.4999999 y se iría al sol de abajo.
 */
export function roundToStep(n: number, step: number = ROUNDING_STEP) {
  const exacto = Number(n.toFixed(2))
  return Number((Math.round(exacto / step) * step).toFixed(2))
}

export type ShareInput = {
  id: number
  kwh: number
}

export type ShareResult = {
  id: number
  kwh: number
  percentage: number // 0-1
  amount: number // soles con 2 decimales
}

export type ProrrateoResult = {
  totalKwh: number
  shares: ShareResult[]
}

/**
 * Reparte `totalAmount` entre las familias según sus kWh, redondeando cada
 * monto a `step` soles. La suma de los montos siempre equivale al total
 * redondeado a esa misma unidad.
 * Si el total de kWh es 0, todos los montos son 0.
 */
export function computeShares(
  totalAmount: number,
  families: ShareInput[],
  step: number = ROUNDING_STEP
): ProrrateoResult {
  const totalKwh = families.reduce((sum, f) => sum + f.kwh, 0)

  if (totalKwh <= 0 || totalAmount <= 0) {
    return {
      totalKwh,
      shares: families.map((f) => ({
        id: f.id,
        kwh: f.kwh,
        percentage: 0,
        amount: 0,
      })),
    }
  }

  // Se trabaja en unidades enteras de `step` para repartir sin perder dinero.
  const totalUnits = Math.round(totalAmount / step)

  const rows = families.map((f) => {
    const percentage = f.kwh / totalKwh
    const exactUnits = percentage * totalUnits
    return {
      id: f.id,
      kwh: f.kwh,
      percentage,
      floorUnits: Math.floor(exactUnits),
      frac: exactUnits - Math.floor(exactUnits),
    }
  })

  const assigned = rows.reduce((sum, r) => sum + r.floorUnits, 0)
  const remainder = totalUnits - assigned

  // Reparte las unidades sobrantes a las familias con mayor parte fraccionaria.
  const order = [...rows].sort((a, b) => b.frac - a.frac)
  const bonus = new Map<number, number>()
  for (let i = 0; i < remainder && order.length > 0; i++) {
    const target = order[i % order.length]
    if (!target) break
    bonus.set(target.id, (bonus.get(target.id) ?? 0) + 1)
  }

  return {
    totalKwh,
    shares: rows.map((r) => ({
      id: r.id,
      kwh: r.kwh,
      percentage: r.percentage,
      // toFixed evita los artefactos de coma flotante al multiplicar por step.
      amount: Number(
        ((r.floorUnits + (bonus.get(r.id) ?? 0)) * step).toFixed(2)
      ),
    })),
  }
}

/**
 * Reparte un total en partes iguales entre varias familias. Reutiliza el mismo
 * motor dándole peso 1 a cada una, así el redondeo y la reconciliación de
 * sobrantes se comportan igual que en el prorrateo por consumo:
 * S/70 entre 3 → 24 + 23 + 23, nunca 23.33 tres veces.
 */
export function splitEqually(
  total: number,
  ids: number[],
  step: number = ROUNDING_STEP
): ShareResult[] {
  return computeShares(
    total,
    ids.map((id) => ({ id, kwh: 1 })),
    step
  ).shares
}

/**
 * Consumo de la familia "resto" (sin sub-medidor): lo que marca el medidor
 * principal menos lo medido por las demás. Nunca negativo.
 */
export function restoKwh(totalMeterKwh: number, submeteredKwh: number) {
  return Math.max(0, totalMeterKwh - submeteredKwh)
}

/**
 * El consumo de cada familia: el de su medidor y, en la familia resto, lo que
 * queda del principal.
 */
export function consumos(
  medidas: ShareInput[],
  restoId: number | undefined,
  totalMeterKwh: number
): ShareInput[] {
  if (restoId === undefined) return medidas
  const medido = medidas.reduce((sum, m) => sum + m.kwh, 0)
  return [...medidas, { id: restoId, kwh: restoKwh(totalMeterKwh, medido) }]
}

/** Una familia en un mes, con los servicios que ya tiene cargados en él. */
type FamiliaDelMes = {
  id: number
  active: boolean
  charges: { serviceId: number }[]
}

function tieneCargo(familia: FamiliaDelMes, serviceId: number) {
  return familia.charges.some((c) => c.serviceId === serviceId)
}

/**
 * Quiénes se reparten un servicio en un mes: las familias activas y las que ya
 * tienen ese cargo. Desactivar una la saca de los meses nuevos, no de uno que
 * ya se calculó con ella: al guardarlo otra vez, las demás pagarían también su
 * parte y se cobraría más que el recibo.
 */
export function quienesReparten<F extends FamiliaDelMes>(
  familias: F[],
  serviceId: number
): F[] {
  return familias.filter((f) => f.active || tieneCargo(f, serviceId))
}

/**
 * Lo mismo para un servicio medido: las que tienen medidor y la que paga el
 * resto. Si en el mes ya hubo una y después se activó otra, sigue la primera.
 *
 * `opcional`: se agregó cuando el mes ya estaba calculado sin ella. Entra si se
 * anota su lectura; si no, el mes se puede corregir igual.
 */
export function repartoPorMedidor<
  F extends FamiliaDelMes & { hasSubmeter: boolean },
>(familias: F[], serviceId: number) {
  const entran = quienesReparten(familias, serviceId)
  const calculado = entran.some((f) => tieneCargo(f, serviceId))
  const sinMedidor = entran.filter((f) => !f.hasSubmeter)
  return {
    conMedidor: entran
      .filter((f) => f.hasSubmeter)
      .map((f) => ({
        ...f,
        opcional: calculado && !tieneCargo(f, serviceId),
      })),
    resto: sinMedidor.find((f) => tieneCargo(f, serviceId)) ?? sinMedidor[0],
  }
}
