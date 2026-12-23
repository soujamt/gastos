import type { NextRequest } from "next/server"

import { leerTokenEstado } from "@/lib/enlace-estado"
import { entregarFoto, sinFoto } from "@/lib/entregar-foto"
import { lugarDeSuMedicion } from "@/lib/fotos"
import { prisma } from "@/lib/prisma"

/**
 * La foto que acompaña al estado de cuenta público. La firma del enlace
 * autoriza una sola: la que respalda el consumo de esa familia en ese mes.
 */
export async function GET(
  _peticion: NextRequest,
  { params }: RouteContext<"/e/[token]/foto/[id]">
) {
  const { token, id } = await params
  const enlace = leerTokenEstado(token)
  const familia = enlace
    ? await prisma.family.findUnique({
        where: { id: enlace.familyId },
        select: { id: true, hasSubmeter: true },
      })
    : null
  if (!enlace || !familia) return sinFoto()

  const suya = lugarDeSuMedicion(familia)
  return entregarFoto(
    id,
    (foto) => foto.periodId === enlace.periodId && foto.slot === suya
  )
}
