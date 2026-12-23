import type { ChargeStatus } from "@/lib/generated/prisma/enums"
import { prisma } from "@/lib/prisma"
import { roundToStep } from "@/lib/prorrateo"
import { statusFor } from "@/lib/statements"

/** Menos de medio céntimo cuenta como cero. */
const EPSILON = 0.005

export type DeudaDeUnMes = {
  periodId: number
  /** La etiqueta del mes, p. ej. "Octubre 2026". */
  mes: string
  monto: number
}

export type DetalleDeDeuda = {
  /** Lo que falta pagar de cada mes, del más antiguo al más reciente. */
  meses: DeudaDeUnMes[]
  /** Deuda sin mes conocido: de antes del primer período o anotada a mano. */
  sinMes: number
}

/** Un mes de la cuenta de una familia: con qué empezó, qué cobró y cómo cerró. */
export type MesDeCuenta = {
  periodId: number
  mes: string
  deudaAnterior: number
  cargos: number
  /** Negativo si cerró a favor. */
  saldo: number
}

/** El saldo de un mes visto desde hoy, no como cerró. */
export type SaldoDeHoy = {
  /** Lo que falta pagar; negativo si el mes cerró a favor. */
  saldo: number
  /** Lo que cubrieron los pagos de los meses siguientes. */
  pagadoDespues: number
  /** De qué meses es lo que falta. */
  deuda: DetalleDeDeuda
  /** Lo que la familia debe hoy en total; si hay `corte`, solo lo de este mes. */
  debeHoy: number
  /** El último mes de la familia, si ya no es este. */
  ultimoMes: string | null
  /** El mes posterior cuya deuda se escribió a mano: no viene de este saldo. */
  corte: { periodId: number; mes: string } | null
}

/**
 * De qué meses es lo que se debe. Cada pago cubre primero lo más antiguo, así
 * que lo que falta pagar son siempre los cargos más recientes: se recorre la
 * cuenta del último mes hacia atrás y cada mes responde hasta por lo que cobró.
 *
 * `cuenta` va del mes más reciente al más antiguo.
 */
export function repartirDeuda(
  cuenta: MesDeCuenta[],
  debe = cuenta[0]?.saldo ?? 0
): DetalleDeDeuda {
  const meses: DeudaDeUnMes[] = []
  let sinMes = 0
  let falta = Math.max(0, debe)

  for (const [i, { periodId, mes, cargos }] of cuenta.entries()) {
    if (falta <= EPSILON) break
    // Los cargos se redondean como el saldo: sin esto, unos céntimos de
    // redondeo pasarían por deuda de un mes anterior.
    const monto = Math.min(falta, roundToStep(cargos))
    if (monto > EPSILON) meses.unshift({ periodId, mes, monto })

    // Lo demás ya se debía al empezar el mes. El saldo del mes previo explica
    // hasta su propio monto; si hay más, alguien escribió la deuda a mano.
    const deAntes = falta - monto
    falta = Math.min(deAntes, Math.max(0, cuenta[i + 1]?.saldo ?? 0))
    sinMes += deAntes - falta
  }

  return { meses, sinMes: sinMes > EPSILON ? sinMes : 0 }
}

/**
 * Cuánto falta pagar hoy del saldo con que cerró un mes. Los pagos de los meses
 * siguientes cubren primero lo más antiguo: de lo que la familia debe hoy, a un
 * mes le toca solo lo que no explican los cargos posteriores.
 *
 * Si la deuda de un mes posterior se escribió a mano, no se sabe qué pasó con
 * este saldo y se deja como cerró: una deuda que no pasó no está pagada. Null
 * si la familia no tiene cuenta en ese mes.
 */
export function saldoDeHoy(
  cuenta: MesDeCuenta[],
  periodId: number
): SaldoDeHoy | null {
  const i = cuenta.findIndex((m) => m.periodId === periodId)
  const mes = cuenta[i]
  if (!mes) return null

  const despues = cuenta.slice(0, i)
  // De los que no empezaron con el saldo del mes previo, el más cercano a este.
  const corte = despues
    .filter(
      (m, j) =>
        Math.abs(m.deudaAnterior - (cuenta[j + 1]?.saldo ?? 0)) > EPSILON
    )
    .at(-1)

  let saldo = mes.saldo
  if (saldo > EPSILON && !corte) {
    const quedaDe = despues.reduce(
      (debe, m) => Math.max(0, debe - roundToStep(m.cargos)),
      Math.max(0, cuenta[0]?.saldo ?? 0)
    )
    saldo = Math.min(saldo, quedaDe)
  }

  return {
    saldo,
    pagadoDespues: mes.saldo - saldo,
    deuda: repartirDeuda(cuenta.slice(i), saldo),
    debeHoy: corte ? saldo : (cuenta[0]?.saldo ?? 0),
    ultimoMes: i > 0 ? (cuenta[0]?.mes ?? null) : null,
    corte: corte ? { periodId: corte.periodId, mes: corte.mes } : null,
  }
}

/**
 * La cuenta de cada familia, del mes más reciente al más antiguo. Sin
 * `familyIds`, la de todas.
 */
