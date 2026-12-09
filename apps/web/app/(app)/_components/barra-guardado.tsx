import type { ReactNode } from "react"

import { Button } from "@workspace/ui/components/button"
import {
  IconoCargando,
  IconoCheckCirculo,
} from "@workspace/ui/components/iconos"

/**
 * Barra pegada al pie de las páginas que se editan enteras: dice si hay
 * cambios pendientes y trae Descartar y Guardar. Va dentro del <form>;
 * Guardar es su submit.
 */
export function BarraGuardado({
  hayCambios,
  enviando,
  onDescartar,
  pendiente = "Hay cambios sin guardar",
  etiqueta = "Guardar cambios",
}: {
  hayCambios: boolean
  enviando: boolean
  onDescartar: () => void
  pendiente?: ReactNode
  etiqueta?: string
}) {
  return (
    <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 mt-2 flex flex-col gap-3 rounded-2xl border border-transparent glass-overlay px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:pl-5">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {hayCambios ? (
          <span className="font-medium text-foreground">{pendiente}</span>
        ) : (
          "Sin cambios pendientes."
        )}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button
          type="button"
          variant="outline"
          disabled={!hayCambios || enviando}
          onClick={onDescartar}
        >
          Descartar
        </Button>
        <Button type="submit" disabled={!hayCambios || enviando}>
          {enviando ? (
            <IconoCargando className="motion-safe:animate-spin" />
          ) : (
            <IconoCheckCirculo />
          )}
          {enviando ? "Guardando…" : etiqueta}
        </Button>
      </div>
    </div>
  )
}
