"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { requireAdmin } from "@/lib/auth-guards"
import { motivoDeCierre } from "@/lib/candado"
import { constanciasDePago } from "@/lib/constancias"
import { deudaTrasCambiar } from "@/lib/deudas"
import { familiasDelMes, otrosServiciosDelMes } from "@/lib/familias-del-mes"
import { diasHasta, fechaDeCalendario, hoyEnLima } from "@/lib/fechas"
import { flash } from "@/lib/flash"
import {
  ChargeStatus,
  PaymentMethod,
  PeriodStatus,
  ServiceType,
} from "@/lib/generated/prisma/enums"
import { monthLabels } from "@/lib/labels"
import { lecturasPrevias, medidorPrevio } from "@/lib/lecturas"
import { nextPeriodOf, previousPeriodOf } from "@/lib/periods"
import { prisma } from "@/lib/prisma"
import {
  computeShares,
  consumos,
  quienesReparten,
  repartoPorMedidor,
  splitEqually,
} from "@/lib/prorrateo"
import { registrarPago } from "@/lib/registrar-pago"
import { primerIntentoDe } from "@/lib/reintento"
import {
  conLecturasNuevas,
  guardarCargos,
  mesesQueSiguen,
  recalcularMes,
} from "@/lib/reparto-de-luz"
import {
  carryBalances,
  recomputeAllStatements,
  recomputeStatement,
  soltarDelSiguiente,
} from "@/lib/statements"

export type FormState = { error?: string } | undefined
export type ElectricityState = { error?: string; ok?: boolean } | undefined
export type PaymentState =
  | {
      error?: string
      ok?: boolean
      /** El pago que ya estaba: enviarlo otra vez confirma que es otro. */
      repetido?: string
    }
  | undefined
export type OtherChargesState = { error?: string; ok?: boolean } | undefined

const schema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  days: z.coerce.number().int().min(1).max(31),
  status: z.enum(PeriodStatus),
  dueDate: z.date().nullable(),
})

function parse(formData: FormData) {
  return schema.safeParse({
    year: formData.get("year"),
    month: formData.get("month"),
    days: formData.get("days") || 30,
    status: formData.get("status"),
    dueDate: fechaDeCalendario(String(formData.get("dueDate") ?? "")),
  })
}

function labelFor(year: number, month: number) {
  return `${monthLabels[month - 1]} ${year}`
}

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})
const listFormat = new Intl.ListFormat("es", {
  style: "long",
  type: "conjunction",
})

/**
 * Abre un mes con lo que se repite del anterior: copia los cargos de servicios
 * no medidos (agua, internet), lleva el saldo de cada familia como deuda
 * anterior y deja al período listo para cargar el recibo y las lecturas, cuya
 * lectura anterior se precarga en el formulario.
 */
