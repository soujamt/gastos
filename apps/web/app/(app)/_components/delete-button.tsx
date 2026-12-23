"use client"

import { type ReactNode, type RefObject, useRef } from "react"
import { IconoAlerta, IconoEliminar } from "@workspace/ui/components/iconos"

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

const AVISO =
  "Esta acción no se puede deshacer y el registro dejará de estar disponible."

/** Botón de eliminar de una fila: confirma y envía el formulario que lo rodea. */
export function DeleteButton({
  title,
  confirmText,
  impedido,
}: {
  title?: string
  confirmText?: string
  impedido?: boolean
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)

  return (
    <ConfirmDelete
      title={title}
      confirmText={confirmText}
      impedido={impedido}
      onConfirm={() => triggerRef.current?.closest("form")?.requestSubmit()}
    >
      <AlertDialogTrigger
        ref={triggerRef}
        type="button"
        aria-label="Eliminar"
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon-sm" }),
          "text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        )}
      >
        <IconoEliminar />
      </AlertDialogTrigger>
    </ConfirmDelete>
  )
}

/**
 * La confirmación de eliminar. Con un disparador adentro (DeleteButton) o
 * abierta desde fuera con `open`, por ejemplo desde un menú.
 */
export function ConfirmDelete({
  title = "¿Eliminar registro?",
  confirmText = AVISO,
  impedido = false,
  onConfirm,
  open,
  onOpenChange,
  finalFocus,
  children,
}: {
  title?: string
  confirmText?: string
  /** No se puede eliminar: el texto dice por qué y solo queda cerrar. */
  impedido?: boolean
  onConfirm: () => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Dónde queda el foco al cancelar, si no hay disparador al que volver. */
  finalFocus?: RefObject<HTMLElement | null>
  children?: ReactNode
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {children}
      <AlertDialogPortal>
        <AlertDialogBackdrop />
        <AlertDialogPopup finalFocus={finalFocus}>
          <div className="flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <IconoAlerta className="size-5" />
          </div>
          <AlertDialogTitle className="mt-4 text-lg font-semibold tracking-[-0.02em]">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="mt-2 text-sm leading-6 text-muted-foreground">
            {confirmText}
          </AlertDialogDescription>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialogClose
              render={<Button variant="outline" type="button" />}
            >
              {impedido ? "Entendido" : "Cancelar"}
            </AlertDialogClose>
            {impedido ? null : (
              <AlertDialogClose
                render={
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={onConfirm}
                  />
                }
              >
                Sí, eliminar
              </AlertDialogClose>
            )}
          </div>
        </AlertDialogPopup>
      </AlertDialogPortal>
    </AlertDialog>
  )
}
