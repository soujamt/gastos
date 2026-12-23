import type { Metadata } from "next"
import {
  IconoDescargar,
  IconoReportes,
  IconoRespaldo,
} from "@workspace/ui/components/iconos"

import { buttonVariants } from "@workspace/ui/components/button"
import { ZONA_HORARIA } from "@/lib/fechas"
import { prisma } from "@/lib/prisma"
import { ultimoRespaldo } from "@/lib/respaldo"
import { requireAdminPage } from "@/lib/viewer"

import { PageHeader } from "../_components/page-header"
import { SeccionAjustes } from "../_components/seccion-ajustes"
import { DescargarRespaldo } from "./descargar-respaldo"

export const metadata: Metadata = { title: "Respaldo" }

const fechaYHora = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: ZONA_HORARIA,
})
const megas = new Intl.NumberFormat("es-PE", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
})
const cantidad = (n: number, uno: string, varios: string) =>
  `${n} ${n === 1 ? uno : varios}`

export default async function RespaldoPage() {
  await requireAdminPage()

  const [ultimo, meses, pagos, fotos] = await Promise.all([
    ultimoRespaldo(),
    prisma.period.count(),
    prisma.payment.count(),
    prisma.photo.aggregate({ _count: true, _sum: { size: true } }),
  ])
  const peso = (fotos._sum.size ?? 0) / 1024 / 1024

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Respaldo"
        description="Una copia de todo lo registrado, para guardarla fuera del sistema."
        eyebrow="Protección"
      />
      <div className="flex flex-col divide-y [&>*]:py-8 [&>*:first-child]:pt-0">
        <SeccionAjustes
          id="respaldo-completo"
          titulo="Respaldo completo"
          descripcion="Si algo le pasa al sistema, con este archivo se vuelve a armar igual."
          icono={IconoRespaldo}
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">
                {ultimo
                  ? `Último: ${fechaYHora.format(ultimo)}`
                  : "Todavía no has descargado ninguno"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Trae {cantidad(meses, "mes", "meses")},{" "}
                {cantidad(pagos, "pago", "pagos")} y{" "}
                {cantidad(fotos._count, "foto", "fotos")}
                {fotos._count > 0 ? ` (${megas.format(peso)} MB)` : ""}.
              </p>
            </div>
            <DescargarRespaldo ultimo={ultimo?.getTime() ?? null} />
          </div>
          <p className="rounded-xl bg-muted/55 px-4 py-3 text-sm text-pretty text-muted-foreground">
            Guárdalo en un lugar privado, fuera de este equipo: tu Drive o una
            memoria USB. Tiene los datos de las familias, pero no las
            contraseñas.
          </p>
        </SeccionAjustes>

        <SeccionAjustes
          id="excel"
          titulo="Excel"
          descripcion="Los mismos datos en una hoja de cálculo, para revisarlos o hacer tus cuentas."
          icono={IconoReportes}
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-pretty text-muted-foreground">
            Cuatro hojas: resumen por familia y mes, recibos, lecturas y pagos.
          </p>
          <a
            href="/api/respaldo/excel"
            className={buttonVariants({
              variant: "outline",
              className: "shrink-0",
            })}
          >
            <IconoDescargar className="size-4" />
            Descargar Excel
          </a>
        </SeccionAjustes>
      </div>
    </div>
  )
}
