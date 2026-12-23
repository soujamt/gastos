import type { EstadoDeCuenta } from "@/lib/estado-de-cuenta"
import { ZONA_HORARIA } from "@/lib/fechas"
import {
  celularLegible,
  mediosDePago,
  textoDelEfectivo,
} from "@/lib/medios-de-pago"
import { textoDelLimite } from "@/lib/whatsapp"

/**
 * Lo que dice la imagen del estado de cuenta que se manda por WhatsApp. Llega
 * sola al chat, sin texto ni enlace, así que lleva todo lo que la familia
 * necesita para pagar. Ya viene escrito: quien la dibuja no calcula nada.
 */
export type ResumenDeEstado = {
  familia: string
  mes: string
  debe: boolean
  /** Lo primero que se lee: cuánto deben, o que están al día. */
  titulo: string
  monto: string | null
  nota: string | null
  /** De dónde sale el saldo. Sumadas dan justo ese monto. */
  filas: { nombre: string; nota: string | null; monto: string }[]
  /** A dónde se paga. Vacío si no deben o si no está escrito en Pagos. */
  medios: { nombre: string; numero: string }[]
  titular: string | null
  /** "También pueden pagar en efectivo", si se recibe. */
  efectivo: string | null
  /** El día en que se hizo: a diferencia del enlace, una imagen no cambia. */
  emitido: string
}

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})
const dia = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: ZONA_HORARIA,
})

/** Menos de medio céntimo cuenta como cero. */
const EPSILON = 0.005

export function resumenDeEstado(estado: EstadoDeCuenta): ResumenDeEstado {
  const { period, family, balance, comoPagar } = estado
  const debe = balance > EPSILON
  const medios = debe && comoPagar ? mediosDePago(comoPagar) : []

  return {
    familia: family.name,
    mes: period.label,
    debe,
    ...encabezado(estado),
    filas: filasDe(estado),
    medios: medios.map(({ nombre, numero }) => ({
      nombre,
      numero: celularLegible(numero),
    })),
    titular: (medios.length > 0 && comoPagar?.titular) || null,
    efectivo: debe && comoPagar ? textoDelEfectivo(comoPagar) : null,
    emitido: dia.format(new Date()),
  }
}

function encabezado({
  balance,
  period,
  esElUltimoMes,
}: EstadoDeCuenta): Pick<ResumenDeEstado, "titulo" | "monto" | "nota"> {
  if (balance > EPSILON) {
    return {
      titulo: "Saldo a pagar",
      monto: soles.format(balance),
      nota: period.dueDate ? textoDelLimite(period.dueDate) : null,
    }
  }
  if (balance < -EPSILON) {
    return {
      titulo: "Saldo a su favor",
      monto: soles.format(-balance),
      nota: "No tienen nada que pagar",
    }
  }
  // De un mes anterior solo se sabe que está pagado: puede que deban otro.
  return esElUltimoMes
    ? {
        titulo: "Están al día",
        monto: null,
        nota: "No tienen saldo pendiente. ¡Gracias!",
      }
    : {
        titulo: "Mes pagado",
        monto: null,
        nota: "No deben nada de este mes. ¡Gracias!",
      }
}

function filasDe(estado: EstadoDeCuenta): ResumenDeEstado["filas"] {
  const {
    charges,
    carriedDebt,
    chargesTotal,
    paymentsTotal,
    pagadoDespues,
    balance,
  } = estado
  const filas = charges
    .filter((c) => Number(c.amount) > EPSILON)
    .map((c) => ({
      nombre: c.service.name,
      nota: c.kwh != null ? `${c.kwh} ${c.service.unit ?? ""}`.trim() : null,
      monto: soles.format(Number(c.amount)),
    }))

  if (carriedDebt > EPSILON) {
    filas.push({
      nombre: "Deuda anterior",
      nota: mesesDeAntes(estado),
      monto: soles.format(carriedDebt),
    })
  } else if (carriedDebt < -EPSILON) {
    filas.push({
      nombre: "A favor del mes anterior",
      nota: null,
      monto: resta(-carriedDebt),
    })
  }
  if (paymentsTotal > EPSILON) {
    filas.push({
      nombre: "Pagos recibidos",
      nota: null,
      monto: resta(paymentsTotal),
    })
  }
  if (pagadoDespues > EPSILON) {
    filas.push({
      nombre: "Pagado después",
      nota: null,
      monto: resta(pagadoDespues),
    })
  }
  // El saldo se cobra en soles enteros. Sin esta fila, quien sume no llegaría.
  const redondeo =
    balance - (carriedDebt + chargesTotal - paymentsTotal - pagadoDespues)
  if (Math.abs(redondeo) > EPSILON) {
    filas.push({
      nombre: "Redondeo",
      nota: null,
      monto: redondeo > 0 ? soles.format(redondeo) : resta(-redondeo),
    })
  }
  return filas
}

const resta = (monto: number) => `− ${soles.format(monto)}`

/**
 * "noviembre", "oct y nov" o "3 meses". Si ya hubo pagos no se dice: cubren
 * primero lo más antiguo, y lo que falta ya no es toda la deuda anterior.
 */
function mesesDeAntes({
  deuda,
  period,
  paymentsTotal,
  pagadoDespues,
}: EstadoDeCuenta) {
  if (!deuda || deuda.sinMes > 0) return null
  if (paymentsTotal + pagadoDespues > EPSILON) return null
  const meses = deuda.meses
    .filter((m) => m.periodId !== period.id)
    .map((m) => m.mes.replace(/ \d{4}$/, "").toLowerCase())
  if (meses.length > 2) return `${meses.length} meses`
  if (meses.length === 2) return meses.map((m) => m.slice(0, 3)).join(" y ")
  return meses[0] ?? null
}