export async function createPeriod(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireAdmin()
  const parsed = parse(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" }
  }
  const { year, month, days, status, dueDate } = parsed.data
  const label = labelFor(year, month)

  const exists = await prisma.period.findUnique({
    where: { year_month: { year, month } },
  })
  // Si el primer intento sí llegó y solo se perdió la respuesta, ese es el mes:
  // se termina de preparar en vez de decir que ya existe.
  const desde = primerIntentoDe(formData)
  const yaCreado = exists && desde && exists.createdAt >= desde ? exists : null
  if (exists && !yaCreado) return { error: "Ya existe ese período" }

  const previous = await previousPeriodOf(year, month)
  const recurring = previous
    ? await prisma.charge.findMany({
        where: {
          periodId: previous.id,
          family: { active: true },
          service: { active: true, type: { not: ServiceType.METERED } },
        },
        select: {
          familyId: true,
          serviceId: true,
          amount: true,
          service: { select: { name: true } },
        },
      })
    : []
  const copiedServices = [
    ...new Set(recurring.map((c) => c.service.name)),
  ].sort((a, b) => a.localeCompare(b))

  // El período y sus cargos copiados se crean juntos: o todo o nada.
  const period = yaCreado
    ? await prisma.period.update({
        where: { id: yaCreado.id },
        data: { days, status, dueDate },
      })
    : await prisma.$transaction(async (tx) => {
        const period = await tx.period.create({
          data: { year, month, days, status, dueDate, label },
        })
        if (recurring.length > 0) {
          await tx.charge.createMany({
            data: recurring.map((c) => ({
              periodId: period.id,
              familyId: c.familyId,
              serviceId: c.serviceId,
              amount: c.amount,
              status: ChargeStatus.PENDING,
            })),
          })
        }
        return period
      })

  let description: string | undefined
  if (previous) {
    const [pending, previousReadings] = await Promise.all([
      carryBalances(previous.id, period.id),
      prisma.reading.count({ where: { periodId: previous.id } }),
    ])
    await recomputeAllStatements(period.id)

    const carried = [
      ...(previousReadings > 0 ? ["las lecturas"] : []),
      ...(pending > 0 ? [`${soles.format(pending)} de saldo pendiente`] : []),
      ...(copiedServices.length > 0 ? [listFormat.format(copiedServices)] : []),
    ]
    if (carried.length > 0) {
      description = `Se trajeron de ${previous.label}: ${listFormat.format(carried)}.`
    }
  }

  await flash("success", `${label} creado`, description)
  revalidatePath("/periodos")
  revalidatePath("/")
  redirect(`/periodos/${period.id}`)
}

export async function updatePeriod(
  id: number,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireAdmin()
  const parsed = parse(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" }
  }
  const { year, month, days, status, dueDate } = parsed.data

  const cerrado = await motivoDeCierre(id)
  if (cerrado) return { error: cerrado }

  const clash = await prisma.period.findFirst({
    where: { year, month, NOT: { id } },
  })
  if (clash) return { error: "Ya existe ese período" }

  await prisma.period.update({
    where: { id },
    data: { year, month, days, status, dueDate, label: labelFor(year, month) },
  })
  await flash("success", "Cambios guardados", labelFor(year, month))
  revalidatePath("/periodos")
  redirect("/periodos")
}

export async function deletePeriod(formData: FormData) {
  await requireAdmin()
  const id = Number(formData.get("id"))
  if (!Number.isInteger(id)) return

  const period = await prisma.period.findUnique({
    where: { id },
    select: { label: true, _count: { select: { payments: true } } },
  })
  if (!period) return

  // La base borra con el mes todo lo suyo, pagos incluidos: por eso un mes
  // cerrado o con plata recibida no se elimina.
  const motivo =
    (await motivoDeCierre(id)) ??
    (period._count.payments > 0
      ? "Tiene pagos registrados. Para borrar el mes, elimina primero sus pagos."
      : null)
  if (motivo) {
    await flash("error", `No se puede eliminar ${period.label}`, motivo)
  } else {
    await soltarDelSiguiente(id)
    await prisma.period.delete({ where: { id } })
    await flash("success", "Período eliminado", period.label)
  }
  revalidatePath("/periodos")
}

/**
 * Cierra o reabre un mes. Recibe cómo tiene que quedar y no "lo contrario de
 * como está": con dos toques seguidos, el segundo lo devolvería a como estaba.
 */
export async function setPeriodStatus(periodId: number, status: PeriodStatus) {
  await requireAdmin()
  const { data } = z
    .object({ id: z.number().int(), status: z.enum(PeriodStatus) })
    .safeParse({ id: periodId, status })
  if (!data) return

  const { count } = await prisma.period.updateMany({
    where: { id: data.id, status: { not: data.status } },
    data: { status: data.status },
  })
  const period = await prisma.period.findUnique({ where: { id: data.id } })
  // Si ya estaba así, el aviso salió la primera vez.
  if (period && count > 0) {
    const cerrado = data.status === PeriodStatus.CLOSED
    await flash(
      "success",
      `${period.label} ${cerrado ? "cerrado" : "reabierto"}`,
      cerrado
        ? "Sus lecturas y cargos ya no cambian. Los pagos se pueden seguir registrando."
        : "Ya puedes corregirlo. Ciérralo otra vez al terminar."
    )
  }
  revalidatePath(`/periodos/${data.id}`)
  revalidatePath("/periodos")
}

