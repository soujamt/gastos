import { cache } from "react"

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
        select: { id: true, label: true, days: true },
      }),
      prisma.family.findUnique({
        where: { id: familyId },
        select: { id: true, name: true },
      }),
      prisma.statement.findUnique({
        where: { periodId_familyId: { periodId, familyId } },
        select: { carriedDebt: true, balance: true, status: true },
      }),
      prisma.charge.findMany({
        where: { periodId, familyId },
        select: {
          id: true,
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

    return {
      period,
      family,
      charges,
      payments,
      carriedDebt: Number(statement?.carriedDebt ?? 0),
      chargesTotal: charges.reduce((sum, c) => sum + Number(c.amount), 0),
      paymentsTotal: payments.reduce((sum, p) => sum + Number(p.amount), 0),
      balance: Number(statement?.balance ?? 0),
      status: statement?.status ?? ChargeStatus.PENDING,
    }
  }
)

export type EstadoDeCuenta = NonNullable<
  Awaited<ReturnType<typeof cargarEstadoDeCuenta>>
>
