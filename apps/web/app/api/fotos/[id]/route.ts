import type { NextRequest } from "next/server"

import { auth } from "@/auth"
import { entregarFoto, sinFoto } from "@/lib/entregar-foto"
import { lugarDeSuMedicion } from "@/lib/fotos"
import { Role } from "@/lib/generated/prisma/enums"
import { prisma } from "@/lib/prisma"

/**
 * Fotos para quien tiene sesión. Una familia ve solo la que respalda su
 * consumo, y el recibo, que trae los datos del titular, solo administración.
 */
export async function GET(
  _peticion: NextRequest,
  { params }: RouteContext<"/api/fotos/[id]">
) {
  const [{ id }, session] = await Promise.all([params, auth()])
  if (!session?.user) return sinFoto()

  const { role, familyId } = session.user
  if (role === Role.ADMIN) return entregarFoto(id, () => true)
  if (role === Role.VIEWER) {
    return entregarFoto(id, (foto) => foto.slot !== "recibo")
  }

  const familia = familyId
    ? await prisma.family.findUnique({
        where: { id: familyId },
        select: { id: true, hasSubmeter: true },
      })
    : null
  if (!familia) return sinFoto()
  const suya = lugarDeSuMedicion(familia)
  return entregarFoto(id, (foto) => foto.slot === suya)
}
