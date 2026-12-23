import type { PaymentMethod } from "@/lib/generated/prisma/enums"
import { diaDeCalendario } from "@/lib/fechas"
import { prisma } from "@/lib/prisma"

type DatosDePago = {
  familyId: number
  amount: number
  method: PaymentMethod
  paidAt: Date
  note: string | null
}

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

/**
 * Registra un pago una sola vez. Repetirlo haría creer que la familia debe
 * menos, y con mala señal es fácil: se guarda, la respuesta se pierde y quien
 * lo anotó vuelve a intentarlo.
 *
 * - Si es un reintento y el primero sí llegó, ese es el pago.
 * - Si llegó pero después se cambió algo en el formulario, se dice qué quedó.
 * - Si ya había uno igual, se pregunta antes de anotar otro: `repetido` vuelve
 *   en el siguiente envío como confirmación.
 */
export async function registrarPago(
  periodId: number,
  datos: DatosDePago,
  { desde, confirmado }: { desde: Date | null; confirmado?: string }
) {
  const firma = [
    datos.familyId,
    datos.amount.toFixed(2),
    diaDeCalendario(datos.paidAt),
  ].join("|")

  return prisma.$transaction(async (tx) => {
    // Los dos envíos pueden llegar casi juntos: el segundo espera aquí a que
    // termine el primero, y entonces ya lo encuentra.
    await tx.$queryRaw`SELECT id FROM "Period" WHERE id = ${periodId} FOR NO KEY UPDATE`
    const pagos = await tx.payment.findMany({
      where: { periodId },
      include: { family: { select: { name: true } } },
    })
    const delMes = pagos.map((pago) => {
      const familia = pago.familyId === datos.familyId
      const monto = pago.amount.toFixed(2) === datos.amount.toFixed(2)
      const dia = diaDeCalendario(pago.paidAt) === diaDeCalendario(datos.paidAt)
      const metodo = pago.method === datos.method
      const nota = pago.note === datos.note
      return {
        pago,
        igual: familia && monto && dia,
        pariente: familia || monto,
        coincide: [familia, monto, dia, metodo, nota].filter(Boolean).length,
      }
    })

    if (desde) {
      // Pudo entrar otro pago mientras tanto: el de aquel intento es el que más
      // se parece, y con otra familia y otro monto ya no es el mismo.
      const [llego] = delMes
        .filter((p) => p.pago.createdAt >= desde && p.pariente)
        .sort((a, b) => b.coincide - a.coincide)
      if (llego?.coincide === 5) return { pago: llego.pago }
      if (llego) {
        return {
          pago: llego.pago,
          aviso: `El primer intento sí se guardó: ${describir(llego.pago)}. Si querías cambiarlo, corrígelo en la lista de pagos; si es otro pago, vuelve a registrarlo.`,
        }
      }
    }

    const repetido = delMes.find((p) => p.igual)
    if (repetido && confirmado !== firma) {
      return {
        aviso: `Ya hay un pago igual: ${describir(repetido.pago)}. Si es otro, vuelve a tocar «Registrar pago».`,
        repetido: firma,
      }
    }

    return {
      pago: await tx.payment.create({
        data: { periodId, ...datos },
        include: { family: { select: { name: true } } },
      }),
    }
  })
}

/** "S/ 50.00 de Fam. Silva, del 23 de diciembre" */
function describir(pago: {
  amount: unknown
  paidAt: Date
  family: { name: string }
}) {
  return `${soles.format(Number(pago.amount))} de ${pago.family.name}, del ${diaYMes.format(pago.paidAt)}`
}
