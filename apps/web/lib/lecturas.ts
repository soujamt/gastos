import { diaDeCalendario } from "@/lib/fechas"
import { previousPeriodOf } from "@/lib/periods"
import { prisma } from "@/lib/prisma"

/**
 * La lectura anterior de un mes es la lectura actual del último mes que tenga.
 * De aquí la toman el formulario, para mostrarla fija, y el servidor al
 * guardar, para que ningún kWh se cobre dos veces ni quede sin cobrar.
 */

type Mes = { year: number; month: number }

/** Una lectura actual y de qué mes es. */
export type LecturaPrevia = { label: string; current: number }

/** Por familia, la última lectura de su medidor antes de un mes. */
export async function lecturasPrevias(
  serviceId: number,
  { year, month }: Mes
): Promise<Map<number, LecturaPrevia>> {
  const lecturas = await prisma.reading.findMany({
    where: {
      serviceId,
      period: { OR: [{ year: { lt: year } }, { year, month: { lt: month } }] },
    },
    // La primera de cada familia en este orden es la más reciente.
    orderBy: [{ period: { year: "desc" } }, { period: { month: "desc" } }],
    distinct: ["familyId"],
    select: {
      familyId: true,
      current: true,
      period: { select: { label: true } },
    },
  })
  return new Map(
    lecturas.map((l) => [
      l.familyId,
      { label: l.period.label, current: l.current },
    ])
  )
}

/**
 * La última lectura del medidor principal, con su fecha si se anotó. Solo del
 * mes previo: si ese mes no la tiene, una de más atrás dejaría meses enteros
 * dentro del consumo de este.
 */
export async function medidorPrevio(
  serviceId: number,
  { year, month }: Mes
): Promise<(LecturaPrevia & { date: string | null }) | null> {
  const previo = await previousPeriodOf(year, month)
  const recibo = previo
    ? await prisma.bill.findUnique({
        where: { periodId_serviceId: { periodId: previo.id, serviceId } },
        select: { meterCurr: true, readingDate: true },
      })
    : null
  return previo && recibo?.meterCurr != null
    ? {
        label: previo.label,
        current: recibo.meterCurr,
        date: diaDeCalendario(recibo.readingDate) || null,
      }
    : null
}
