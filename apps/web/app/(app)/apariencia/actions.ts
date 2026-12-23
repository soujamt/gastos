"use server"

import { revalidatePath } from "next/cache"

import { CLAVE_COLOR_SISTEMA } from "@/lib/apariencia"
import { requireAdmin } from "@/lib/auth-guards"
import { flash } from "@/lib/flash"
import { esColorValido, paletaDe } from "@/lib/paletas"
import { prisma } from "@/lib/prisma"

export type AparienciaState = { error?: string; ok?: boolean } | undefined

/** Guarda el tema o color del sistema para todos: solo un administrador. */
export async function guardarColorSistema(
  _prev: AparienciaState,
  formData: FormData
): Promise<AparienciaState> {
  await requireAdmin()
  const valor = String(formData.get("color") ?? "")
    .trim()
    .toLowerCase()
  if (!esColorValido(valor)) {
    return { error: "Elige un tema, un color de la lista o un #RRGGBB válido." }
  }

  try {
    await prisma.appSetting.upsert({
      where: { key: CLAVE_COLOR_SISTEMA },
      update: { value: valor },
      create: { key: CLAVE_COLOR_SISTEMA, value: valor },
    })
  } catch {
    return {
      error:
        "No se pudo guardar. Si es la primera vez, falta aplicar la migración de la base; vuelve a intentarlo después.",
    }
  }

  const { nombre, tema } = paletaDe(valor)
  await flash("success", tema ? "Tema guardado" : "Color guardado", nombre)
  revalidatePath("/", "layout")
  return { ok: true }
}
