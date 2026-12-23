"use server"

import { revalidatePath } from "next/cache"

import { requireAdmin } from "@/lib/auth-guards"
import { diasHasta, fechaDeCalendario } from "@/lib/fechas"
import { flash } from "@/lib/flash"
import { prisma } from "@/lib/prisma"

export type PagoReciboState = { error?: string; ok?: boolean } | undefined

/**
 * Anota qué día se le pagó el recibo a la empresa, o lo quita. Se puede con el
 * mes cerrado, como los pagos de las familias.
 */
export async function anotarPagoDelRecibo(
  billId: number,
  _prev: PagoReciboState,
  formData: FormData
): Promise<PagoReciboState> {
  await requireAdmin()

  const quitar = formData.has("quitar")
  const paidAt = quitar
    ? null
    : fechaDeCalendario(String(formData.get("paidAt") ?? ""))
  if (!quitar && !paidAt) return { error: "Elige qué día lo pagaste." }
  if (paidAt && diasHasta(paidAt) > 0) {
    return {
      error: "Esa fecha todavía no llega. Elige el día en que lo pagaste.",
    }
  }

  const { count } = await prisma.bill.updateMany({
    where: { id: billId },
    data: { paidAt },
  })
  if (count === 0) {
    return { error: "Ese recibo ya no existe. Recarga la página." }
  }

  await flash("success", quitar ? "Pago del recibo quitado" : "Recibo pagado")
  revalidatePath("/periodos", "layout")
  return { ok: true }
}