/**
 * Un campo de kWh o de lectura: entero de 0 para arriba, null si está vacío y
 * NaN si no es ninguno de los dos.
 */
function kwhDe(formData: FormData, campo: string): number | null {
  const valor = String(formData.get(campo) ?? "").trim()
  if (valor === "") return null
  const n = Number(valor)
  return Number.isInteger(n) && n >= 0 ? n : NaN
}

/**
 * Calcula el prorrateo de un servicio medido (luz) y guarda recibo, lecturas y
 * cargos por familia para el período. La lectura anterior es siempre la última
 * del mes previo, aunque en la pantalla haya otra, salvo que venga marcada como
 * corregida a mano.
 */
export async function saveElectricity(
  periodId: number,
  _prev: ElectricityState,
  formData: FormData
): Promise<ElectricityState> {
  await requireAdmin()

  const serviceId = Number(formData.get("serviceId"))
  const totalAmount = Number(formData.get("totalAmount"))
  const issueDate = fechaDeCalendario(String(formData.get("issueDate") ?? ""))
  const readingDate = fechaDeCalendario(
    String(formData.get("readingDate") ?? "")
  )

  if (!Number.isInteger(serviceId)) return { error: "Servicio inválido" }

  const [period, cerrado] = await Promise.all([
    prisma.period.findUnique({ where: { id: periodId } }),
    motivoDeCierre(periodId),
  ])
  if (!period || cerrado) return { error: cerrado ?? "Período inválido" }

  if (!(totalAmount > 0)) {
    return { error: "El monto del recibo debe ser mayor a 0" }
  }

  const [previas, principalPrevio] = await Promise.all([
    lecturasPrevias(serviceId, period),
    medidorPrevio(serviceId, period),
  ])
  /** La lectura anterior que vale: la escrita solo si no hay otra o se corrigió. */
  const anterior = (
    campo: string,
    medidor: number | "principal",
    previa?: number
  ) =>
    previa === undefined || formData.has(`corregida_${medidor}`)
      ? kwhDe(formData, campo)
      : previa

  const billedKwh = kwhDe(formData, "billedKwh")
  const typedMeterKwh = kwhDe(formData, "totalMeterKwh")
  const typedMeterPrev = anterior(
    "meterPrev",
    "principal",
    principalPrevio?.current
  )
  const meterCurr = kwhDe(formData, "meterCurr")
  if (
    [billedKwh, typedMeterKwh, typedMeterPrev, meterCurr].some(Number.isNaN)
  ) {
    return { error: "Los kWh y las lecturas van en números enteros, sin signo" }
  }

  // Con las dos lecturas del medidor principal manda la resta, no el consumo
  // que llegue escrito. Con la actual y el consumo se deduce la anterior. Y la
  // anterior sola viene precargada: sin la actual no dice nada.
  let meterPrev: number | null = null
  let totalMeterKwh = typedMeterKwh
  if (meterCurr !== null) {
    if (typedMeterPrev !== null) {
      meterPrev = typedMeterPrev
      totalMeterKwh = meterCurr - typedMeterPrev
    } else if (typedMeterKwh !== null) {
      meterPrev = meterCurr - typedMeterKwh
    } else {
      return {
        error: "Falta la lectura anterior del medidor principal, o su consumo",
      }
    }
    if (meterPrev < 0 || meterPrev > meterCurr) {
      return {
        error:
          "La lectura actual del medidor principal no puede ser menor a la anterior",
      }
    }
  }

  const { conMedidor, resto } = repartoPorMedidor(
    await familiasDelMes(periodId),
    serviceId
  )

  const readings: {
    familyId: number
    previous: number
    current: number
    kwh: number
  }[] = []
  for (const fam of conMedidor) {
    const previa = previas.get(fam.id)?.current
    const previous = anterior(`prev_${fam.id}`, fam.id, previa)
    const current = kwhDe(formData, `curr_${fam.id}`)
    if (current === null) {
      // Sin nada escrito, sigue fuera de este mes.
      if (fam.opcional && (previous === null || previous === previa)) continue
      return { error: `Falta la lectura actual de ${fam.name}` }
    }
    // Un medidor nuevo no empieza en cero: se le cobraría todo lo que marcó
    // desde que se instaló.
    if (previous === null) {
      return { error: `Falta la lectura anterior de ${fam.name}` }
    }
    if (Number.isNaN(previous) || Number.isNaN(current)) {
      return {
        error: `Las lecturas de ${fam.name} van en números enteros, sin signo`,
      }
    }
    if (current < previous) {
      return {
        error: `En ${fam.name} la lectura actual no puede ser menor a la anterior`,
      }
    }
    readings.push({
      familyId: fam.id,
      previous,
      current,
      kwh: current - previous,
    })
  }

  if (resto && totalMeterKwh === null) {
    return {
      error:
        "Ingresa las lecturas del medidor principal, o su consumo, para calcular la familia resto",
    }
  }

  // Corregir una lectura cambia también el mes que empezó en ella.
  const siguen = await mesesQueSiguen(serviceId, period)
  const { cambian, error } = conLecturasNuevas(
    siguen,
    new Map(readings.map((r) => [r.familyId, r.current])),
    meterCurr
  )
  if (!cambian) return { error }

  const { totalKwh, shares } = computeShares(
    totalAmount,
    consumos(
      readings.map((r) => ({ id: r.familyId, kwh: r.kwh })),
      resto?.id,
      totalMeterKwh ?? 0
    )
  )
  const billKwh = totalMeterKwh ?? totalKwh

  const bill = {
    totalAmount,
    totalKwh: billKwh,
    meterPrev,
    meterCurr,
    readingDate,
    billedKwh,
    issueDate,
  }

  await prisma.$transaction(async (tx) => {
    await tx.bill.upsert({
      where: { periodId_serviceId: { periodId, serviceId } },
      update: bill,
      create: { periodId, serviceId, ...bill },
    })

    for (const r of readings) {
      await tx.reading.upsert({
        where: {
          periodId_familyId_serviceId: {
            periodId,
            familyId: r.familyId,
            serviceId,
          },
        },
        update: { previous: r.previous, current: r.current, kwh: r.kwh },
        create: {
          periodId,
          familyId: r.familyId,
          serviceId,
          previous: r.previous,
          current: r.current,
          kwh: r.kwh,
        },
      })
    }

    await guardarCargos(tx, periodId, serviceId, shares)
    for (const mes of cambian) await recalcularMes(tx, serviceId, mes)
  })

  await recomputeAllStatements(periodId)
  // Todos y no solo los que cambian: si un intento anterior se cortó aquí, sus
  // saldos quedaron sin recalcular.
  for (const mes of siguen) {
    await recomputeAllStatements(mes.id)
    revalidatePath(`/periodos/${mes.id}`)
  }
  await flash(
    "success",
    "Cargos de luz guardados",
    cambian.length > 0
      ? `También se recalculó la luz de ${listFormat.format(cambian.map((mes) => mes.label))}.`
      : "Los saldos de cada familia se actualizaron."
  )

  revalidatePath(`/periodos/${periodId}`)
  return { ok: true }
}

