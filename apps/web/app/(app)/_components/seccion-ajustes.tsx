import type { ReactNode } from "react"

import type { Icono } from "@workspace/ui/components/iconos"
import { cn } from "@workspace/ui/lib/utils"

/**
 * Sección de una página de ajustes (como en oti-app): en pantallas grandes,
 * el título y la ayuda a la izquierda y la tarjeta con los controles a la
 * derecha.
 */
export function SeccionAjustes({
  id,
  titulo,
  descripcion,
  icono: IconoSeccion,
  children,
  className,
}: {
  id: string
  titulo: string
  descripcion: string
  icono: Icono
  children: ReactNode
  className?: string
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titulo`}
      className="grid scroll-mt-6 grid-cols-1 gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10"
    >
      <header className="flex items-start gap-3.5 lg:flex-col lg:gap-4">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary-text"
        >
          <IconoSeccion className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id={`${id}-titulo`} className="font-semibold tracking-tight">
            {titulo}
          </h2>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            {descripcion}
          </p>
        </div>
      </header>

      <div
        className={cn(
          "rounded-2xl border border-transparent bg-card px-5 py-5 shadow-surface sm:px-6 sm:py-6",
          className
        )}
      >
        {children}
      </div>
    </section>
  )
}
