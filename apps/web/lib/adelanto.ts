import { prisma } from "@/lib/prisma"
import { roundToStep } from "@/lib/prorrateo"

/** Dos decimales: las sumas de céntimos en coma flotante dejan restos. */
const redondear = (monto: number) => Math.round(monto * 100) / 100

/** Lo que hace falta de un mes. Montos como números o como Decimal de Prisma. */
type Mes = {
  charges: { familyId: number; serviceId: number; amount: unknown }[]
  statements: { familyId: number; carriedDebt: unknown }[]
  payments: { familyId: number; amount: unknown; paidAt: Date }[]
}

export type Adelanto = {
  /** Lo que las familias ya habían cubierto del recibo ese día. */
  cubierto: number
  /** Lo que faltaba para pagarlo: salió del bolsillo de quien lo pagó. */
  adelantado: number
  /** De lo adelantado, lo que las familias todavía no devuelven. */
  porRecuperar: number
  /** Si parte de lo que pagaron se fue en deudas de meses anteriores. */
  conDeudaAnterior: boolean
}

/**
 * Cuánto de un recibo pone de su bolsillo quien lo paga: lo que las familias no
 * habían cubierto el día en que se pagó o, si falta pagarlo, hasta hoy. Cada
 * pago cubre primero lo más antiguo, como en los estados de cuenta, y de este
 * mes, primero el recibo.
 *
 * `meses` empieza en el del recibo y sigue con los posteriores, donde también
 * se paga lo que quedó debiendo.
 */
export function adelantoDe(
  recibo: { serviceId: number; totalAmount: unknown; paidAt: Date | null },
  meses: Mes[]
): Adelanto {
  const [mes] = meses
  const pagos = meses.flatMap((m) => m.payments)
  const partes = (mes?.charges ?? [])
    .filter((c) => c.serviceId === recibo.serviceId)
    .map((cargo) => {
      const cuenta = mes?.statements.find((s) => s.familyId === cargo.familyId)
      return {
        familyId: cargo.familyId,
        monto: roundToStep(Number(cargo.amount)),
        // Negativa si empezó el mes con saldo a favor: eso también cubre.
        deudaAnterior: Number(cuenta?.carriedDebt ?? 0),
      }
    })

  /** Hasta un día, ese día incluido; sin día, con todo lo pagado. */
  const pagadoPor = (familyId: number, hasta: Date | null) =>
    pagos.reduce(
      (suma, p) =>
        p.familyId === familyId && (!hasta || p.paidAt <= hasta)
          ? suma + Number(p.amount)
          : suma,
      0
    )
  const sinCubrir = (hasta: Date | null) =>
    partes.reduce(
      (suma, { familyId, monto, deudaAnterior }) =>
        suma +
        Math.min(
          monto,
          Math.max(0, deudaAnterior + monto - pagadoPor(familyId, hasta))
        ),
      0
    )

  const faltaba = sinCubrir(recibo.paidAt)
  const falta = sinCubrir(null)
  const repartido = partes.reduce((suma, p) => suma + p.monto, 0)
  const cubierto = redondear(repartido - faltaba)
  // Las partes van en soles enteros y no suman justo el recibo: cuando ya no
  // falta ninguna, esos céntimos no son un adelanto.
  const adelantado =
    faltaba > 0
      ? redondear(Math.max(0, Number(recibo.totalAmount) - cubierto))
      : 0
  return {
    cubierto,
    adelantado,
    porRecuperar:
      falta > 0 ? redondear(Math.max(0, adelantado - (faltaba - falta))) : 0,
    conDeudaAnterior: partes.some(
      (p) => p.deudaAnterior > 0 && pagadoPor(p.familyId, recibo.paidAt) > 0
    ),
  }
}

/** Un mes y los que le siguen, con lo que pide `adelantoDe`. */
export function mesesDesde({ year, month }: { year: number; month: number }) {
  return prisma.period.findMany({
    where: {
      OR: [{ year: { gt: year } }, { year, month: { gte: month } }],
    },
    orderBy: [{ year: "asc" }, { month: "asc" }],
    select: {
      charges: { select: { familyId: true, serviceId: true, amount: true } },
      statements: { select: { familyId: true, carriedDebt: true } },
      payments: { select: { familyId: true, amount: true, paidAt: true } },
    },
  })
}
