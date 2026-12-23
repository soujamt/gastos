import Link from "next/link"
import { notFound } from "next/navigation"
import {
  IconoFlechaIzquierda,
  IconoMensajeCobro,
} from "@workspace/ui/components/iconos"

import { buttonVariants } from "@workspace/ui/components/button"
import { rutaEstadoPublico } from "@/lib/enlace-estado"
import { cargarEstadoDeCuenta } from "@/lib/estado-de-cuenta"
import { origenDeLaPeticion } from "@/lib/origen"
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

  // Administración puede mandarlo a la familia: enlace de solo lectura que se
  // abre sin contraseña, solo o dentro de un mensaje de WhatsApp.
  const enlace = isAdmin
    ? `${await origenDeLaPeticion()}${rutaEstadoPublico(periodId, familyId)}`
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
              <CopiarEnlace enlace={enlace} />
              <a
                href={enlaceWhatsApp(
                  mensajeEstadoDeCuenta({
                    familia: estado.family.name,
                    periodo: estado.period.label,
                    cargos: estado.chargesTotal,
                    deudaAnterior: estado.carriedDebt,
                    pagado: estado.paymentsTotal,
                    saldo: estado.balance,
                    pago: {
                      limite: estado.period.dueDate,
                      comoPagar: estado.comoPagar,
                    },
                    enlace,
                  })
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <IconoMensajeCobro className="size-4" />
                Enviar por WhatsApp
              </a>
            </>
          ) : null}
          <PrintButton />
        </div>
      </div>

      <DocumentoEstado estado={estado} />
    </div>
  )
}
