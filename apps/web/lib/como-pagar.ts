import { cache } from "react"
import { z } from "zod"

import type { ComoPagar } from "@/lib/medios-de-pago"
import { prisma } from "@/lib/prisma"

export const CLAVE_COMO_PAGAR = "como-pagar"

const esquema = z.object({
  yape: z.string(),
  plin: z.string(),
  titular: z.string(),
  // Lo guardado antes de que se pudiera elegir también lo recibe.
  efectivo: z.boolean().default(true),
})

/**
 * Los datos de pago guardados, o null si aún no hay. Si faltan o no se pueden
 * leer, los mensajes y el estado de cuenta salen sin ellos, como antes.
 */
export const leerComoPagar = cache(async (): Promise<ComoPagar | null> => {
  try {
    const ajuste = await prisma.appSetting.findUnique({
      where: { key: CLAVE_COMO_PAGAR },
    })
    return ajuste ? esquema.parse(JSON.parse(ajuste.value)) : null
  } catch {
    return null
  }
})
