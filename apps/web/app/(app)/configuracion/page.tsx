import {
  IconoApariencia,
  IconoInfo,
} from "@workspace/ui/components/iconos"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import { PageHeader } from "../_components/page-header"
import { AppearanceSettings } from "./appearance-settings"
import { requireAdminPage } from "@/lib/viewer"

export default async function ConfiguracionPage() {
  await requireAdminPage()

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        title="Configuración"
        description="Elige cómo se ve GastosFam en este dispositivo."
        eyebrow="Personalización"
      />

      <Card>
        <CardHeader className="flex-row items-start gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary-text">
            <IconoApariencia className="size-5" />
          </span>
          <div>
            <CardTitle className="text-base">Apariencia</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Estas preferencias se guardan en este dispositivo.
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <AppearanceSettings />
        </CardContent>
      </Card>

      <div className="flex items-start gap-3 rounded-2xl border border-transparent bg-card p-5 text-sm shadow-surface">
        <IconoInfo className="mt-0.5 size-5 shrink-0 text-primary-text" />
        <div>
          <p className="font-medium">Un solo color de marca</p>
          <p className="mt-1 leading-6 text-muted-foreground">
            El verde de GastosFam se usa en botones, indicadores y avisos, igual
            en modo claro y oscuro.
          </p>
        </div>
      </div>
    </div>
  )
}
