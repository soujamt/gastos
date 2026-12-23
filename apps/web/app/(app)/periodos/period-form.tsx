"use client"

import Link from "next/link"

import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { DialogClose } from "@workspace/ui/components/dialog"
import {
  FloatingInput,
  FloatingSelect,
} from "@workspace/ui/components/floating-field"
import { useFormulario } from "@/hooks/use-formulario"
import { mesEnLima } from "@/lib/fechas"
import { PeriodStatus } from "@/lib/generated/prisma/enums"
import { monthLabels, periodStatusLabels } from "@/lib/labels"
import type { CarryOverPreview } from "@/lib/periods"

import type { FormState } from "./actions"

type Initial = {
  year: number
  month: number
  days: number
  status: string
  /** "AAAA-MM-DD", o vacío si no se puso. */
  dueDate: string
}

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})
const listFormat = new Intl.ListFormat("es", {
  style: "long",
  type: "conjunction",
})

export function PeriodForm({
  action,
  initial,
  submitLabel,
  modal = false,
  carryOver,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>
  initial?: Initial
  submitLabel: string
  modal?: boolean
  /** Al crear: lo que se traerá del último período (null si no hay ninguno). */
  carryOver?: CarryOverPreview | null
}) {
  const [state, formulario, pending] = useFormulario(action, undefined)
  // El mes en curso en Lima: el mismo en el servidor (UTC) y en el navegador.
  const now = mesEnLima()

  const form = (
    <form {...formulario} className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-4">
        <FloatingSelect
          id="month"
          name="month"
          label="Mes"
          defaultValue={initial?.month ?? now.month}
          autoFocus={modal}
        >
          {monthLabels.map((label, index) => (
            <option key={label} value={index + 1}>
              {label}
            </option>
          ))}
        </FloatingSelect>
        <FloatingInput
          id="year"
          name="year"
          type="number"
          label="Año"
          min={2000}
          max={2100}
          defaultValue={initial?.year ?? now.year}
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FloatingInput
          id="days"
          name="days"
          type="number"
          label="Días facturados"
          min={1}
          max={31}
          defaultValue={initial?.days ?? 30}
        />
        <FloatingSelect
          id="status"
          name="status"
          label="Estado"
          defaultValue={initial?.status ?? PeriodStatus.OPEN}
        >
          {Object.values(PeriodStatus).map((status) => (
            <option key={status} value={status}>
              {periodStatusLabels[status]}
            </option>
          ))}
        </FloatingSelect>
        <FloatingInput
          id="dueDate"
          name="dueDate"
          type="date"
          label="Fecha límite de pago (opcional)"
          fixedLabel
          defaultValue={initial?.dueDate}
          boxClassName="col-span-2"
        />
      </div>

      {carryOver ? (
        <div className="rounded-xl border border-primary/30 bg-primary/8 p-3.5">
          <p className="text-sm font-medium">
            Se trae del período anterior ({carryOver.label})
          </p>
          <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-xs leading-5 text-muted-foreground">
            {carryOver.readings ? (
              <li>La lectura anterior de cada submedidor.</li>
            ) : null}
            <li>
              {carryOver.pending > 0
                ? `${soles.format(carryOver.pending)} de saldo pendiente, como deuda anterior de cada familia.`
                : "El saldo de cada familia (hoy no hay nada pendiente)."}
            </li>
            {carryOver.services.length > 0 ? (
              <li>
                Los montos de {listFormat.format(carryOver.services)}: ajústalos
                si cambió el recibo.
              </li>
            ) : null}
          </ul>
        </div>
      ) : (
        <div className="rounded-xl border border-primary/30 bg-primary/8 p-3.5">
          <p className="text-sm font-medium">Consejo</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Ciérralo cuando los consumos y cargos estén completos: quedan fijos
            hasta que lo reabras. Los pagos se siguen registrando igual.
          </p>
        </div>
      )}

      {state?.error ? (
        <p
          className="rounded-xl bg-destructive/8 px-3.5 py-3 text-sm text-destructive"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}

      <div className="mt-1 flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
        {modal ? (
          <DialogClose render={<Button type="button" variant="outline" />}>
            Cancelar
          </DialogClose>
        ) : (
          <Link
            href="/periodos"
            className={buttonVariants({ variant: "outline" })}
          >
            Cancelar
          </Link>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
        </Button>
      </div>
    </form>
  )

  return modal ? (
    form
  ) : (
    <Card className="max-w-xl">
      <CardContent>{form}</CardContent>
    </Card>
  )
}
