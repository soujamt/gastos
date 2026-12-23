import { prisma } from "@/lib/prisma"

/** Cuántos meses se muestran, con el del estado de cuenta al final. */
const MESES = 6

type Mes = { year: number; month: number }
export type ConsumoDeUnMes = Mes & {
  /** Null si ese mes no se midió. */
  kwh: number | null
}

/**
 * Los meses hasta uno dado, seguidos y del más antiguo al más reciente, con lo
 * que se midió en cada uno. Empieza en el primero que tiene consumo; un mes sin
 * medir en el medio queda como hueco, para no juntar dos que no son seguidos.
 */
export function mesesSeguidos(
  medidos: (Mes & { kwh: number })[],
  hasta: Mes
): ConsumoDeUnMes[] {
  const numero = ({ year, month }: Mes) => year * 12 + month - 1
  const kwhDe = new Map(medidos.map((m) => [numero(m), m.kwh]))
  const meses = Array.from({ length: MESES }, (_, i) => {
    const n = numero(hasta) - (MESES - 1 - i)
    return {
      year: Math.floor(n / 12),
      month: (n % 12) + 1,
      kwh: kwhDe.get(n) ?? null,
    }
  })
  const primero = meses.findIndex((m) => m.kwh !== null)
  return primero === -1 ? [] : meses.slice(primero)
}

/**
 * El consumo de una familia en los últimos meses, para comparar el de este.
 * Null si todavía no hay al menos dos meses medidos.
 */
export async function consumoReciente(
  familyId: number,
  serviceId: number,
  hasta: Mes
): Promise<ConsumoDeUnMes[] | null> {
  const cargos = await prisma.charge.findMany({
    where: {
      familyId,
      serviceId,
      kwh: { not: null },
      period: {
        OR: [
          { year: { lt: hasta.year } },
          { year: hasta.year, month: { lte: hasta.month } },
        ],
      },
    },
    orderBy: [{ period: { year: "desc" } }, { period: { month: "desc" } }],
    take: MESES,
    select: { kwh: true, period: { select: { year: true, month: true } } },
  })
  const meses = mesesSeguidos(
    cargos.map(({ kwh, period }) => ({ ...period, kwh: kwh ?? 0 })),
    hasta
  )
  return meses.filter((m) => m.kwh !== null).length > 1 ? meses : null
}
