import { PeriodStatus } from "@/lib/generated/prisma/enums"
import { prisma } from "@/lib/prisma"

/**
 * El candado de un mes cerrado: sus lecturas, fotos, cargos y deuda anterior no
 * cambian hasta reabrirlo. Los pagos quedan fuera a propósito, porque llegan
 * después de cerrar.
 *
 * Devuelve por qué no se puede cambiar, o null si está abierto. Toda acción que
 * escriba en un mes la consulta: que la pantalla no muestre el botón no basta,
 * puede haber otra pestaña abierta desde antes de cerrarlo.
 */
export async function motivoDeCierre(periodId: number): Promise<string | null> {
  const periodo = await prisma.period.findUnique({
    where: { id: periodId },
    select: { label: true, status: true },
  })
  if (!periodo) return "Ese período ya no existe. Recarga la página."
  return periodo.status === PeriodStatus.CLOSED
    ? `${periodo.label} está cerrado. Reábrelo para hacer cambios.`
    : null
}