/** Un monto del formulario: 0 si está vacío, null si no llegó. */
function montoDe(formData: FormData, campo: string): number | null {
  const valor = formData.get(campo)
  if (valor === null) return null
  const monto = Number(valor)
  return Number.isFinite(monto) ? monto : NaN
}

/**
 * Guarda los cargos de servicios no medidos (agua, otros) y la deuda anterior
 * de cada familia para el período. Un monto vacío o 0 elimina el cargo; uno que
 * no llega, porque la pantalla no lo mostraba, no se toca.
 */
export async function saveOtherCharges(
  periodId: number,
  _prev: OtherChargesState,
  formData: FormData
): Promise<OtherChargesState> {
  await requireAdmin()
  const cerrado = await motivoDeCierre(periodId)
  if (cerrado) return { error: cerrado }

  const [families, services] = await Promise.all([
    familiasDelMes(periodId),
    otrosServiciosDelMes(periodId),
  ])

  // "Partes iguales" recibe un único total y lo divide; los demás tipos reciben
  // un monto por familia.
  const equalServices = services.filter((s) => s.type === ServiceType.EQUAL)
  const perFamilyServices = services.filter((s) => s.type !== ServiceType.EQUAL)

  // Se valida todo antes de escribir, para no dejar el período a medias.
  const debts: { familyId: number; carriedDebt: number }[] = []
  const charges: { familyId: number; serviceId: number; amount: number }[] = []

  for (const fam of families) {
    const carriedDebt = montoDe(formData, `debt_${fam.id}`)
    if (Number.isNaN(carriedDebt)) {
      return {
        error: `La deuda anterior de ${fam.name} no es un número válido`,
      }
    }
    // Los pagos de meses anteriores la ponen al día solos. Si aquí nadie la
    // tocó, no se vuelve a escribir la que mostraba esta pantalla: puede ser la
    // de antes de un pago.
    if (
      carriedDebt !== null &&
      carriedDebt !== montoDe(formData, `debt_antes_${fam.id}`)
    ) {
      debts.push({ familyId: fam.id, carriedDebt })
    }

    for (const svc of perFamilyServices) {
      const amount = montoDe(formData, `charge_${svc.id}_${fam.id}`)
      if (amount === null) continue
      if (!Number.isFinite(amount) || amount < 0) {
        return {
          error: `El monto de ${svc.name} para ${fam.name} debe ser 0 o mayor`,
        }
      }
      charges.push({ familyId: fam.id, serviceId: svc.id, amount })
    }
  }

  for (const svc of equalServices) {
    const total = montoDe(formData, `equal_${svc.id}`)
    if (total === null) continue
    if (!Number.isFinite(total) || total < 0) {
      return { error: `El total de ${svc.name} debe ser 0 o mayor` }
    }
    const reparten = quienesReparten(families, svc.id).map((f) => f.id)
    if (total === 0) {
      for (const familyId of reparten) {
        charges.push({ familyId, serviceId: svc.id, amount: 0 })
      }
      continue
    }
    for (const share of splitEqually(total, reparten)) {
      charges.push({
        familyId: share.id,
        serviceId: svc.id,
        amount: share.amount,
      })
    }
  }

  for (const d of debts) {
    await prisma.statement.upsert({
      where: { periodId_familyId: { periodId, familyId: d.familyId } },
      update: { carriedDebt: d.carriedDebt },
      create: {
        periodId,
        familyId: d.familyId,
        carriedDebt: d.carriedDebt,
      },
    })
  }

  for (const c of charges) {
    const where = {
      periodId_familyId_serviceId: {
        periodId,
        familyId: c.familyId,
        serviceId: c.serviceId,
      },
    }
    if (c.amount > 0) {
      await prisma.charge.upsert({
        where,
        update: { amount: c.amount },
        create: {
          periodId,
          familyId: c.familyId,
          serviceId: c.serviceId,
          amount: c.amount,
          status: ChargeStatus.PENDING,
        },
      })
    } else {
      await prisma.charge.deleteMany({
        where: {
          periodId,
          familyId: c.familyId,
          serviceId: c.serviceId,
        },
      })
    }
  }

  await recomputeAllStatements(periodId)
  await flash(
    "success",
    "Cargos y deuda guardados",
    "Los saldos de cada familia se actualizaron."
  )
  revalidatePath(`/periodos/${periodId}`)
  return { ok: true }
}

