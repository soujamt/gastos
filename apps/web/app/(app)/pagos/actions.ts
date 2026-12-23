"use server"

import { revalidatePath } from "next/cache"

import { requireAdmin } from "@/lib/auth-guards"
import { CLAVE_COMO_PAGAR } from "@/lib/como-pagar"
import { flash } from "@/lib/flash"
import { type ComoPagar, leerCelular } from "@/lib/medios-de-pago"
import { prisma } from "@/lib/prisma"

export type ComoPagarState = { error?: string; ok?: boolean } | undefined

/** Guarda cómo pagan las familias. Sin celulares ni efectivo, se quita. */
export async function guardarComoPagar(
  _prev: ComoPagarState,
  formData: FormData
): Promise<ComoPagarState> {
  await requireAdmin()

  const datos: ComoPagar = {
    yape: "",
    plin: "",
    titular: String(formData.get("titular") ?? "")
      .trim()
      .slice(0, 80),
    efectivo: formData.has("efectivo"),
  }
  for (const [campo, nombre] of [
    ["yape", "Yape"],
    ["plin", "Plin"],
  ] as const) {
    const escrito = String(formData.get(campo) ?? "").trim()
    if (!escrito) continue
    const celular = leerCelular(escrito)
    if (!celular) {
      return {
        error: `Revisa el celular de ${nombre}: son 9 dígitos y empieza en 9.`,
      }
    }
    datos[campo] = celular
  }

  if (datos.yape || datos.plin || datos.efectivo) {
    const value = JSON.stringify(datos)
    await prisma.appSetting.upsert({
      where: { key: CLAVE_COMO_PAGAR },
      update: { value },
      create: { key: CLAVE_COMO_PAGAR, value },
    })
    await flash(
      "success",
      "Datos de pago guardados",
      "Ya salen en los mensajes y en el estado de cuenta de quien tenga saldo."
    )
  } else {
    await prisma.appSetting.deleteMany({ where: { key: CLAVE_COMO_PAGAR } })
    await flash("success", "Datos de pago quitados")
  }
  revalidatePath("/pagos")
  return { ok: true }
}
