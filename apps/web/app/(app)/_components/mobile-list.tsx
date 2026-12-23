import type { ReactNode } from "react"

import { cn } from "@workspace/ui/lib/utils"

/**
 * Lo que se ve de una tabla cuando no cabe: cada fila se vuelve un renglón con
 * lo esencial (quién, cuándo y cuánto), con el monto y los botones siempre a la
 * vista en vez de escondidos tras un desplazamiento horizontal. Los textos bajan
 * de línea en vez de cortarse: un "Pagó S/ 0.00 d…" no dice cuánto falta.
 *
 * Cuál de las dos se muestra lo decide el ancho del panel, no el de la pantalla:
 * en una tablet o con el celular echado, el menú lateral le quita sitio a la
 * tabla. Cada página pone su corte en ambas, donde la suya ya entra completa:
 * `@xl:hidden` en la lista y `hidden @xl:block` en la tabla.
 */
export function MobileList({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <ul className={cn("divide-y divide-border/70", className)}>{children}</ul>
  )
}

export function MobileListItem({
  leading,
  title,
  meta,
  value,
  valueMeta,
  action,
}: {
  leading?: ReactNode
  title: ReactNode
  meta?: ReactNode
  value?: ReactNode
  valueMeta?: ReactNode
  action?: ReactNode
}) {
  return (
    <li className="flex items-center gap-2.5 px-4 py-3 min-[380px]:gap-3">
      {/* En los celulares más angostos ese ancho lo necesita el nombre. */}
      {leading ? (
        <div className="shrink-0 max-[339px]:hidden">{leading}</div>
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-pretty break-words">
          {title}
        </div>
        {meta ? (
          <div className="mt-0.5 text-xs text-pretty break-words text-muted-foreground">
            {meta}
          </div>
        ) : null}
      </div>
      {value || valueMeta ? (
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          {value ? (
            <div className="text-sm font-semibold tabular-nums">{value}</div>
          ) : null}
          {valueMeta ? (
            <div className="text-xs text-muted-foreground">{valueMeta}</div>
          ) : null}
        </div>
      ) : null}
      {action ? <div className="-mr-1.5 shrink-0">{action}</div> : null}
    </li>
  )
}
