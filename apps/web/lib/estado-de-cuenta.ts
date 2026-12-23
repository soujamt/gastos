import { cache } from "react"

import { leerComoPagar } from "@/lib/como-pagar"
import { consumoReciente } from "@/lib/consumo"
import { leerCuentas, saldoDeHoy, vieneDeAntes } from "@/lib/deudas"
import { CAMPOS_DE_FOTO, lugarDeSuMedicion } from "@/lib/fotos"
import { ChargeStatus } from "@/lib/generated/prisma/enums"
import { prisma } from "@/lib/prisma"
import { statusFor } from "@/lib/statements"

/**
 * Todo lo que muestra el estado de cuenta de una familia en un mes. Lo usan la
 * vista con sesión (/estado/…) y el enlace público (/e/…), así que solo trae
 * lo que el documento enseña. Null si el mes o la familia no existen.
 */
export const cargarEstadoDeCuenta = cache(
  async (periodId: number, familyId: number) => {
    const [period, family, charges, payments] = await Promise.all([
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
    const [cuentas, medicion, meses, comoPagar] = await Promise.all([
      leerCuentas([familyId]),
      medicionDe(periodId, family),
      medido ? consumoReciente(familyId, medido.serviceId, period) : null,
      leerComoPagar(),
    ])
    // El saldo es lo que falta pagar hoy: lo que se pagó en los meses siguientes
    // también lo cubre, y quien abre un mes anterior no debe leer que aún debe.
    const cuenta = cuentas.get(familyId) ?? []
    const hoy = saldoDeHoy(cuenta, periodId)
    const balance = hoy?.saldo ?? 0
    const pagadoDespues = hoy?.pagadoDespues ?? 0
    const paymentsTotal = payments.reduce((sum, p) => sum + Number(p.amount), 0)

    return {
      period,
      family,
      charges,
      medicion,
      consumo:
        medido && meses ? { meses, unidad: medido.service.unit ?? "" } : null,
      comoPagar,
      payments,
      carriedDebt:
        cuenta.find((m) => m.periodId === periodId)?.deudaAnterior ?? 0,
      chargesTotal: charges.reduce((sum, c) => sum + Number(c.amount), 0),
      paymentsTotal,
      pagadoDespues,
      balance,
      status: hoy
        ? statusFor(balance, paymentsTotal + pagadoDespues)
        : ChargeStatus.PENDING,
      // De qué meses es el saldo, solo si trae algo de meses anteriores: si
      // todo es de este mes, el documento ya lo dice.
      deuda: hoy && vieneDeAntes(hoy.deuda, period.id) ? hoy.deuda : null,
      esElUltimoMes: !hoy?.ultimoMes,
      // El mes que también cobra este saldo, para que no se pague dos veces. Si
      // su deuda se escribió a mano, puede que no lo traiga y no se dice.
      sigueEn: hoy && !hoy.corte ? hoy.ultimoMes : null,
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
      where: { periodId, serviceId, familyId: { not: familia.id } },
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
