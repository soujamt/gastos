"use server"

import { revalidatePath } from "next/cache"

import { requireAdmin } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"

/**
 * Anota que a una familia se le mandó su estado de cuenta, o quita la marca.
 * Se guarda con qué cargos se mandó, para avisar si después cambian.
 */
export async function marcarEnvio(
  periodId: number,
  familyId: number,
  enviado: boolean
) {
  await requireAdmin()
  const where = { periodId_familyId: { periodId, familyId } }
  const cuenta = await prisma.statement.findUnique({
    where,
    select: { chargesTotal: true },
  })
  if (!cuenta) return

  await prisma.statement.update({
    where,
    data: enviado
      ? { sentAt: new Date(), sentCharges: cuenta.chargesTotal }
      : { sentAt: null, sentCharges: null },
  })
  revalidatePath("/")
  revalidatePath(`/periodos/${periodId}`)
  revalidatePath(`/estado/${periodId}/${familyId}`)
}
