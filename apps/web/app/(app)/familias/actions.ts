"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { requireAdmin } from "@/lib/auth-guards"
import { flash } from "@/lib/flash"
import { prisma } from "@/lib/prisma"

export type FormState = { error?: string } | undefined

const schema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  order: z.coerce.number().int().min(0),
  hasSubmeter: z.boolean(),
  active: z.boolean(),
})

function parse(formData: FormData) {
  return schema.safeParse({
    name: formData.get("name"),
    order: formData.get("order") || 0,
    hasSubmeter: formData.get("hasSubmeter") === "on",
    active: formData.get("active") === "on",
  })
}

/**
 * Por qué no puede quedar sin sub-medidor, o null si puede. Lo que queda del
 * medidor principal es de una sola familia: con dos no se sabría cuánto le toca
 * a cada una, y una se quedaría sin pagar.
 */
async function motivoSinMedidor(
  { hasSubmeter, active }: z.infer<typeof schema>,
  id = 0
) {
  if (hasSubmeter || !active) return null
  const otra = await prisma.family.findFirst({
    where: { active: true, hasSubmeter: false, id: { not: id } },
    select: { name: true },
  })
  return otra
    ? `Solo una familia puede absorber el consumo restante, y ya lo hace ${otra.name}. Marca “Tiene sub-medidor” o desactiva antes a ${otra.name}.`
    : null
}

export async function createFamily(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireAdmin()
  const parsed = parse(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" }
  }

  const exists = await prisma.family.findUnique({
    where: { name: parsed.data.name },
  })
  if (exists) return { error: "Ya existe una familia con ese nombre" }
  const motivo = await motivoSinMedidor(parsed.data)
  if (motivo) return { error: motivo }

  await prisma.family.create({ data: parsed.data })
  await flash("success", "Familia creada", parsed.data.name)
  revalidatePath("/familias")
  redirect("/familias")
}

export async function updateFamily(
  id: number,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireAdmin()
  const parsed = parse(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" }
  }

  const clash = await prisma.family.findFirst({
    where: { name: parsed.data.name, NOT: { id } },
  })
  if (clash) return { error: "Ya existe una familia con ese nombre" }
  const motivo = await motivoSinMedidor(parsed.data, id)
  if (motivo) return { error: motivo }

  await prisma.family.update({ where: { id }, data: parsed.data })
  await flash("success", "Cambios guardados", parsed.data.name)
  revalidatePath("/familias")
  redirect("/familias")
}

export async function deleteFamily(formData: FormData) {
  await requireAdmin()
  const id = Number(formData.get("id"))
  if (!Number.isInteger(id)) return

  try {
    await prisma.family.delete({ where: { id } })
    await flash("success", "Familia eliminada")
  } catch {
    // La familia tiene datos asociados (lecturas, cargos o pagos)
    await flash(
      "error",
      "No se puede eliminar esta familia",
      "Tiene lecturas, cargos o pagos registrados. Desactívala en su lugar para dejarla fuera del reparto."
    )
  }
  revalidatePath("/familias")
}
