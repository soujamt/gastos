import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { leerTokenEstado } from "@/lib/enlace-estado"
import { cargarEstadoDeCuenta } from "@/lib/estado-de-cuenta"

import { DocumentoEstado } from "../../_components/documento-estado"
import { PrintButton } from "../../_components/print-button"

/**
 * Estado de cuenta público: el enlace que administración manda por WhatsApp.
 * Se abre sin sesión; la firma del token es lo que autoriza (ver
 * lib/enlace-estado.ts) y solo muestra ese mes de esa familia.
 */

type Props = { params: Promise<{ token: string }> }

async function estadoDelEnlace(token: string) {
  const ids = leerTokenEstado(token)
  return ids ? cargarEstadoDeCuenta(ids.periodId, ids.familyId) : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const estado = await estadoDelEnlace((await params).token)
  return {
    // Sin montos ni nombre: es lo que muestra la vista previa del chat.
    title: estado
      ? `Estado de cuenta · ${estado.period.label}`
      : "Enlace no válido",
    robots: { index: false, follow: false },
  }
}

export default async function EstadoPublicoPage({ params }: Props) {
  const { token } = await params
  const estado = await estadoDelEnlace(token)
  if (!estado) notFound()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-pretty text-muted-foreground">
          Solo lectura · se actualiza cuando se registra un pago.
        </p>
        <PrintButton />
      </div>

      <DocumentoEstado estado={estado} rutaFotos={`/e/${token}/foto`} />
    </div>
  )
}
