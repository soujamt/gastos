import { cache } from "react"

import { leerComoPagar } from "@/lib/como-pagar"
import { consumoReciente } from "@/lib/consumo"
import { deudasPorMes, vieneDeAntes } from "@/lib/deudas"
import { CAMPOS_DE_FOTO, lugarDeSuMedicion } from "@/lib/fotos"
import { ChargeStatus } from "@/lib/generated/prisma/enums"
import { prisma } from "@/lib/prisma"

/**
 * Todo lo que muestra el estado de cuenta de una familia en un mes. Lo usan la
 * vista con sesión (/estado/…) y el enlace público (/e/…), así que solo trae
 * lo que el documento enseña. Null si el mes o la familia no existen.
 */
export const cargarEstadoDeCuenta = cache(
  async (periodId: number, familyId: number) => {
    const [period, family, statement, charges, payments] = await Promise.all([
      prisma.period.findUnique({
        where: { id: periodId },
        select: {
          id: true,
          label: true,
          days: true,
          year: true,
          month: true,
          dueDate: true,
        },
      }),
      prisma.family.findUnique({
        where: { id: familyId },
        select: { id: true, name: true, hasSubmeter: true },
      }),
      prisma.statement.findUnique({
        where: { periodId_familyId: { periodId, familyId } },
        select: { carriedDebt: true, balance: true, status: true },
      }),
      prisma.charge.findMany({
        where: { periodId, familyId },
        select: {
          id: true,
          serviceId: true,
          kwh: true,
          percentage: true,
          amount: true,
          service: { select: { name: true, unit: true } },
        },
        orderBy: { serviceId: "asc" },
      }),
      prisma.payment.findMany({
        where: { periodId, familyId },
        select: {
          id: true,
          paidAt: true,
          method: true,
          note: true,
          amount: true,
        },
        orderBy: { paidAt: "asc" },
      }),
    ])

    if (!period || !family) return null

    const medido = charges.find((c) => c.kwh !== null)
    const [deudas, medicion, meses, comoPagar] = await Promise.all([
      deudasPorMes([familyId], period),
      medicionDe(periodId, family),
      medido ? consumoReciente(familyId, medido.serviceId, period) : null,
      leerComoPagar(),
    ])
    const deuda = deudas.get(familyId)

    return {
      period,
      family,
      charges,
      medicion,
      consumo:
        medido && meses ? { meses, unidad: medido.service.unit ?? "" } : null,
      comoPagar,
      payments,
      carriedDebt: Number(statement?.carriedDebt ?? 0),
      chargesTotal: charges.reduce((sum, c) => sum + Number(c.amount), 0),
      paymentsTotal: payments.reduce((sum, p) => sum + Number(p.amount), 0),
      balance: Number(statement?.balance ?? 0),
      status: statement?.status ?? ChargeStatus.PENDING,
      // De qué meses es el saldo, solo si trae algo de meses anteriores: si
      // todo es de este mes, el documento ya lo dice.
      deuda: deuda && vieneDeAntes(deuda, period.id) ? deuda : null,
    }
  }
)

export type EstadoDeCuenta = NonNullable<
  Awaited<ReturnType<typeof cargarEstadoDeCuenta>>
>

/**
 * De dónde sale el consumo de una familia: las lecturas de su medidor con la
 * foto que las respalda. La que no tiene medidor paga lo que queda del
 * principal, así que se muestra ese y cuánto es de las demás. Null si el mes
 * no tiene foto: sin ella no hay nada que comprobar.
 */
async function medicionDe(
  periodId: number,
  familia: { id: number; hasSubmeter: boolean }
) {
  const foto = await prisma.photo.findFirst({
    where: { periodId, slot: lugarDeSuMedicion(familia) },
    orderBy: { serviceId: "asc" },
    select: {
      ...CAMPOS_DE_FOTO,
      serviceId: true,
      service: { select: { unit: true } },
    },
  })
  if (!foto) return null
  const { serviceId } = foto
  const unidad = foto.service.unit ?? ""

  if (familia.hasSubmeter) {
    const lectura = await prisma.reading.findUnique({
      where: {
        periodId_familyId_serviceId: {
          periodId,
          familyId: familia.id,
          serviceId,
        },
      },
      select: { previous: true, current: true, kwh: true },
    })
    return lectura
      ? {
          foto,
          unidad,
          anterior: lectura.previous,
          actual: lectura.current,
          marcado: lectura.kwh,
          deLasDemas: null,
        }
      : null
  }

  const [recibo, demas] = await Promise.all([
    prisma.bill.findUnique({
      where: { periodId_serviceId: { periodId, serviceId } },
      select: { meterPrev: true, meterCurr: true, totalKwh: true },
    }),
    prisma.reading.aggregate({
      where: { periodId, serviceId },
      _sum: { kwh: true },
    }),
  ])
  return recibo?.totalKwh != null
    ? {
        foto,
        unidad,
        anterior: recibo.meterPrev,
        actual: recibo.meterCurr,
        marcado: recibo.totalKwh,
        deLasDemas: demas._sum.kwh ?? 0,
      }
    : null
}
