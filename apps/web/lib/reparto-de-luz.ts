import { ChargeStatus, PeriodStatus } from "@/lib/generated/prisma/enums"
import type { Prisma } from "@/lib/generated/prisma/client"
import { lecturasPrevias } from "@/lib/lecturas"
import { nextPeriodOf } from "@/lib/periods"
import { prisma } from "@/lib/prisma"
import { computeShares, consumos, type ShareResult } from "@/lib/prorrateo"

/**
 * Guarda lo que le toca a cada familia de un recibo. El que quede de una que ya
 * no entra en el reparto se quita: sumados, los cargos son siempre el recibo.
 */
export async function guardarCargos(
  tx: Prisma.TransactionClient,
  periodId: number,
  serviceId: number,
  partes: ShareResult[]
) {
  await tx.charge.deleteMany({
    where: {
      periodId,
      serviceId,
      familyId: { notIn: partes.map((p) => p.id) },
    },
  })
  for (const { id: familyId, kwh, percentage, amount } of partes) {
    await tx.charge.upsert({
      where: {
        periodId_familyId_serviceId: { periodId, familyId, serviceId },
      },
      update: { kwh, percentage, amount },
      create: {
        periodId,
        familyId,
        serviceId,
        kwh,
        percentage,
        amount,
        status: ChargeStatus.PENDING,
      },
    })
  }
}

/** Lo que marcó un medidor en un mes, de dónde a dónde. */
type Tramo = { previous: number; current: number }

/** Un mes posterior y las lecturas en las que empieza. */
export type MesQueSigue = {
  id: number
  label: string
  cerrado: boolean
  lecturas: (Tramo & { familyId: number; familia: string })[]
  /** El medidor principal; null si allá no empieza donde quedó el de este. */
  principal: Tramo | null
}

/**
 * Los meses posteriores que empiezan donde terminó uno. Si aquí se corrige una
 * lectura, allá también tiene que cambiar: esos kWh se cobrarían dos veces, o
 * ninguna. No cuentan las que allá se escribieron a mano con otro valor.
 */
export async function mesesQueSiguen(
  serviceId: number,
  mes: { id: number; year: number; month: number }
): Promise<MesQueSigue[]> {
  const { id: periodId, year, month } = mes
  // Lo de siempre: se está trabajando en el último.
  if (!(await nextPeriodOf(year, month))) return []

  const despues = {
    OR: [{ year: { gt: year } }, { year, month: { gt: month } }],
  }
  const elMasCercano = [
    { period: { year: "asc" } },
    { period: { month: "asc" } },
  ] satisfies Prisma.ReadingOrderByWithRelationInput[]
  const delMes = { select: { id: true, label: true, status: true } }
  const [previas, previo, propias, propio, posteriores, reciboPosterior] =
    await Promise.all([
      lecturasPrevias(serviceId, mes),
      principalPrevio(serviceId, mes),
      prisma.reading.findMany({
        where: { periodId, serviceId },
        select: { familyId: true, current: true },
      }),
      prisma.bill.findUnique({
        where: { periodId_serviceId: { periodId, serviceId } },
        select: { meterCurr: true },
      }),
      prisma.reading.findMany({
        where: { serviceId, period: despues },
        orderBy: elMasCercano,
        distinct: ["familyId"],
        select: {
          familyId: true,
          previous: true,
          current: true,
          family: { select: { name: true } },
          period: delMes,
        },
      }),
      prisma.bill.findFirst({
        where: { serviceId, period: despues, meterPrev: { not: null } },
        orderBy: elMasCercano,
        select: { meterPrev: true, meterCurr: true, period: delMes },
      }),
    ])

  // Dónde quedó cada medidor: si este mes no se leyó, en su última lectura.
  const quedo = new Map([...previas].map(([id, l]) => [id, l.current]))
  for (const l of propias) quedo.set(l.familyId, l.current)
  const quedoElPrincipal = propio?.meterCurr ?? previo

  const meses = new Map<number, MesQueSigue>()
  const elMes = (p: { id: number; label: string; status: PeriodStatus }) => {
    const mes = meses.get(p.id) ?? {
      id: p.id,
      label: p.label,
      cerrado: p.status === PeriodStatus.CLOSED,
      lecturas: [],
      principal: null,
    }
    meses.set(p.id, mes)
    return mes
  }
  if (reciboPosterior) {
    const { meterPrev: previous, meterCurr: current, period } = reciboPosterior
    if (
      previous !== null &&
      current !== null &&
      previous === quedoElPrincipal
    ) {
      elMes(period).principal = { previous, current }
    }
  }
  for (const { period, family, ...lectura } of posteriores) {
    if (lectura.previous === quedo.get(lectura.familyId)) {
      elMes(period).lecturas.push({ ...lectura, familia: family.name })
    }
  }
  return [...meses.values()]
}

