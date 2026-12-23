import { prisma } from "@/lib/prisma"

/**
 * Entrega una foto a quien puede verla. La que no existe y la que no le toca
 * responden igual, para no revelar cuáles hay.
 */
export async function entregarFoto(
  id: string,
  puedeVerla: (foto: { periodId: number; slot: string }) => boolean
): Promise<Response> {
  const foto = /^[1-9]\d{0,8}$/.test(id)
    ? await prisma.photo.findUnique({
        where: { id: Number(id) },
        select: { periodId: true, slot: true, mimeType: true, data: true },
      })
    : null
  if (!foto || !puedeVerla(foto)) return sinFoto()

  return new Response(foto.data, {
    headers: {
      "Content-Type": foto.mimeType,
      // Cambiar una foto le da otro id: la de una dirección nunca varía. La
      // guarda solo el navegador de quien la vio, no los servidores del camino.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  })
}

export function sinFoto() {
  return new Response(null, { status: 404 })
}
