import { diaDeCalendario } from "@/lib/fechas"
import type { PaymentMethod } from "@/lib/generated/prisma/enums"
import { roundToStep } from "@/lib/prorrateo"

/** Una familia con lo que debe en un mes, para verlo al anotar su pago. */
export type FamiliaQuePaga = {
  id: number
  name: string
  /** Lo que falta de ese mes. Sin redondear; negativo si tiene a favor. */
  debe: number
  /** Si ya tiene un mes más reciente, y lo que debe hoy de los demás meses. */
  hayOtroMes: boolean
  otrosMeses: number
}

/** Un pago ya registrado, como valores de su formulario. */
export type PagoInicial = {
  familyId: number
  amount: string
  /** "AAAA-MM-DD" */
  paidAt: string
  method: PaymentMethod
  note: string
}

/** Montos como números o como Decimal de Prisma. */
type Cuenta = {
  familyId: number
  carriedDebt: unknown
  chargesTotal: unknown
  paymentsTotal: unknown
  /** Lo que cubrieron los pagos de los meses siguientes (ver lib/deudas.ts). */
  pagadoDespues: number
  debeHoy: number
  ultimoMes: string | null
  family: { name: string }
}

/**
 * Las familias que pueden pagar en un mes, con lo que debe cada una: las
 * activas y las que tienen cuenta en ese mes aunque ya no lo estén.
 */
export function familiasQuePagan(
  activas: { id: number; name: string }[],
  cuentas: Cuenta[]
): FamiliaQuePaga[] {
  const familias = new Map<number, FamiliaQuePaga>(
    activas.map(({ id, name }) => [
      id,
      { id, name, debe: 0, hayOtroMes: false, otrosMeses: 0 },
    ])
  )
  for (const c of cuentas) {
    const debe =
      Number(c.carriedDebt) +
      Number(c.chargesTotal) -
      Number(c.paymentsTotal) -
      c.pagadoDespues
    familias.set(c.familyId, {
      id: c.familyId,
      name: c.family.name,
      debe,
      hayOtroMes: c.ultimoMes !== null,
      otrosMeses: c.debeHoy - roundToStep(debe),
    })
  }
  return [...familias.values()]
}

/**
 * Lo que debe la familia sin el pago del formulario y con él. Uno nuevo va
 * contra lo que falta de ese mes. Corregir uno mueve lo que debe hoy en total:
 * si un pago de septiembre baja, lo que sube es la deuda de los últimos meses.
 */
export function saldosConElPago(
  familia: FamiliaQuePaga,
  monto: number,
  corrige?: PagoInicial
) {
  // El monto que se corrige vuelve a la cuenta de la familia que lo pagó.
  const debia =
    familia.debe +
    (corrige?.familyId === familia.id ? Number(corrige.amount) : 0)
  const otros = corrige ? familia.otrosMeses : 0
  // Se redondea al final, igual que el saldo que guarda la app.
  return {
    sin: roundToStep(debia) + otros,
    con: roundToStep(debia - monto) + otros,
  }
}

/** Los valores con los que se abre un pago para corregirlo. */
export function pagoInicial(pago: {
  familyId: number
  amount: unknown
  paidAt: Date
  method: PaymentMethod
  note: string | null
}): PagoInicial {
  return {
    familyId: pago.familyId,
    amount: String(Number(pago.amount)),
    paidAt: diaDeCalendario(pago.paidAt),
    method: pago.method,
    note: pago.note ?? "",
  }
}
