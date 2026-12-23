"use client"

import { useState, type MouseEvent } from "react"

import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import { IconoCerrar, IconoMenu } from "@workspace/ui/components/iconos"

import { BarraLateral, type Cuenta } from "./barra-lateral"

/**
 * En el celular la barra lateral es un cajón que entra desde su borde. Se
 * cierra al tocar cualquier enlace de adentro: el destino ya es la respuesta.
 */
export function MobileNavigation({
  isAdmin,
  counts,
  cuenta,
}: {
  isAdmin: boolean
  counts?: Record<string, number>
  cuenta: Cuenta
}) {
  const [open, setOpen] = useState(false)

  function closeOnLink(event: MouseEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("a")) setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label="Abrir el menú"
        className="-ml-1 flex size-10 items-center justify-center rounded-full glass-control transition-[background-color,box-shadow] outline-none hover:bg-[var(--glass-lens)] focus-visible:ring-2 focus-visible:ring-ring md:hidden"
      >
        <IconoMenu className="size-5" />
      </DialogTrigger>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup
          vidrio={false}
          className="top-0 left-0 h-dvh max-h-dvh w-auto max-w-[calc(100vw-3rem)] translate-x-0 translate-y-0 rounded-none border-0 text-neutral-100 duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:-translate-x-full data-ending-style:translate-y-0 data-ending-style:scale-100 data-ending-style:opacity-100 data-ending-style:duration-200 data-starting-style:-translate-x-full data-starting-style:translate-y-0 data-starting-style:scale-100 data-starting-style:opacity-100"
        >
          <DialogTitle className="sr-only">Navegación</DialogTitle>
          <div className="h-full" onClick={closeOnLink}>
            <BarraLateral
              isAdmin={isAdmin}
              counts={counts}
              cuenta={cuenta}
              accion={
                <DialogClose
                  aria-label="Cerrar el menú"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition-colors outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-sidebar-ring/70"
                >
                  <IconoCerrar className="size-5" />
                </DialogClose>
              }
            />
          </div>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}
