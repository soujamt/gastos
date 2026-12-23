import { diaDeCalendario } from "@/lib/fechas"
import type { PaymentMethod } from "@/lib/generated/prisma/enums"

/** Una familia con lo que debe en un mes, para verlo al anotar su pago. */
export type FamiliaQuePaga = {
  id: number
  name: string
  /** Sin redondear; negativo si tiene a favor. */
  debe: number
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
    activas.map(({ id, name }) => [id, { id, name, debe: 0 }])
  )
  for (const c of cuentas) {
    familias.set(c.familyId, {
      id: c.familyId,
      name: c.family.name,
      debe:
        Number(c.carriedDebt) +
        Number(c.chargesTotal) -
        Number(c.paymentsTotal),
    })
  }
  return [...familias.values()]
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
