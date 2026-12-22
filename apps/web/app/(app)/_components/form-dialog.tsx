"use client"

import type { ReactNode, RefObject } from "react"
import { IconoAgregar, IconoEditar } from "@workspace/ui/components/iconos"

import { buttonVariants } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogBackdrop,
  DialogBody,
  DialogCloseButton,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import { cn } from "@workspace/ui/lib/utils"

export function FormDialog({
  title,
  description,
  children,
  mode = "create",
  label,
  className,
  open,
  onOpenChange,
  finalFocus,
}: {
  title: string
  description: string
  children: ReactNode
  mode?: "create" | "edit" | "custom"
  label: string
  className?: string
  /** Abierto desde fuera (un menú, por ejemplo): no pone su propio botón. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Dónde queda el foco al cerrar, si no hay botón propio al que volver. */
  finalFocus?: RefObject<HTMLElement | null>
}) {
  const Icon = mode === "create" ? IconoAgregar : IconoEditar

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open === undefined ? (
        <DialogTrigger
          aria-label={mode === "edit" ? label : undefined}
          className={cn(
            buttonVariants({
              variant:
                mode === "edit"
                  ? "ghost"
                  : mode === "custom"
                    ? "outline"
                    : "default",
              size: mode === "edit" ? "icon-sm" : "sm",
            }),
            mode === "edit" && "text-muted-foreground",
            className
          )}
        >
          <Icon className="size-4" />
          {mode === "edit" ? <span className="sr-only">{label}</span> : label}
        </DialogTrigger>
      ) : null}
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup finalFocus={finalFocus}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
            <DialogCloseButton />
          </DialogHeader>
          <DialogBody>{children}</DialogBody>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}
