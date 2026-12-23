import { ServiceType } from "@/lib/generated/prisma/enums"
import { prisma } from "@/lib/prisma"

/**
 * Las familias que aparecen en un mes, con los servicios que ya tienen
 * cargados: las activas y, aunque se hayan desactivado, las que tienen en él un
 * cargo o una deuda. Quién entra en cada reparto lo dice `quienesReparten`
 * (lib/prorrateo.ts).
 */
export function familiasDelMes(periodId: number) {
  return prisma.family.findMany({
    where: {
      OR: [
        { active: true },
        { charges: { some: { periodId } } },
        { statements: { some: { periodId, carriedDebt: { not: 0 } } } },
      ],
    },
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      hasSubmeter: true,
      active: true,
      charges: { where: { periodId }, select: { serviceId: true } },
    },
  })
}

/**
 * Los servicios sin medidor (agua, internet) de un mes: los activos y, como con
 * las familias, los que ya tienen algún cargo en él.
 */
export function otrosServiciosDelMes(periodId: number) {
  return prisma.service.findMany({
    where: {
      type: { not: ServiceType.METERED },
      OR: [{ active: true }, { charges: { some: { periodId } } }],
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, type: true, active: true },
  })
}
