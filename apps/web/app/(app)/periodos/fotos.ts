"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { requireAdmin } from "@/lib/auth-guards"
import { motivoDeCierre } from "@/lib/candado"
import { fechaDeCalendario } from "@/lib/fechas"
import { leerLugar, PESO_MAXIMO, tipoDeFoto } from "@/lib/fotos"
import { prisma } from "@/lib/prisma"

export type FotoState = { ok: true } | { error: string }

const esquema = z.object({
  periodId: z.coerce.number().int().positive(),
  serviceId: z.coerce.number().int().positive(),
  ancho: z.coerce.number().int().min(1).max(4096),
  alto: z.coerce.number().int().min(1).max(4096),
})

const RECARGA = "No se pudo guardar la foto. Recarga la página e inténtalo."

/**
 * Guarda la foto de un medidor o del recibo de un mes, ya reducida en el
 * navegador. Cada lugar tiene una sola: subir otra reemplaza a la anterior.
 */
export async function subirFoto(formData: FormData): Promise<FotoState> {
  await requireAdmin()

  const datos = esquema.safeParse(Object.fromEntries(formData))
  const lugar = leerLugar(String(formData.get("lugar") ?? ""))
  const archivo = formData.get("foto")
  if (!datos.success || !lugar || !(archivo instanceof File)) {
    return { error: RECARGA }
  }
  if (archivo.size > PESO_MAXIMO) {
    return { error: "La foto pesa demasiado. Prueba con otra." }
  }
  const bytes = new Uint8Array(await archivo.arrayBuffer())
  const mimeType = tipoDeFoto(bytes)
  if (!mimeType) {
    return { error: "Ese archivo no es una foto. Usa una en JPG, PNG o WebP." }
  }

  const { periodId, serviceId, ancho, alto } = datos.data
  const { familyId } = lugar
  const [cerrado, servicio, familia] = await Promise.all([
    motivoDeCierre(periodId),
    prisma.service.count({ where: { id: serviceId } }),
    familyId === null
      ? 1
      : prisma.family.count({ where: { id: familyId, hasSubmeter: true } }),
  ])
  if (cerrado) return { error: cerrado }
  if (!servicio || !familia) return { error: RECARGA }

  const donde = { periodId, serviceId, slot: lugar.lugar }
  // Se borra y se crea, en vez de actualizar: con otro id cambia su dirección
  // y ningún navegador muestra la foto vieja que tenía guardada.
  await prisma.$transaction([
    prisma.photo.deleteMany({ where: donde }),
    prisma.photo.create({
      data: {
        ...donde,
        familyId,
        data: bytes,
        mimeType,
        size: bytes.length,
        width: ancho,
        height: alto,
        takenAt: fechaDeCalendario(String(formData.get("fecha") ?? "")),
      },
    }),
  ])

  revalidatePath(`/periodos/${periodId}`)
  return { ok: true }
}

export async function eliminarFoto(id: number): Promise<FotoState> {
  await requireAdmin()
  const foto = await prisma.photo.findUnique({
    where: { id: Number(id) },
    select: { id: true, periodId: true },
  })
  // Ya no está: es lo que se quería.
  if (!foto) return { ok: true }
  const cerrado = await motivoDeCierre(foto.periodId)
  if (cerrado) return { error: cerrado }

  await prisma.photo.delete({ where: { id: foto.id } })
  revalidatePath(`/periodos/${foto.periodId}`)
  return { ok: true }
}
