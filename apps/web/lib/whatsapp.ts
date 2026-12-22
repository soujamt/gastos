import type { DetalleDeDeuda } from "@/lib/deudas"

/**
 * Mensajes listos para WhatsApp. Se abren con `wa.me` sin número: WhatsApp
 * pide elegir el chat (la familia o su grupo) y deja el texto escrito para
 * revisarlo antes de enviar. Los *asteriscos* son negrita en WhatsApp.
 */

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

/** Menos de medio céntimo cuenta como cero. */
const EPSILON = 0.005

export function enlaceWhatsApp(texto: string): string {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}

/** El estado de cuenta del mes, con el enlace de solo lectura al detalle. */
export function mensajeEstadoDeCuenta(datos: {
  familia: string
  periodo: string
  cargos: number
  deudaAnterior: number
  pagado: number
  saldo: number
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
    lineas.push(`*Saldo a pagar: ${soles.format(datos.saldo)}*`)
  } else if (datos.saldo < -EPSILON) {
    lineas.push(
      `Su estado de cuenta de ${datos.periodo} está al día y tienen ${soles.format(-datos.saldo)} a favor.`
    )
  } else {
    lineas.push(
      `Su estado de cuenta de ${datos.periodo} está al día: no tienen saldo pendiente. ¡Gracias!`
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
    "",
    `Pueden ver el detalle de ${datos.periodo} aquí:`,
    datos.enlace
  )
  return lineas.join("\n")
}
