import type { DetalleDeDeuda } from "@/lib/deudas"
import { diasHasta } from "@/lib/fechas"
import type { PaymentMethod } from "@/lib/generated/prisma/enums"
import {
  celularLegible,
  type ComoPagar,
  mediosDePago,
  textoDelEfectivo,
} from "@/lib/medios-de-pago"

/**
 * Mensajes listos para WhatsApp. Se abren con `wa.me` sin número: WhatsApp
 * pide elegir el chat (la familia o su grupo) y deja el texto escrito para
 * revisarlo antes de enviar. Los *asteriscos* son negrita en WhatsApp.
 */

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

const diaYMes = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  // Los pagos se guardan a medianoche UTC (ver lib/fechas.ts).
  timeZone: "UTC",
})

/** Menos de medio céntimo cuenta como cero. */
const EPSILON = 0.005

export function enlaceWhatsApp(texto: string): string {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}

/** Hasta cuándo y cómo se paga, si administración ya lo dejó escrito. */
type Pago = { limite: Date | null; comoPagar: ComoPagar | null }

/** "Pueden pagar hasta el 4 de enero", o que esa fecha ya pasó. */
export function textoDelLimite(limite: Date): string {
  const dia = diaYMes.format(limite)
  return diasHasta(limite) < 0
    ? `La fecha límite fue el ${dia}`
    : `Pueden pagar hasta el ${dia}`
}

function lineasDePago({ limite, comoPagar }: Pago): string[] {
  const lineas: string[] = []
  if (limite) lineas.push(`${textoDelLimite(limite)}.`)
  if (comoPagar) {
    const medios = mediosDePago(comoPagar)
    for (const { nombre, numero } of medios) {
      lineas.push(`${nombre}: ${celularLegible(numero)}`)
    }
    if (medios.length > 0 && comoPagar.titular) {
      lineas.push(`A nombre de ${comoPagar.titular}`)
    }
    const efectivo = textoDelEfectivo(comoPagar)
    if (efectivo) lineas.push(`${efectivo}.`)
  }
  return lineas.length > 0 ? ["", ...lineas] : []
}

/** El estado de cuenta del mes, con el enlace de solo lectura al detalle. */
export function mensajeEstadoDeCuenta(datos: {
  familia: string
  periodo: string
  cargos: number
  deudaAnterior: number
  pagado: number
  /** Lo que cubrieron los pagos de los meses siguientes. */
  pagadoDespues: number
  /** Lo que falta pagar hoy. */
  saldo: number
  /** Si es el último mes de la familia: su saldo es todo lo que debe. */
  esElUltimoMes: boolean
  pago: Pago
  enlace: string
}): string {
  const lineas = [`Hola, ${datos.familia}.`]
  if (datos.saldo > EPSILON) {
    lineas.push(`Este es su estado de cuenta de ${datos.periodo}:`, "")
    lineas.push(`Cargos del mes: ${soles.format(datos.cargos)}`)
    if (datos.deudaAnterior > EPSILON) {
      lineas.push(`Deuda anterior: ${soles.format(datos.deudaAnterior)}`)
    }
    if (datos.pagado > EPSILON) {
      lineas.push(`Pagos recibidos: ${soles.format(datos.pagado)}`)
    }
    if (datos.pagadoDespues > EPSILON) {
      lineas.push(`Pagado después: ${soles.format(datos.pagadoDespues)}`)
    }
    lineas.push(`*Saldo a pagar: ${soles.format(datos.saldo)}*`)
    lineas.push(...lineasDePago(datos.pago))
  } else if (datos.saldo < -EPSILON) {
    lineas.push(
      `Su estado de cuenta de ${datos.periodo} está al día y tienen ${soles.format(-datos.saldo)} a favor.`
    )
  } else {
    lineas.push(
      datos.esElUltimoMes
        ? `Su estado de cuenta de ${datos.periodo} está al día: no tienen saldo pendiente. ¡Gracias!`
        : `Su estado de cuenta de ${datos.periodo} ya está pagado. ¡Gracias!`
    )
  }
  lineas.push("", "Pueden ver el detalle aquí:", datos.enlace)
  return lineas.join("\n")
}

/** Recordatorio de una deuda, con lo que falta pagar de cada mes. */
export function mensajeRecordatorio(datos: {
  familia: string
  saldo: number
  deuda: DetalleDeDeuda
  pago: Pago
  periodo: string
  enlace: string
}): string {
  const { meses, sinMes } = datos.deuda
  const monto = `*${soles.format(datos.saldo)}*`
  const lineas = [`Hola, ${datos.familia}.`]
  const unico = meses.length === 1 && sinMes === 0 ? meses[0] : undefined
  if (unico) {
    lineas.push(
      `Les recuerdo que tienen un saldo pendiente de ${monto} de ${unico.mes}.`
    )
  } else {
    lineas.push(`Les recuerdo que tienen un saldo pendiente de ${monto}:`, "")
    if (sinMes > 0) lineas.push(`- Deuda anterior: ${soles.format(sinMes)}`)
    for (const m of meses) lineas.push(`- ${m.mes}: ${soles.format(m.monto)}`)
  }
  lineas.push(
    ...lineasDePago(datos.pago),
    "",
    `Pueden ver el detalle de ${datos.periodo} aquí:`,
    datos.enlace
  )
  return lineas.join("\n")
}

/** Cómo llegó un pago, dentro de una frase. "Otro" no aclara nada: se omite. */
const porMetodo: Record<PaymentMethod, string> = {
  CASH: " en efectivo",
  TRANSFER: " por transferencia",
  YAPE: " por Yape",
  PLIN: " por Plin",
  OTHER: "",
}

/** Constancia de un pago recibido, con lo que la familia debe hoy. */
export function mensajeConstancia(datos: {
  familia: string
  monto: number
  fecha: Date
  metodo: PaymentMethod
  /** Saldo del último mes de la familia: lo que debe en total. */
  saldo: number
  periodo: string
  enlace: string
}): string {
  const lineas = [
    `Hola, ${datos.familia}.`,
    `Recibí su pago de *${soles.format(datos.monto)}*${porMetodo[datos.metodo]} el ${diaYMes.format(datos.fecha)}. ¡Gracias!`,
    "",
  ]
  if (datos.saldo > EPSILON) {
    lineas.push(`Su saldo pendiente es de *${soles.format(datos.saldo)}*.`)
  } else if (datos.saldo < -EPSILON) {
    lineas.push(
      `Están al día y tienen ${soles.format(-datos.saldo)} a su favor.`
    )
  } else {
    lineas.push("Están al día: no tienen saldo pendiente.")
  }
  lineas.push(
    "",
    `Pueden ver el detalle de ${datos.periodo} aquí:`,
    datos.enlace
  )
  return lineas.join("\n")
}
