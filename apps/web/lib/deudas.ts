import { prisma } from "@/lib/prisma"
import { roundToStep } from "@/lib/prorrateo"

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

/** Un mes de la cuenta de una familia: lo que se le cobró y cómo cerró. */
export type MesDeCuenta = {
  periodId: number
  mes: string
  cargos: number
  saldo: number
}

/**
 * De qué meses es un saldo. Cada pago cubre primero lo más antiguo, así que lo
 * que falta pagar son siempre los cargos más recientes: se recorre la cuenta
 * del último mes hacia atrás y cada mes responde hasta por lo que cobró.
 *
 * `cuenta` va del mes más reciente al más antiguo, sin saltos.
 */
export function repartirDeuda(cuenta: MesDeCuenta[]): DetalleDeDeuda {
  const meses: DeudaDeUnMes[] = []
  let sinMes = 0
  let falta = Math.max(0, cuenta[0]?.saldo ?? 0)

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
 * De qué meses es la deuda de cada familia al cierre de un período. Solo
 * incluye a quien debe en ese período.
 */
export async function deudasPorMes(
  familyIds: number[],
  hasta: { year: number; month: number }
): Promise<Map<number, DetalleDeDeuda>> {
  const deudas = new Map<number, DetalleDeDeuda>()
  if (familyIds.length === 0) return deudas

  const periodos = await prisma.period.findMany({
    where: {
      OR: [
        { year: { lt: hasta.year } },
        { year: hasta.year, month: { lte: hasta.month } },
      ],
    },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    select: {
      id: true,
      label: true,
      statements: {
        where: { familyId: { in: familyIds } },
        select: { familyId: true, chargesTotal: true, balance: true },
      },
    },
  })

  for (const familyId of familyIds) {
    const cuenta = periodos.map((periodo): MesDeCuenta => {
      const estado = periodo.statements.find((s) => s.familyId === familyId)
      return {
        periodId: periodo.id,
        mes: periodo.label,
        cargos: Number(estado?.chargesTotal ?? 0),
        saldo: Number(estado?.balance ?? 0),
      }
    })
    if ((cuenta[0]?.saldo ?? 0) > EPSILON) {
      deudas.set(familyId, repartirDeuda(cuenta))
    }
  }
  return deudas
}

/** Si la deuda trae algo de antes del mes indicado. */
export function vieneDeAntes(deuda: DetalleDeDeuda, periodId: number) {
  return deuda.sinMes > 0 || deuda.meses.some((m) => m.periodId !== periodId)
}

/**
 * Familias cuya deuda anterior ya no es el saldo con que quedó el mes previo,
 * por un pago tardío o porque se escribió a mano.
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
