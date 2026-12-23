import type { NextRequest } from "next/server"

import { auth } from "@/auth"
import { cargarEstadoDeCuenta } from "@/lib/estado-de-cuenta"
import { Role } from "@/lib/generated/prisma/enums"
import { resumenDeEstado } from "@/lib/resumen-de-estado"

const ID = /^[1-9]\d{0,8}$/

/**
 * Lo que dice la imagen para WhatsApp de una familia en un mes. Se pide al
 * abrir «Enviar», para que salga con lo último que se registró. Solo
 * administración: es quien la manda.
 */
export async function GET(
  _peticion: NextRequest,
  { params }: RouteContext<"/api/estado/[periodId]/[familyId]">
) {
  const [{ periodId, familyId }, session] = await Promise.all([params, auth()])
  if (
    session?.user?.role !== Role.ADMIN ||
    !ID.test(periodId) ||
    !ID.test(familyId)
  ) {
    return new Response(null, { status: 404 })
  }

  const estado = await cargarEstadoDeCuenta(Number(periodId), Number(familyId))
  if (!estado) return new Response(null, { status: 404 })

  return Response.json(resumenDeEstado(estado), {
    headers: { "Cache-Control": "private, no-store" },
  })
}