/** Lee y valida el formulario de un pago, nuevo o corregido. */
function leerPago(formData: FormData) {
  const familyId = Number(formData.get("familyId"))
  const amount = Number(formData.get("amount"))
  const methodRaw = String(formData.get("method") ?? "")
  const paidAtRaw = formData.get("paidAt")
  const note = String(formData.get("note") ?? "").trim() || null

  if (!Number.isInteger(familyId) || familyId <= 0) {
    return { error: "Selecciona una familia" }
  }
  if (!(amount > 0)) return { error: "El monto debe ser mayor a 0" }

  const method = (Object.values(PaymentMethod) as string[]).includes(methodRaw)
    ? (methodRaw as PaymentMethod)
    : PaymentMethod.CASH
  // Un día del calendario guardado a medianoche UTC (ver lib/fechas.ts). Sin
  // fecha, hoy en Lima: `new Date()` sería la hora del servidor y en UTC
  // saldría mañana desde las 7 p. m.
  const paidAt = fechaDeCalendario(paidAtRaw ? String(paidAtRaw) : hoyEnLima())
  // Un año a medio escribir ("0026") también es una fecha.
  if (!paidAt || paidAt.getUTCFullYear() < 2000) {
    return { error: "Elige una fecha de pago válida" }
  }
  if (diasHasta(paidAt) > 0) {
    return { error: "Esa fecha todavía no llega. Elige el día en que pagó." }
  }

  return { pago: { familyId, amount, method, paidAt, note } }
}

