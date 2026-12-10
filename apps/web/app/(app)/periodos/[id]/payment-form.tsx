"use client"

import { useActionState, useEffect, useRef } from "react"

import { Button } from "@workspace/ui/components/button"
import { DialogClose } from "@workspace/ui/components/dialog"
import {
  FloatingInput,
  FloatingSelect,
} from "@workspace/ui/components/floating-field"
import { hoyEnLima } from "@/lib/fechas"
import { PaymentMethod } from "@/lib/generated/prisma/enums"
import { paymentMethodLabels } from "@/lib/labels"

import type { addPayment, PaymentState } from "../actions"

export function PaymentForm({
  action,
  families,
  modal = false,
}: {
  action: (
    prev: PaymentState,
    formData: FormData
  ) => ReturnType<typeof addPayment>
  families: { id: number; name: string }[]
  modal?: boolean
}) {
  const [state, formAction, pending] = useActionState(action, undefined)
  const formRef = useRef<HTMLFormElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  // Hoy en Lima: con toISOString sería el día en UTC, mañana desde las 7 p. m.
  const today = hoyEnLima()

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset()
      if (modal) closeRef.current?.click()
    }
  }, [modal, state])

  return (
    <form
      ref={formRef}
      action={formAction}
      className={
        modal
          ? "flex flex-col gap-5"
          : "flex flex-col gap-4 rounded-2xl border border-transparent glass p-5"
      }
    >
      <div
        className={
          modal
            ? "grid gap-4 sm:grid-cols-2"
            : "grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        }
      >
        <FloatingSelect id="familyId" name="familyId" label="Familia" required>
          {families.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </FloatingSelect>
        <FloatingInput
          id="amount"
          name="amount"
          type="number"
          label="Monto (S/)"
          hint="0.00"
          step="0.01"
          min="0"
          inputMode="decimal"
          required
        />
        <FloatingInput
          id="paidAt"
          name="paidAt"
          type="date"
          label="Fecha"
          fixedLabel
          defaultValue={today}
        />
        <FloatingSelect
          id="method"
          name="method"
          label="Método"
          defaultValue={PaymentMethod.CASH}
        >
          {Object.values(PaymentMethod).map((m) => (
            <option key={m} value={m}>
              {paymentMethodLabels[m]}
            </option>
          ))}
        </FloatingSelect>
      </div>
      <FloatingInput
        id="note"
        name="note"
        label="Nota (opcional)"
        hint="Referencia, observación…"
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
        {modal ? (
          <DialogClose
            ref={closeRef}
            render={<Button type="button" variant="outline" />}
          >
            Cancelar
          </DialogClose>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Registrar pago"}
        </Button>
      </div>
    </form>
  )
}
