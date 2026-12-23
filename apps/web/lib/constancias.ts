import { rutaEstadoPublico } from "@/lib/enlace-estado"
import type { PaymentMethod } from "@/lib/generated/prisma/enums"
import { origenDeLaPeticion } from "@/lib/origen"
import { prisma } from "@/lib/prisma"
import { enlaceWhatsApp, mensajeConstancia } from "@/lib/whatsapp"

type PagoRecibido = {
  id: number
  familyId: number
  /** Un número o un Decimal de Prisma. */
  amount: unknown
  paidAt: Date
  method: PaymentMethod
  family: { name: string }
}

/**
 * Por cada pago, el enlace de WhatsApp con su constancia: lo que se recibió y
 * cuánto debe hoy la familia. El saldo y el detalle son los de su último mes
 * aunque el pago se haya anotado en uno anterior: la deuda se arrastra, y el
 * saldo de un mes viejo ya no es lo que deben.
 */
export async function constanciasDePago(
  pagos: PagoRecibido[]
): Promise<Map<number, string>> {
  const constancias = new Map<number, string>()
  if (pagos.length === 0) return constancias

  const [ultimos, origen] = await Promise.all([
    prisma.statement.findMany({
      where: { familyId: { in: [...new Set(pagos.map((p) => p.familyId))] } },
      orderBy: [{ period: { year: "desc" } }, { period: { month: "desc" } }],
      distinct: ["familyId"],
      select: {
        familyId: true,
        balance: true,
        period: { select: { id: true, label: true } },
      },
    }),
    origenDeLaPeticion(),
  ])
  const ultimoDe = new Map(ultimos.map((e) => [e.familyId, e]))

  for (const pago of pagos) {
    const ultimo = ultimoDe.get(pago.familyId)
    if (!ultimo) continue
    constancias.set(
      pago.id,
      enlaceWhatsApp(
        mensajeConstancia({
          familia: pago.family.name,
          monto: Number(pago.amount),
          fecha: pago.paidAt,
          metodo: pago.method,
          saldo: Number(ultimo.balance),
          periodo: ultimo.period.label,
          enlace: `${origen}${rutaEstadoPublico(ultimo.period.id, pago.familyId)}`,
        })
      )
    )
  }
  return constancias
}