export async function addPayment(
  periodId: number,
  prev: PaymentState,
  formData: FormData
): Promise<PaymentState> {
  await requireAdmin()
  const { pago: datos, error } = leerPago(formData)
  if (!datos) return { error }

  const { pago, aviso, repetido } = await registrarPago(periodId, datos, {
    desde: primerIntentoDe(formData),
    confirmado: prev?.repetido,
  })
  if (pago) {
    // También el que ya estaba: pudo cortarse antes de poner al día su saldo.
    await recomputeStatement(periodId, pago.familyId)
    revalidatePath(`/periodos/${periodId}`)
    revalidatePath("/pagos")
  }
  if (!pago || aviso) return { error: aviso, repetido }

  const { debe, corte } = await deudaTrasCambiar(periodId, pago.familyId)
  if (corte) {
    await avisarDelCorte("El pago se registró", corte.mes)
    return { ok: true }
  }
  const constancia = (await constanciasDePago([pago])).get(pago.id)
  await flash(
    "success",
    "Pago registrado",
    `${soles.format(datos.amount)} de ${pago.family.name}. ${comoQueda(debe)}`,
    constancia ? { label: "Enviar constancia", href: constancia } : undefined
  )
  return { ok: true }
}

/** Lo que debe la familia ahora, para que se note que su pago contó. */
function comoQueda(debe: number) {
  if (debe > 0) return `Ahora debe ${soles.format(debe)}.`
  return debe < 0 ? `Tiene ${soles.format(-debe)} a favor.` : "Está al día."
}

/**
 * Un pago de un mes anterior baja la deuda de los siguientes, salvo que alguno
 * la tenga escrita a mano: hay que decirlo, o parecería que ya se descontó.
 */
function avisarDelCorte(hecho: string, mes: string) {
  return flash(
    "error",
    `${hecho}, pero la deuda de hoy no cambió`,
    `La deuda anterior de ${mes} se escribió a mano. Revísala en ese mes, en Otros cargos.`
  )
}

