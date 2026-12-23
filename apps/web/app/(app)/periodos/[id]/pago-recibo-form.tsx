"use client"

import { useEffect, useRef } from "react"

import { Button } from "@workspace/ui/components/button"
import { DialogClose } from "@workspace/ui/components/dialog"
import { FloatingInput } from "@workspace/ui/components/floating-field"
import { useFormulario } from "@/hooks/use-formulario"
import { hoyEnLima } from "@/lib/fechas"

import { anotarPagoDelRecibo } from "../pago-recibo"

/** Qué día se le pagó el recibo a la empresa. Va dentro de un diálogo. */
export function PagoReciboForm({
  billId,
  pagadoEl,
}: {
  billId: number
  /** "AAAA-MM-DD", o vacío si falta pagarlo. */
  pagadoEl: string
}) {
  const [state, formulario, pending] = useFormulario(
    anotarPagoDelRecibo.bind(null, billId),
    undefined
  )
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (state?.ok) closeRef.current?.click()
  }, [state])

  return (
    <form {...formulario} className="flex flex-col gap-5">
      <FloatingInput
        id="recibo-pagado"
        name="paidAt"
        type="date"
        label="Día en que lo pagaste"
        fixedLabel
        required
        max={hoyEnLima()}
        defaultValue={pagadoEl || hoyEnLima()}
      />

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
        {/* Enter usa el primer botón de envío: tiene que ser Guardar, no este. */}
        {pagadoEl ? (
          <Button
            type="submit"
            name="quitar"
            value="1"
            formNoValidate
            variant="ghost"
            disabled={pending}
            className="order-first text-destructive sm:mr-auto"
          >
            Quitar el pago
          </Button>
        ) : null}
      </div>
    </form>
  )
}
