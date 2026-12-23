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
import { ServiceType } from "@/lib/generated/prisma/enums"
import { serviceTypeLabels } from "@/lib/labels"

import type { FormState } from "./actions"

type Initial = {
  name: string
  type: string
  unit: string | null
  active: boolean
}

export function ServiceForm({
  action,
  initial,
  submitLabel,
  modal = false,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>
  initial?: Initial
  submitLabel: string
  modal?: boolean
}) {
  const [state, formulario, pending] = useFormulario(action, undefined)

  const form = (
    <form {...formulario} className="flex flex-col gap-5">
      <FloatingInput
        id="name"
        name="name"
        label="Nombre del servicio"
        hint="Ej. Energía eléctrica"
        defaultValue={initial?.name}
        autoFocus={modal}
        required
      />

      <div className="grid gap-4 sm:grid-cols-[1.5fr_1fr]">
        <FloatingSelect
          id="type"
          name="type"
          label="Forma de reparto"
          defaultValue={initial?.type ?? ServiceType.FIXED}
        >
          {Object.values(ServiceType).map((type) => (
            <option key={type} value={type}>
              {serviceTypeLabels[type]}
            </option>
          ))}
        </FloatingSelect>

        <FloatingInput
          id="unit"
          name="unit"
          label="Unidad"
          hint="kWh, m³…"
          defaultValue={initial?.unit ?? ""}
        />
      </div>
      <p className="-mt-2 text-xs leading-5 text-muted-foreground">
        La forma de reparto determina cómo se calcula el cargo de cada familia.
      </p>

      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={initial?.active ?? true}
          className="size-4 accent-primary"
        />
        <span>
          <span className="font-medium">Servicio activo</span>
          <span className="ml-1.5 text-xs text-muted-foreground">
            disponible en nuevos períodos
          </span>
        </span>
      </label>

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
            href="/servicios"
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
