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
    <div className="sticky bottom-0 z-10 -mx-4 mt-2 flex flex-col gap-3 border-t bg-background/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:-mx-8 lg:px-8 [@media(prefers-reduced-transparency:reduce)]:bg-background">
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