/** Corrige un pago sin borrarlo: monto, fecha, método, nota o familia. */
export async function updatePayment(
  paymentId: number,
  _prev: PaymentState,
  formData: FormData
): Promise<PaymentState> {
  await requireAdmin()
  const { pago, error } = leerPago(formData)
  if (!pago) return { error }

  const before = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { periodId: true, familyId: true },
  })
  if (!before) return { error: "Ese pago ya no existe. Recarga la página." }

  await prisma.payment.update({ where: { id: paymentId }, data: pago })
  // Si el pago cambió de familia, cambian las dos cuentas.
  const afectadas = new Set([before.familyId, pago.familyId])
  let corte: { mes: string } | null = null
  for (const familyId of afectadas) {
    await recomputeStatement(before.periodId, familyId)
    corte ??= (await deudaTrasCambiar(before.periodId, familyId)).corte
  }
  if (corte) {
    await avisarDelCorte("El pago se actualizó", corte.mes)
  } else {
    await flash(
      "success",
      "Pago actualizado",
      afectadas.size > 1
        ? "Los saldos de las dos familias se recalcularon."
        : "El saldo de la familia se recalculó."
    )
  }

  revalidatePath(`/periodos/${before.periodId}`)
  revalidatePath("/pagos")
  return { ok: true }
}

export async function deletePayment(formData: FormData) {
  await requireAdmin()
  const id = Number(formData.get("id"))
  if (!Number.isInteger(id)) return

  const payment = await prisma.payment.findUnique({ where: { id } })
  if (!payment) return

  await prisma.payment.delete({ where: { id } })
  await recomputeStatement(payment.periodId, payment.familyId)
  const { corte } = await deudaTrasCambiar(payment.periodId, payment.familyId)
  if (corte) {
    await avisarDelCorte("El pago se eliminó", corte.mes)
  } else {
    await flash(
      "success",
      "Pago eliminado",
      "El saldo de la familia se recalculó."
    )
  }

  revalidatePath(`/periodos/${payment.periodId}`)
  revalidatePath("/pagos")
}

// Arrastra el saldo de cada familia como deuda del siguiente período.
export async function carryForwardDebt(periodId: number) {
  await requireAdmin()
  const period = await prisma.period.findUnique({ where: { id: periodId } })
  if (!period) return

  const next = await nextPeriodOf(period.year, period.month)
  if (!next) {
    await flash(
      "error",
      "No hay un período siguiente",
      `Crea el período del mes posterior a ${period.label} y vuelve a intentarlo.`
    )
    return
  }
  const cerrado = await motivoDeCierre(next.id)
  if (cerrado) {
    await flash("error", "No se arrastró el saldo", cerrado)
    return
  }

  await carryBalances(periodId, next.id)
  await flash(
    "success",
    `Saldo arrastrado a ${next.label}`,
    "Cada familia empieza ese mes con su saldo pendiente como deuda."
  )

  revalidatePath(`/periodos/${next.id}`)
  revalidatePath("/periodos")
}

// Trae a este período el saldo de cada familia del anterior, como deuda.
export async function pullPreviousBalances(periodId: number) {
  await requireAdmin()
  const period = await prisma.period.findUnique({ where: { id: periodId } })
  if (!period) return

  const previous = await previousPeriodOf(period.year, period.month)
  if (!previous) {
    await flash(
      "error",
      "No hay un período anterior",
      `${period.label} es el primer período: su deuda anterior se escribe a mano.`
    )
    return
  }
  const cerrado = await motivoDeCierre(periodId)
  if (cerrado) {
    await flash("error", "No se actualizó la deuda", cerrado)
    return
  }

  await carryBalances(previous.id, periodId)
  await flash(
    "success",
    "Deuda anterior actualizada",
    `Cada familia arrastra su saldo de ${previous.label}.`
  )

  revalidatePath(`/periodos/${periodId}`)
  revalidatePath("/")
}
