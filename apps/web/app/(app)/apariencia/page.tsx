import type { Metadata } from "next"

import { leerColorSistema } from "@/lib/apariencia"
import { getViewer } from "@/lib/viewer"

import { PageHeader } from "../_components/page-header"
import { AparienciaForm } from "./apariencia-form"

export const metadata: Metadata = { title: "Apariencia" }

export default async function AparienciaPage() {
  const { isAdmin } = await getViewer()
  const colorSistema = await leerColorSistema()

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Apariencia"
        description={
          isAdmin
            ? "El modo de color de tu cuenta y el color principal del sistema."
            : "El modo de color de tu cuenta: claro u oscuro."
        }
        eyebrow="Personalización"
      />
      {/* key: al guardar, el formulario se vuelve a montar desde el color nuevo. */}
      <AparienciaForm
        key={colorSistema}
        colorGuardado={colorSistema}
        puedeEditar={isAdmin}
      />
    </div>
  )
}
