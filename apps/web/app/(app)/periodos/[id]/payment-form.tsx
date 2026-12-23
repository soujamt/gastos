"use client"

import { useEffect, useRef, useState } from "react"

import { Button } from "@workspace/ui/components/button"
import { DialogClose } from "@workspace/ui/components/dialog"
import {
  FloatingInput,
  FloatingSelect,
} from "@workspace/ui/components/floating-field"
import { useFormulario } from "@/hooks/use-formulario"
import { hoyEnLima } from "@/lib/fechas"
import { PaymentMethod } from "@/lib/generated/prisma/enums"
import { paymentMethodLabels } from "@/lib/labels"
import {
  type FamiliaQuePaga,
  type PagoInicial,
  saldosConElPago,
} from "@/lib/pagos"

import type { addPayment, PaymentState } from "../actions"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

/** Registrar o corregir un pago. Va dentro de un diálogo: al guardar, lo cierra. */
export function PaymentForm({
  action,
  families,
  initial,
  submitLabel = "Registrar pago",
}: {
  action: (
    prev: PaymentState,
    formData: FormData
  ) => ReturnType<typeof addPayment>
  families: FamiliaQuePaga[]
  /** El pago que se corrige; sin él, se registra uno nuevo. */
  initial?: PagoInicial
  submitLabel?: string
}) {
  const [state, formulario, pending] = useFormulario(action, undefined)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [familyId, setFamilyId] = useState(
    initial ? String(initial.familyId) : ""
  )
  const [amount, setAmount] = useState(initial?.amount ?? "")

  useEffect(() => {
    if (state?.ok) closeRef.current?.click()
  }, [state])

  const familia = families.find((f) => String(f.id) === familyId)

  return (
    <form {...formulario} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FloatingSelect
          id="familyId"
          name="familyId"
          label="Familia"
          required
          value={familyId}
          onValueChange={(valor) => setFamilyId(String(valor ?? ""))}
        >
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
          min="0.01"
          inputMode="decimal"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <SaldoConElPago
          familia={familia}
          monto={Number(amount) || 0}
          corrige={initial}
          onPagoTodo={(saldo) => setAmount(String(saldo))}
        />
        <FloatingInput
          id="paidAt"
          name="paidAt"
          type="date"
          label="Fecha"
          fixedLabel
          // Hoy en Lima: con toISOString sería el día en UTC, mañana desde las
          // 7 p. m.
          defaultValue={initial?.paidAt ?? hoyEnLima()}
          max={hoyEnLima()}
        />
        <FloatingSelect
          id="method"
          name="method"
          label="Método"
          defaultValue={initial?.method ?? PaymentMethod.CASH}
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
        defaultValue={initial?.note}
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
          {pending ? "Guardando…" : submitLabel}
        </Button>
      </div>
    </form>
  )
}

/**
 * Cuánto debe la familia elegida y cómo queda con el monto escrito, para no
 * tener que buscar su saldo antes de anotar el pago.
 */
function SaldoConElPago({
  familia,
  monto,
  corrige,
  onPagoTodo,
}: {
  familia?: FamiliaQuePaga
  monto: number
  corrige?: PagoInicial
  onPagoTodo: (saldo: number) => void
}) {
  const { sin: saldo, con: quedara } = familia
    ? saldosConElPago(familia, monto, corrige)
    : { sin: 0, con: 0 }
  // En un mes anterior se habla solo de ese mes: puede que deba los siguientes.
  const soloEsteMes = Boolean(familia?.hayOtroMes) && !corrige
  const deEsteMes = soloEsteMes ? " de este mes" : ""

  return (
    <div className="flex min-h-14 items-center justify-between gap-3 rounded-lg bg-muted/55 px-3.5 py-2 text-sm sm:col-span-2">
      <p role="status" className="min-w-0 text-pretty text-muted-foreground">
        {!familia ? (
          "Elige la familia para ver cuánto debe."
        ) : (
          <>
            <span className="font-medium text-foreground tabular-nums">
              {saldo > 0
                ? `${corrige ? "Sin este pago debe" : "Debe"} ${soles.format(saldo)}${deEsteMes}`
                : soloEsteMes
                  ? "Este mes ya está pagado"
                  : saldo < 0
                    ? `Tiene ${soles.format(-saldo)} a favor`
                    : "Está al día"}
            </span>
            {monto > 0 ? (
              <span className="block text-xs tabular-nums">
                {quedara > 0
                  ? `Quedará debiendo ${soles.format(quedara)}${deEsteMes}`
                  : soloEsteMes
                    ? quedara < 0
                      ? `Sobran ${soles.format(Math.min(monto, -quedara))} para los meses siguientes`
                      : "Este mes quedará pagado"
                    : quedara < 0
                      ? `Quedará con ${soles.format(-quedara)} a favor`
                      : "Quedará al día"}
              </span>
            ) : null}
          </>
        )}
      </p>
      {saldo > 0 ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPagoTodo(saldo)}
        >
          Pagó todo
        </Button>
      ) : null}
    </div>
  )
}
