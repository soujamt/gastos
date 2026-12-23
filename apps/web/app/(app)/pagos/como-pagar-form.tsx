"use client"

import { useEffect, useRef } from "react"

import { Button } from "@workspace/ui/components/button"
import { DialogClose } from "@workspace/ui/components/dialog"
import { FloatingInput } from "@workspace/ui/components/floating-field"
import { useFormulario } from "@/hooks/use-formulario"
import { celularLegible, type ComoPagar } from "@/lib/medios-de-pago"

import { guardarComoPagar } from "./actions"

/** Cómo pagan las familias. Va dentro de un diálogo: al guardar, lo cierra. */
export function ComoPagarForm({ initial }: { initial: ComoPagar | null }) {
  const [state, formulario, pending] = useFormulario(
    guardarComoPagar,
    undefined
  )
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (state?.ok) closeRef.current?.click()
  }, [state])

  return (
    <form {...formulario} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FloatingInput
          id="yape"
          name="yape"
          type="tel"
          label="Celular de Yape"
          hint="987 654 321"
          autoComplete="off"
          defaultValue={initial ? celularLegible(initial.yape) : ""}
        />
        <FloatingInput
          id="plin"
          name="plin"
          type="tel"
          label="Celular de Plin"
          hint="987 654 321"
          autoComplete="off"
          defaultValue={initial ? celularLegible(initial.plin) : ""}
        />
        <FloatingInput
          id="titular"
          name="titular"
          label="A nombre de"
          hint="Como aparece al pagar"
          autoComplete="off"
          maxLength={80}
          defaultValue={initial?.titular}
          boxClassName="sm:col-span-2"
        />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="efectivo"
          defaultChecked={initial?.efectivo}
          className="size-4 accent-primary"
        />
        <span className="font-medium">También en efectivo</span>
      </label>
      <p className="text-xs leading-5 text-pretty text-muted-foreground">
        Sale en lo que envías por WhatsApp y en el estado de cuenta de las
        familias con saldo pendiente. Deja vacío lo que no uses.
      </p>

      {state?.error ? (
        <p
          className="rounded-xl bg-destructive/8 px-3.5 py-3 text-sm text-destructive"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
        <DialogClose
          ref={closeRef}
          render={<Button type="button" variant="outline" />}
        >
          Cancelar
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  )
}