export async function leerCuentas(
  familyIds?: number[]
): Promise<Map<number, MesDeCuenta[]>> {
  const estados = await prisma.statement.findMany({
    where: { familyId: { in: familyIds } },
    orderBy: [{ period: { year: "desc" } }, { period: { month: "desc" } }],
    select: {
      familyId: true,
      periodId: true,
      carriedDebt: true,
      chargesTotal: true,
      balance: true,
      period: { select: { label: true } },
    },
  })

  const cuentas = new Map<number, MesDeCuenta[]>()
  for (const e of estados) {
    const cuenta = cuentas.get(e.familyId) ?? []
    cuenta.push({
      periodId: e.periodId,
      mes: e.period.label,
      deudaAnterior: Number(e.carriedDebt),
      cargos: Number(e.chargesTotal),
      saldo: Number(e.balance),
    })
    cuentas.set(e.familyId, cuenta)
  }
  return cuentas
}

/** Los montos de un estado de cuenta, como números o como Decimal de Prisma. */
type Estado = {
  periodId: number
  familyId: number
  paymentsTotal: unknown
  balance: unknown
  status: ChargeStatus
}

/**
 * Estados de cuenta con lo que falta pagar hoy en vez de cómo cerraron: un mes
 * que se pagó después ya no figura como deuda.
 */
export function vistosDesdeHoy<E extends Estado>(
  estados: E[],
  cuentas: Map<number, MesDeCuenta[]>
) {
  return estados.map((estado) => {
    const hoy = saldoDeHoy(cuentas.get(estado.familyId) ?? [], estado.periodId)
    const balance = hoy?.saldo ?? Number(estado.balance)
    const pagadoDespues = hoy?.pagadoDespues ?? 0
    return {
      ...(estado as Omit<E, "balance" | "status">),
      balance,
      pagadoDespues,
      debeHoy: hoy?.debeHoy ?? balance,
      ultimoMes: hoy?.ultimoMes ?? null,
      status: statusFor(balance, Number(estado.paymentsTotal) + pagadoDespues),
    }
  })
}

/**
 * Lo que falta cobrar hoy: en total y de los cargos de cada mes. La deuda que
 * un mes arrastra cuenta en el mes del que viene, así los meses suman el total.
 * Una deuda anotada a mano no es de ningún mes y solo está en el total.
 */
export async function porCobrar() {
  const porMes = new Map<number, number>()
  let total = 0
  for (const cuenta of (await leerCuentas()).values()) {
    total += Math.max(0, cuenta[0]?.saldo ?? 0)
    for (const { periodId } of cuenta) {
      const suyo = saldoDeHoy(cuenta, periodId)?.deuda.meses.find(
        (m) => m.periodId === periodId
      )
      if (suyo) porMes.set(periodId, (porMes.get(periodId) ?? 0) + suyo.monto)
    }
  }
  return { total, porMes }
}

/** De qué meses es la deuda de cada familia en un mes. Solo incluye a quien debe. */
export async function deudasPorMes(
  familyIds: number[],
  { id }: { id: number }
): Promise<Map<number, DetalleDeDeuda>> {
  const deudas = new Map<number, DetalleDeDeuda>()
  for (const [familyId, cuenta] of await leerCuentas(familyIds)) {
    const hoy = saldoDeHoy(cuenta, id)
    if (hoy && hoy.saldo > EPSILON) deudas.set(familyId, hoy.deuda)
  }
  return deudas
}

/**
 * Lo que una familia debe hoy, después de cambiar algo en un mes, y el mes
 * donde se detuvo ese cambio si su deuda se escribió a mano.
 */
export async function deudaTrasCambiar(periodId: number, familyId: number) {
  const cuenta = (await leerCuentas([familyId])).get(familyId) ?? []
  return {
    debe: cuenta[0]?.saldo ?? 0,
    corte: saldoDeHoy(cuenta, periodId)?.corte ?? null,
  }
}

/** Si la deuda trae algo de antes del mes indicado. */
export function vieneDeAntes(deuda: DetalleDeDeuda, periodId: number) {
  return deuda.sinMes > 0 || deuda.meses.some((m) => m.periodId !== periodId)
}

/**
 * Familias cuya deuda anterior ya no es el saldo con que quedó el mes previo,
 * porque se escribió a mano o el previo cambió sin que nadie la actualizara.
 */
export function deudasQueNoCuadran(
  familias: { id: number; name: string }[],
  cuentas: { familyId: number; carriedDebt: unknown }[],
  previas: { familyId: number; balance: unknown }[]
) {
  const anotada = new Map(
    cuentas.map((c) => [c.familyId, Number(c.carriedDebt)])
  )
  const saldo = new Map(previas.map((c) => [c.familyId, Number(c.balance)]))
  return familias
    .map(({ id, name }) => ({
      id,
      name,
      anotada: anotada.get(id) ?? 0,
      saldo: saldo.get(id) ?? 0,
    }))
    .filter((d) => Math.abs(d.anotada - d.saldo) > EPSILON)
}
