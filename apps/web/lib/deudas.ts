import { prisma } from "@/lib/prisma"

/** Menos de medio céntimo cuenta como cero. */
const EPSILON = 0.005

export type RachaDeDeuda = {
  /** Meses seguidos con saldo por pagar, contando el último período. */
  meses: number
  /** El primero de esos meses (su etiqueta, p. ej. "Junio 2026"). */
  desde: string
}

/**
 * Desde cuándo debe cada familia: los meses seguidos, hasta el último período,
 * en que su saldo quedó por pagar. Como el saldo se arrastra, una familia que
 * abona algo pero nunca salda sigue debiendo desde el primer mes. Un mes
 * saldado (o sin estado de cuenta) corta la racha. Solo incluye a quien debe
 * en el último período.
 */
export async function rachasDeDeuda(
  familyIds: number[]
): Promise<Map<number, RachaDeDeuda>> {
  const rachas = new Map<number, RachaDeDeuda>()
  if (familyIds.length === 0) return rachas

  const periodos = await prisma.period.findMany({
    orderBy: [{ year: "desc" }, { month: "desc" }],
    select: {
      label: true,
      statements: {
        where: { familyId: { in: familyIds } },
        select: { familyId: true, balance: true },
      },
    },
  })

  for (const familyId of familyIds) {
    let meses = 0
    let desde = ""
    for (const periodo of periodos) {
      const estado = periodo.statements.find((s) => s.familyId === familyId)
      if (!estado || Number(estado.balance) <= EPSILON) break
      meses += 1
      desde = periodo.label
    }
    if (meses > 0) rachas.set(familyId, { meses, desde })
  }
  return rachas
}
