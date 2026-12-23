"use client"

import { useRef, useState } from "react"
import {
  IconoEditar,
  IconoEliminar,
  IconoMensajeCobro,
  IconoOpciones,
} from "@workspace/ui/components/iconos"

import { buttonVariants } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"

import type { FamiliaQuePaga, PagoInicial } from "@/lib/pagos"

import { deletePayment, updatePayment } from "../periodos/actions"
import { PaymentForm } from "../periodos/[id]/payment-form"
import { ConfirmDelete, DeleteButton } from "./delete-button"
import { FormDialog } from "./form-dialog"

const AVISO_ELIMINAR =
  "El pago se quitará del historial y el saldo de la familia se recalculará."

/**
 * Lo que se puede hacer con un pago ya registrado: enviar su constancia,
 * corregirlo o eliminarlo. En la tabla van los tres a la vista; en el celular
 * no caben junto al monto y se juntan en un menú.
 */
export function AccionesPago({
  id,
  familia,
  periodo,
  pago,
  familias,
  constancia,
  compacto = false,
}: {
  id: number
  familia: string
  periodo: string
  pago: PagoInicial
  familias: FamiliaQuePaga[]
  /** Enlace de WhatsApp con la constancia. */
  constancia?: string
  compacto?: boolean
}) {
  const [abierto, setAbierto] = useState<"editar" | "eliminar" | null>(null)
  const menuRef = useRef<HTMLButtonElement>(null)
  const eliminarRef = useRef<HTMLFormElement>(null)

  const edicion = {
    title: "Editar pago",
    description: `Corrige el pago de ${familia} en ${periodo}.`,
    label: `Editar el pago de ${familia}`,
    mode: "edit",
    children: (
      <PaymentForm
        action={updatePayment.bind(null, id)}
        families={familias}
        initial={pago}
        submitLabel="Guardar cambios"
      />
    ),
  } as const
  const campoId = <input type="hidden" name="id" value={id} />

  if (!compacto) {
    return (
      <div className="flex items-center justify-end gap-0.5">
        {constancia ? (
          <a
            href={constancia}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Enviar la constancia de pago a ${familia} por WhatsApp`}
            title="Enviar constancia por WhatsApp"
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-sm" }),
              "text-muted-foreground"
            )}
          >
            <IconoMensajeCobro />
          </a>
        ) : null}
        <FormDialog {...edicion} />
        <form action={deletePayment}>
          {campoId}
          <DeleteButton confirmText={AVISO_ELIMINAR} />
        </form>
      </div>
    )
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={menuRef}
          aria-label={`Opciones del pago de ${familia}`}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon-sm" }),
            "text-muted-foreground"
          )}
        >
          <IconoOpciones />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {constancia ? (
            <DropdownMenuLinkItem
              href={constancia}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11"
            >
              <IconoMensajeCobro />
              Enviar constancia
            </DropdownMenuLinkItem>
          ) : null}
          <DropdownMenuItem
            className="h-11"
            onClick={() => setAbierto("editar")}
          >
            <IconoEditar />
            Editar pago
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            className="h-11"
            onClick={() => setAbierto("eliminar")}
          >
            <IconoEliminar />
            Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <FormDialog
        {...edicion}
        open={abierto === "editar"}
        onOpenChange={(abrir) => setAbierto(abrir ? "editar" : null)}
        finalFocus={menuRef}
      />
      <form ref={eliminarRef} action={deletePayment}>
        {campoId}
      </form>
      <ConfirmDelete
        confirmText={AVISO_ELIMINAR}
        open={abierto === "eliminar"}
        onOpenChange={(abrir) => setAbierto(abrir ? "eliminar" : null)}
        finalFocus={menuRef}
        onConfirm={() => eliminarRef.current?.requestSubmit()}
      />
    </>
  )
}
