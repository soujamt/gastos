import { ChargeStatus, PeriodStatus } from "@/lib/generated/prisma/enums"
import { nextPeriodOf } from "@/lib/periods"
import { prisma } from "@/lib/prisma"
import { ROUNDING_STEP } from "@/lib/prorrateo"

function round2(n: number) {
  return Math.round(n * 100) / 100
}

/** Diferencia mínima que cuenta como cambio de dinero (medio céntimo). */
const EPSILON = 0.005

/** Redondea a la unidad de cobro (soles enteros por defecto). */
export function roundToStep(n: number, step: number = ROUNDING_STEP) {
  return Number((Math.round(n / step) * step).toFixed(2))
}

export function statusFor(
  balance: number,
  paymentsTotal: number
): ChargeStatus {
  if (balance <= 0.005) return ChargeStatus.PAID
  if (paymentsTotal > 0) return ChargeStatus.PARTIAL
  return ChargeStatus.PENDING
}

/**
 * Recalcula y guarda el estado de cuenta (Statement) de una familia en un
 * período: total de cargos, total pagado, saldo y estado. Conserva la deuda
 * arrastrada (carriedDebt) existente. Si el saldo cambia, lo lleva al mes
 * siguiente cuando corresponde (ver syncNextCarriedDebt).
 */
export async function recomputeStatement(periodId: number, familyId: number) {
  const [chargeAgg, paymentAgg, existing] = await Promise.all([
    prisma.charge.aggregate({
      where: { periodId, familyId },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { periodId, familyId },
      _sum: { amount: true },
    }),
    prisma.statement.findUnique({
      where: { periodId_familyId: { periodId, familyId } },
    }),
  ])

  const chargesTotal = round2(Number(chargeAgg._sum.amount ?? 0))
  const paymentsTotal = round2(Number(paymentAgg._sum.amount ?? 0))
  const carriedDebt = round2(Number(existing?.carriedDebt ?? 0))
  // El saldo se redondea a soles enteros (unidad de cobro). Así lo que la
  // familia debe queda en cifras redondas y se arrastra redondeado al siguiente
  // mes. Cargos, deuda y pagado se conservan exactos como referencia.
  const balance = roundToStep(carriedDebt + chargesTotal - paymentsTotal)
  const status = statusFor(balance, paymentsTotal)
  const previousBalance = Number(existing?.balance ?? 0)

  await prisma.statement.upsert({
    where: { periodId_familyId: { periodId, familyId } },
    update: { chargesTotal, paymentsTotal, balance, status },
    create: {
      periodId,
      familyId,
      carriedDebt,
      chargesTotal,
      paymentsTotal,
      balance,
      status,
    },
  })

  if (Math.abs(balance - previousBalance) > EPSILON) {
    await syncNextCarriedDebt(periodId, familyId, previousBalance, balance)
  }
}

/**
 * La deuda anterior de un mes es el saldo del mes previo. Cuando ese saldo
 * cambia (un pago que llegó después de abrir el mes siguiente), el siguiente se
 * pone al día solo, pero únicamente si está abierto y su deuda seguía igual al
 * saldo viejo: un período cerrado o una deuda editada a mano no se tocan.
 */
async function syncNextCarriedDebt(
  periodId: number,
  familyId: number,
  oldBalance: number,
  newBalance: number
) {
  const period = await prisma.period.findUnique({
    where: { id: periodId },
    select: { year: true, month: true },
  })
  if (!period) return
  const next = await nextPeriodOf(period.year, period.month)
  if (!next || next.status !== PeriodStatus.OPEN) return

  const nextStatement = await prisma.statement.findUnique({
    where: { periodId_familyId: { periodId: next.id, familyId } },
  })
  if (
    !nextStatement ||
    Math.abs(Number(nextStatement.carriedDebt) - oldBalance) > EPSILON
  ) {
    return
  }

  await prisma.statement.update({
    where: { id: nextStatement.id },
    data: { carriedDebt: newBalance },
  })
  // Sigue la cadena: el saldo del mes siguiente también cambió.
  await recomputeStatement(next.id, familyId)
}

/**
 * Lleva el saldo de cada familia de un período como deuda anterior de otro y
 * recalcula sus estados de cuenta. Devuelve el saldo pendiente que se llevó.
 */
export async function carryBalances(fromPeriodId: number, toPeriodId: number) {
  const statements = await prisma.statement.findMany({
    where: { periodId: fromPeriodId },
  })
  for (const st of statements) {
    const carriedDebt = Number(st.balance)
    await prisma.statement.upsert({
      where: {
        periodId_familyId: { periodId: toPeriodId, familyId: st.familyId },
      },
      update: { carriedDebt },
      create: { periodId: toPeriodId, familyId: st.familyId, carriedDebt },
    })
    await recomputeStatement(toPeriodId, st.familyId)
  }
  return statements.reduce(
    (sum, st) => sum + Math.max(0, Number(st.balance)),
    0
  )
}

/** Recalcula los estados de cuenta de todas las familias del período. */
export async function recomputeAllStatements(periodId: number) {
  const [families, charged] = await Promise.all([
    prisma.family.findMany({ where: { active: true }, select: { id: true } }),
    prisma.charge.findMany({
      where: { periodId },
      select: { familyId: true },
      distinct: ["familyId"],
    }),
  ])
  const ids = new Set<number>([
    ...families.map((f) => f.id),
    ...charged.map((c) => c.familyId),
  ])
  for (const id of ids) {
    await recomputeStatement(periodId, id)
  }
}
