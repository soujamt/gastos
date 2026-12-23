import { diaDeCalendario, mesEnLima, unMesDespues } from "@/lib/fechas"
import { PeriodStatus, ServiceType } from "@/lib/generated/prisma/enums"
import { prisma } from "@/lib/prisma"

/** El período inmediatamente anterior por fecha (no por id). */
export function previousPeriodOf(year: number, month: number) {
  return prisma.period.findFirst({
    where: { OR: [{ year: { lt: year } }, { year, month: { lt: month } }] },
    orderBy: [{ year: "desc" }, { month: "desc" }],
  })
}

/** El período inmediatamente siguiente por fecha (no por id). */
export function nextPeriodOf(year: number, month: number) {
  return prisma.period.findFirst({
    where: { OR: [{ year: { gt: year } }, { year, month: { gt: month } }] },
    orderBy: [{ year: "asc" }, { month: "asc" }],
  })
}

function latestPeriod() {
  return prisma.period.findFirst({
    orderBy: [{ year: "desc" }, { month: "desc" }],
  })
}

/**
 * El mes que toca abrir: el siguiente al último período, con sus mismos días
 * facturados (son los del recibo, 30 o 31, no los del calendario) y la misma
 * fecha límite, un mes después.
 */
export async function suggestNextPeriod() {
  const latest = await latestPeriod()
  if (!latest) {
    const { year, month } = mesEnLima()
    return { year, month, days: 30, status: PeriodStatus.OPEN, dueDate: "" }
  }
  return {
    year: latest.month === 12 ? latest.year + 1 : latest.year,
    month: latest.month === 12 ? 1 : latest.month + 1,
    days: latest.days,
    status: PeriodStatus.OPEN,
    dueDate: diaDeCalendario(latest.dueDate && unMesDespues(latest.dueDate)),
  }
}

export type CarryOverPreview = {
  label: string
  /** Saldo pendiente que pasará como deuda anterior. */
  pending: number
  /** Servicios no medidos cuyos montos se copian (agua, internet…). */
  services: string[]
  /** Si hay lecturas de las que tomar la lectura anterior. */
  readings: boolean
}

/** Lo que traerá el próximo período desde el último, para avisarlo antes de crearlo. */
export async function carryOverPreview(): Promise<CarryOverPreview | null> {
  const latest = await latestPeriod()
  if (!latest) return null

  const [statements, services, readings] = await Promise.all([
    prisma.statement.findMany({
      where: { periodId: latest.id },
      select: { balance: true },
    }),
    prisma.service.findMany({
      where: {
        active: true,
        type: { not: ServiceType.METERED },
        charges: { some: { periodId: latest.id, family: { active: true } } },
      },
      select: { name: true },
      orderBy: { name: "asc" },
    }),
    prisma.reading.count({ where: { periodId: latest.id } }),
  ])

  return {
    label: latest.label,
    pending: statements.reduce(
      (sum, s) => sum + Math.max(0, Number(s.balance)),
      0
    ),
    services: services.map((s) => s.name),
    readings: readings > 0,
  }
}
