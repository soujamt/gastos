import { ChargeStatus } from "@/lib/generated/prisma/enums"
import { nextPeriodOf } from "@/lib/periods"
import { prisma } from "@/lib/prisma"
import { roundToStep } from "@/lib/prorrateo"

function round2(n: number) {
  return Math.round(n * 100) / 100
}

/** Diferencia mínima que cuenta como cambio de dinero (medio céntimo). */
const EPSILON = 0.005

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
 * pone al día solo, y así hasta el último. También los cerrados: cerrar fija
 * sus lecturas y cargos, y si la deuda se detuviera ahí el pago se perdería.
 * Solo se respeta la que se escribió a mano, que ya no era el saldo viejo.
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
  if (!next) return

  const where = { periodId_familyId: { periodId: next.id, familyId } }
  const nextStatement = await prisma.statement.findUnique({ where })
  // Sin cuenta en ese mes es como empezarlo sin deber nada.
  const carried = Number(nextStatement?.carriedDebt ?? 0)
  if (Math.abs(carried - oldBalance) > EPSILON) return

  await prisma.statement.upsert({
    where,
    update: { carriedDebt: newBalance },
    create: { periodId: next.id, familyId, carriedDebt: newBalance },
  })
  // Sigue la cadena: el saldo del mes siguiente también cambió.
  await recomputeStatement(next.id, familyId)
}

/**
 * Para borrar un mes: lo que cobraba deja de deberse, así que el siguiente pasa
 * a empezar con la deuda con que empezaba este.
 */
export async function soltarDelSiguiente(periodId: number) {
  const statements = await prisma.statement.findMany({ where: { periodId } })
  for (const st of statements) {
    await syncNextCarriedDebt(
      periodId,
      st.familyId,
      Number(st.balance),
      Number(st.carriedDebt)
    )
  }
}

/**
 * Lleva el saldo de cada familia de un período como deuda anterior de otro y
 * recalcula sus estados de cuenta. Devuelve el saldo pendiente que se llevó.
 */
export async function carryBalances(fromPeriodId: number, toPeriodId: number) {
  const [statements, yaTienen] = await Promise.all([
    prisma.statement.findMany({
      where: { periodId: fromPeriodId },
      include: { family: { select: { active: true } } },
    }),
    prisma.statement.findMany({
      where: { periodId: toPeriodId },
      select: { familyId: true },
    }),
  ])
  for (const st of statements) {
    const carriedDebt = Number(st.balance)
    // La que ya no está activa y no debe nada no empieza otra cuenta.
    if (
      !st.family.active &&
      Math.abs(carriedDebt) <= EPSILON &&
      !yaTienen.some((s) => s.familyId === st.familyId)
    ) {
      continue
    }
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
  const families = await prisma.family.findMany({
    where: {
      OR: [
        { active: true },
        { charges: { some: { periodId } } },
        // La que se quedó sin cargos también cambia: ya no los debe.
        { statements: { some: { periodId } } },
      ],
    },
    select: { id: true },
  })
  for (const { id } of families) {
    await recomputeStatement(periodId, id)
  }
}