/** La última lectura del medidor principal antes de un mes. */
async function principalPrevio(
  serviceId: number,
  { year, month }: { year: number; month: number }
) {
  const recibo = await prisma.bill.findFirst({
    where: {
      serviceId,
      meterCurr: { not: null },
      period: { OR: [{ year: { lt: year } }, { year, month: { lt: month } }] },
    },
    orderBy: [{ period: { year: "desc" } }, { period: { month: "desc" } }],
    select: { meterCurr: true },
  })
  return recibo?.meterCurr ?? null
}

/**
 * Los mismos meses empezando en las lecturas nuevas, solo con lo que cambia, o
 * por qué no se puede.
 */
export function conLecturasNuevas(
  meses: MesQueSigue[],
  /** familyId -> lectura actual */
  lecturas: Map<number, number>,
  principal: number | null
):
  | { cambian: MesQueSigue[]; error?: never }
  | { cambian?: never; error: string } {
  const cambian: MesQueSigue[] = []
  for (const mes of meses) {
    const nuevas = mes.lecturas.flatMap((l) => {
      const previous = lecturas.get(l.familyId) ?? l.previous
      return previous === l.previous ? [] : [{ ...l, previous }]
    })
    const suPrincipal =
      mes.principal &&
      principal !== null &&
      principal !== mes.principal.previous
        ? { ...mes.principal, previous: principal }
        : null
    if (nuevas.length === 0 && !suPrincipal) continue

    if (mes.cerrado) {
      return {
        error: `${mes.label} empieza en la lectura que cambiaste y está cerrado. Reábrelo también, para que se recalcule.`,
      }
    }
    const alReves = [
      ...nuevas.map((l) => ({ ...l, medidor: `el medidor de ${l.familia}` })),
      ...(suPrincipal
        ? [{ ...suPrincipal, medidor: "el medidor principal" }]
        : []),
    ].find((l) => l.current < l.previous)
    if (alReves) {
      return {
        error: `En ${mes.label}, ${alReves.medidor} marca ${alReves.current}, menos que los ${alReves.previous} que escribiste aquí. Revisa cuál de las dos lecturas está mal.`,
      }
    }
    cambian.push({ ...mes, lecturas: nuevas, principal: suPrincipal })
  }
  return { cambian }
}

/** Corrige dónde empieza un mes y vuelve a repartir su recibo, entre las mismas. */
export async function recalcularMes(
  tx: Prisma.TransactionClient,
  serviceId: number,
  { id: periodId, lecturas, principal }: MesQueSigue
) {
  for (const { familyId, previous, current } of lecturas) {
    await tx.reading.update({
      where: {
        periodId_familyId_serviceId: { periodId, familyId, serviceId },
      },
      data: { previous, kwh: current - previous },
    })
  }
  if (principal) {
    await tx.bill.update({
      where: { periodId_serviceId: { periodId, serviceId } },
      data: {
        meterPrev: principal.previous,
        totalKwh: principal.current - principal.previous,
      },
    })
  }

  const recibo = await tx.bill.findUnique({
    where: { periodId_serviceId: { periodId, serviceId } },
  })
  if (!recibo) return
  const leidas = await tx.reading.findMany({
    where: { periodId, serviceId },
    select: { familyId: true, kwh: true },
  })
  const cobradas = await tx.charge.findMany({
    where: { periodId, serviceId },
    orderBy: [{ family: { order: "asc" } }, { family: { name: "asc" } }],
    select: { familyId: true, family: { select: { hasSubmeter: true } } },
  })
  const kwh = new Map(leidas.map((l) => [l.familyId, l.kwh]))
  // La que pagó el resto es la que no tiene lectura en ese mes, aunque después
  // le hayan puesto medidor.
  const resto =
    cobradas.find((c) => !kwh.has(c.familyId)) ??
    cobradas.find((c) => !c.family.hasSubmeter)
  const { shares } = computeShares(
    Number(recibo.totalAmount),
    consumos(
      cobradas
        .filter((c) => c !== resto)
        .map((c) => ({ id: c.familyId, kwh: kwh.get(c.familyId) ?? 0 })),
      resto?.familyId,
      recibo.totalKwh ?? 0
    )
  )
  await guardarCargos(tx, periodId, serviceId, shares)
}
