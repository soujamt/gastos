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

/** Recordatorio de una deuda, con desde cuándo viene y el detalle del último mes. */
export function mensajeRecordatorio(datos: {
  familia: string
  saldo: number
  /** Primer mes de la racha con saldo pendiente. */
  desde: string
  /** Meses seguidos con saldo pendiente, contando el último. */
  meses: number
  periodo: string
  enlace: string
}): string {
  const monto = `*${soles.format(datos.saldo)}*`
  return [
    `Hola, ${datos.familia}.`,
    datos.meses > 1
      ? `Les recuerdo que tienen un saldo pendiente de ${monto}, que viene desde ${datos.desde}.`
      : `Les recuerdo que tienen un saldo pendiente de ${monto} de ${datos.periodo}.`,
    "",
    `Pueden ver el detalle de ${datos.periodo} aquí:`,
    datos.enlace,
  ].join("\n")
}
