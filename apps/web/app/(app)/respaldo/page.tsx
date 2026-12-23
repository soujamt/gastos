import type { Metadata } from "next"
import {
  IconoDescargar,
  IconoLista,
  IconoReportes,
  IconoRespaldo,
} from "@workspace/ui/components/iconos"

import { buttonVariants } from "@workspace/ui/components/button"
import { ZONA_HORARIA } from "@/lib/fechas"
import { pesoLegible } from "@/lib/fotos"
import { prisma } from "@/lib/prisma"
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
const cantidad = (n: number, uno: string, varios: string) =>
  `${n} ${n === 1 ? uno : varios}`

/** "12 meses, 63 pagos y 8 fotos" */
const contenido = (de: { periods: number; payments: number; photos: number }) =>
  `${cantidad(de.periods, "mes", "meses")}, ${cantidad(de.payments, "pago", "pagos")} y ${cantidad(de.photos, "foto", "fotos")}`

export default async function RespaldoPage() {
  await requireAdminPage()

  const [registro, periods, payments, photos] = await Promise.all([
    prisma.backup.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.period.count(),
    prisma.payment.count(),
    prisma.photo.count(),
  ])
  const ultimo = registro[0]?.createdAt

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
                El de hoy trae {contenido({ periods, payments, photos })}.
              </p>
            </div>
            <DescargarRespaldo ultimo={ultimo?.getTime() ?? null} />
          </div>
          <p className="rounded-xl bg-muted/55 px-4 py-3 text-sm text-pretty text-muted-foreground">
            Guárdalo en tu equipo, en una carpeta privada: tiene los datos de
            las familias, pero no las contraseñas. Aquí no queda ninguna copia,
            solo la anotación en el registro.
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

        <SeccionAjustes
          id="registro"
          titulo="Registro de respaldos"
          descripcion="Los que ya descargaste, para saber cuál es cada archivo y qué traía."
          icono={IconoLista}
        >
          {registro.length > 0 ? (
            <ul className="@container divide-y text-sm">
              {registro.map(({ id, createdAt, fileName, size, ...trajo }) => (
                <li
                  key={id}
                  className="flex flex-col gap-x-6 gap-y-0.5 py-3 first:pt-0 last:pb-0 @lg:flex-row @lg:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {fechaYHora.format(createdAt)}
                    </p>
                    <p className="break-words text-muted-foreground">
                      {fileName}
                    </p>
                  </div>
                  <p className="text-muted-foreground @lg:shrink-0 @lg:text-right">
                    {contenido(trajo)}
                    <span className="@lg:hidden"> · </span>
                    <span className="@lg:block">{pesoLegible(size)}</span>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Cuando descargues el primero, quedará anotado aquí.
            </p>
          )}
        </SeccionAjustes>
      </div>
    </div>
  )
}
