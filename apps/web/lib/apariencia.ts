import { cache } from "react"

import { prisma } from "@/lib/prisma"
import { COLOR_PREDETERMINADO, esColorValido } from "@/lib/paletas"

export const CLAVE_COLOR_SISTEMA = "color-sistema"

/**
 * El color del sistema guardado (clave de paleta o #rrggbb). Si la tabla aún
 * no existe (falta aplicar la migración) o la base no responde, vuelve el
 * predeterminado: la app se sigue viendo con su color de siempre.
 */
export const leerColorSistema = cache(async (): Promise<string> => {
  try {
    const ajuste = await prisma.appSetting.findUnique({
      where: { key: CLAVE_COLOR_SISTEMA },
    })
    return ajuste && esColorValido(ajuste.value)
      ? ajuste.value
      : COLOR_PREDETERMINADO
  } catch {
    return COLOR_PREDETERMINADO
  }
})
