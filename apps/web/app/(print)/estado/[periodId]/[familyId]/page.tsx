import Link from "next/link"
import { notFound } from "next/navigation"
import {
  IconoFlechaIzquierda,
  IconoMensajeCobro,
} from "@workspace/ui/components/iconos"

import { Button, buttonVariants } from "@workspace/ui/components/button"
import { marcarEnvio } from "@/app/(app)/periodos/envios"
import { EnviarEstado } from "@/components/enviar-estado"
import { rutaEstadoPublico } from "@/lib/enlace-estado"
import { cargarEstadoDeCuenta } from "@/lib/estado-de-cuenta"
import { envioDe } from "@/lib/envios"
import { ZONA_HORARIA } from "@/lib/fechas"
import { origenDeLaPeticion } from "@/lib/origen"
import { prisma } from "@/lib/prisma"
import { getViewer } from "@/lib/viewer"
import { enlaceWhatsApp, mensajeEstadoDeCuenta } from "@/lib/whatsapp"

import { CopiarEnlace } from "../../../_components/copiar"
import { DocumentoEstado } from "../../../_components/documento-estado"
import { PrintButton } from "../../../_components/print-button"

export default async function EstadoDeCuentaPage({
  params,
}: {
  params: Promise<{ periodId: string; familyId: string }>
}) {
  const { periodId: rawPeriod, familyId: rawFamily } = await params
  const periodId = Number(rawPeriod)
  const familyId = Number(rawFamily)
  if (!Number.isInteger(periodId) || !Number.isInteger(familyId)) notFound()

  // Una familia solo puede abrir su propio estado de cuenta.
  const { familyScope, isAdmin } = await getViewer()
  if (familyScope !== null && familyScope !== familyId) notFound()

  const estado = await cargarEstadoDeCuenta(periodId, familyId)
  if (!estado) notFound()

  // Administración puede mandarlo a la familia: como imagen, o con un enlace de
  // solo lectura que se abre sin contraseña.
  const enlace = isAdmin
    ? `${await origenDeLaPeticion()}${rutaEstadoPublico(periodId, familyId)}`
    : null
  const cuenta = isAdmin
    ? await prisma.statement.findUnique({
        where: { periodId_familyId: { periodId, familyId } },
        select: {
          chargesTotal: true,
          sentAt: true,
          sentCharges: true,
        },
      })
    : null

  return (
    <div className="flex flex-col gap-6">
      {/* La barra de acciones no se imprime: solo el documento va al papel. */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={isAdmin ? `/periodos/${periodId}` : "/"}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <IconoFlechaIzquierda className="size-4" />
          Volver
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {enlace ? (
            <>
              <CopiarEnlace
                enlace={enlace}
                alCopiar={marcarEnvio.bind(null, periodId, familyId, true)}
              />
              <EnviarEstado
                periodId={periodId}
                familyId={familyId}
                familia={estado.family.name}
                mensajeHref={enlaceWhatsApp(
                  mensajeEstadoDeCuenta({
                    familia: estado.family.name,
                    periodo: estado.period.label,
                    cargos: estado.chargesTotal,
                    deudaAnterior: estado.carriedDebt,
                    pagado: estado.paymentsTotal,
                    pagadoDespues: estado.pagadoDespues,
                    saldo: estado.balance,
                    esElUltimoMes: estado.esElUltimoMes,
                    pago: {
                      limite: estado.period.dueDate,
                      comoPagar: estado.comoPagar,
                    },
                    enlace,
                  })
                )}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <IconoMensajeCobro className="size-4" />
                Enviar por WhatsApp
              </EnviarEstado>
            </>
          ) : null}
          <PrintButton />
        </div>
        {cuenta ? (
          <MarcaDeEnvio
            cuenta={{ ...cuenta, balance: estado.balance }}
            alMarcar={marcarEnvio.bind(null, periodId, familyId)}
          />
        ) : null}
      </div>

      <DocumentoEstado estado={estado} />
    </div>
  )
}

const diaYHora = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
  timeZone: ZONA_HORARIA,
})

/**
 * Si ya se le mandó a la familia. La app lo anota sola al abrir WhatsApp o
 * copiar el enlace, sin saber si de verdad salió: por eso se puede corregir.
 */
function MarcaDeEnvio({
  cuenta,
  alMarcar,
}: {
  cuenta: Parameters<typeof envioDe>[0]
  alMarcar: (enviado: boolean) => Promise<void>
}) {
  const el = cuenta.sentAt
  return (
    <form
      action={alMarcar.bind(null, !el)}
      className="flex w-full flex-wrap items-center justify-end gap-x-2 text-xs text-muted-foreground"
    >
      <span>
        {el
          ? `Enviado el ${diaYHora.format(el)}`
          : "Todavía no se lo has enviado"}
        {envioDe(cuenta) === "cambio" ? (
          <span className="text-amber-700 dark:text-amber-400">
            {" · "}
            Sus cargos cambiaron después: vuelve a enviarlo
          </span>
        ) : null}
      </span>
      <Button type="submit" variant="ghost" size="xs">
        {el ? "Quitar la marca" : "Marcar como enviado"}
      </Button>
    </form>
  )
}
