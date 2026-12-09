import type { ReactNode } from "react"

import { cn } from "@workspace/ui/lib/utils"

import { BrandLogo } from "@/components/brand-logo"

/**
 * Pantalla suelta, sin la barra lateral, para avisar fuera de la app: página
 * que no existe, enlace que ya no vale o un error al cargar. La marca arriba
 * da contexto a quien llega desde un enlace compartido por WhatsApp.
 */
export function PantallaAviso({
  etiqueta,
  titulo,
  children,
  acciones,
  className,
}: {
  etiqueta: string
  titulo: string
  children: ReactNode
  acciones?: ReactNode
  className?: string
}) {
  return (
    <main
      className={cn(
        "flex min-h-svh flex-col items-center justify-center gap-10 px-5 py-12 text-center",
        className
      )}
    >
      <div className="flex items-center gap-2.5">
        <BrandLogo size={36} />
        <span className="text-sm font-semibold tracking-[-0.01em]">
          GastosFam
        </span>
      </div>
      <div className="flex max-w-md flex-col items-center">
        <p className="text-[11px] font-bold tracking-[0.13em] text-primary-text uppercase">
          {etiqueta}
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-[-0.035em] text-balance sm:text-[1.75rem]">
          {titulo}
        </h1>
        <div className="mt-3 text-sm leading-6 text-pretty text-muted-foreground">
          {children}
        </div>
        {acciones ? (
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            {acciones}
          </div>
        ) : null}
      </div>
    </main>
  )
}
