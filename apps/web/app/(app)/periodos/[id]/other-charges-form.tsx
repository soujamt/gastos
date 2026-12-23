"use client"

import { useEffect, useId, useState } from "react"

import { Button } from "@workspace/ui/components/button"
import { FloatingInput } from "@workspace/ui/components/floating-field"
import { IconoCheck } from "@workspace/ui/components/iconos"
import { Input } from "@workspace/ui/components/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { cn } from "@workspace/ui/lib/utils"
import { useFormulario } from "@/hooks/use-formulario"
import { quienesReparten, splitEqually } from "@/lib/prorrateo"

import type { OtherChargesState, saveOtherCharges } from "../actions"
import { Aclaracion } from "./aclaracion"
import {
  campoTabla,
  etiquetaCampo,
  filaTarjeta,
  soloLectura,
} from "./tarjetas-movil"

type FamilyRow = {
  id: number
  name: string
  active: boolean
  /** Los servicios que ya tiene cargados en el mes. */
  charges: { serviceId: number }[]
}
type ServiceRow = { id: number; name: string; type: string; active: boolean }

export type OtherChargesInitial = {
  /** familyId -> deuda anterior */
  debts: Record<number, string>
  /** `${serviceId}_${familyId}` -> monto (servicios con monto por familia) */
  charges: Record<string, string>
  /** serviceId -> total a dividir (servicios en partes iguales) */
  equalTotals: Record<number, string>
}

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

function num(value: string) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

/** Se puede aplicar a todas solo un número de cero para arriba: vacío no. */
function montoValido(value: string) {
  if (value.trim() === "") return false
  const n = Number(value)
  return Number.isFinite(n) && n >= 0
}

/** Lo último que se aplicó a todas, para avisarlo y poder deshacerlo. */
type Aplicado = {
  serviceId: number
  monto: string
  /** Valores de esa columna antes de aplicar (`${serviceId}_${familyId}`). */
  antes: Record<string, string | undefined>
}

export function OtherChargesForm({
  action,
  families,
  services,
  initial,
  cerrado,
}: {
  action: (
    prev: OtherChargesState,
    formData: FormData
  ) => ReturnType<typeof saveOtherCharges>
  families: FamilyRow[]
  services: ServiceRow[]
  initial: OtherChargesInitial
  /** El mes está cerrado: todo se ve y nada se cambia. */
  cerrado: boolean
}) {
  const [state, formulario, pending] = useFormulario(action, undefined)

  const perFamily = services.filter((s) => s.type !== "EQUAL")
  const paraTodas = perFamily.filter((s) => s.active)
  const equal = services.filter((s) => s.type === "EQUAL")

  const [debts, setDebts] = useState<Record<number, string>>(initial.debts)
  const [charges, setCharges] = useState<Record<string, string>>(
    initial.charges
  )
  const [equalTotals, setEqualTotals] = useState<Record<number, string>>(
    initial.equalTotals
  )
  const idMismoMonto = useId()
  // Valor del atajo "aplicar a todas", por servicio.
  const [fill, setFill] = useState<Record<number, string>>({})
  const [aplicado, setAplicado] = useState<Aplicado | null>(null)
  // Columna recién llenada (o devuelta): se ilumina un momento en la tabla.
  const [resaltado, setResaltado] = useState<{ serviceId: number } | null>(null)

  useEffect(() => {
    if (!resaltado) return
    const t = window.setTimeout(() => setResaltado(null), 900)
    return () => window.clearTimeout(t)
  }, [resaltado])

  function applyToAll(serviceId: number) {
    const value = fill[serviceId] ?? ""
    if (!montoValido(value)) return
    // Aplicar otra vez al mismo servicio, sin tocar la columna a mano entre
    // medias, conserva los valores de antes de la primera vez: Deshacer vuelve
    // a lo que había y no a la aplicación anterior.
    let antes: Aplicado["antes"] = {}
    if (aplicado?.serviceId === serviceId) {
      antes = aplicado.antes
    } else {
      for (const fam of quienesReparten(families, serviceId)) {
        const key = `${serviceId}_${fam.id}`
        antes[key] = charges[key]
      }
    }
    setCharges((prev) => {
      const next = { ...prev }
      for (const key of Object.keys(antes)) next[key] = value
      return next
    })
    setAplicado({ serviceId, monto: value, antes })
    setResaltado({ serviceId })
  }

  function deshacer() {
    if (!aplicado) return
    const { serviceId, antes } = aplicado
    setCharges((prev) => {
      const next = { ...prev }
      for (const [key, value] of Object.entries(antes)) {
        if (value === undefined) delete next[key]
        else next[key] = value
      }
      return next
    })
    setAplicado(null)
    setResaltado({ serviceId })
    // El botón desaparece: el foco vuelve al monto de ese servicio.
    document.getElementById(`fill_${serviceId}`)?.focus()
  }

  const servicioAplicado = aplicado
    ? perFamily.find((s) => s.id === aplicado.serviceId)
    : undefined
  const aLasFamilias = (cuantas: number) =>
    cuantas === 1 ? "a la familia" : `a las ${cuantas} familias`
  const activas = families.filter((f) => f.active).length

  // Reparto en vivo de los servicios en partes iguales.
  const equalShares = new Map<string, number>()
  for (const svc of equal) {
    const total = num(equalTotals[svc.id] ?? "")
    if (total <= 0) continue
    for (const share of splitEqually(
      total,
      quienesReparten(families, svc.id).map((f) => f.id)
    )) {
      equalShares.set(`${svc.id}_${share.id}`, share.amount)
    }
  }

  return (
    <form
      {...formulario}
      onSubmit={(evento) => {
        // Al guardar ya no hay nada que deshacer ni que recordar.
        setAplicado(null)
        formulario.onSubmit(evento)
      }}
      className="flex flex-col gap-5 rounded-2xl border border-transparent glass p-5 sm:p-6"
    >
      {equal.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/[0.06] p-4">
          <div>
            <p className="text-sm font-medium">
              Total a dividir en partes iguales
            </p>
            {cerrado ? null : (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Ingresa el monto del recibo y se reparte entre las {activas}{" "}
                familias, sin perder céntimos.
              </p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {equal.map((s) => (
              <FloatingInput
                key={s.id}
                id={`equal_${s.id}`}
                name={`equal_${s.id}`}
                type="number"
                label={`${s.name} · total (S/)`}
                hint="0.00"
                step="0.01"
                min="0"
                inputMode="decimal"
                readOnly={cerrado}
                value={equalTotals[s.id] ?? ""}
                onChange={(e) =>
                  setEqualTotals((prev) => ({
                    ...prev,
                    [s.id]: e.target.value,
                  }))
                }
              />
            ))}
          </div>
        </div>
      ) : null}

      {paraTodas.length > 0 && !cerrado ? (
        <div
          role="group"
          aria-labelledby={idMismoMonto}
          className="rounded-xl border bg-muted/40 p-4"
        >
          <p id={idMismoMonto} className="text-sm font-medium">
            Mismo monto para todas las familias
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Escribe cuánto paga cada familia y aplícalo {aLasFamilias(activas)}{" "}
            de una vez. Después puedes ajustar alguna antes de guardar.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {paraTodas.map((s) => {
              const valor = fill[s.id] ?? ""
              return (
                <div key={s.id}>
                  <label
                    htmlFor={`fill_${s.id}`}
                    className="mb-1.5 block text-xs font-medium text-muted-foreground"
                  >
                    {s.name} por familia
                    <span className="sr-only"> (en soles)</span>
                  </label>
                  {/* Monto y botón en una sola pieza, a la altura de los campos
                      de la tabla. Enter aplica en vez de guardar el formulario. */}
                  <div className="flex h-11 items-center rounded-lg border border-input bg-field pr-[3px] pl-3.5 shadow-xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25 sm:h-10 dark:bg-input/30">
                    <span
                      aria-hidden="true"
                      className="text-base text-muted-foreground sm:text-sm"
                    >
                      S/
                    </span>
                    <input
                      id={`fill_${s.id}`}
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={valor}
                      onChange={(e) =>
                        setFill((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return
                        e.preventDefault()
                        applyToAll(s.id)
                      }}
                      className="h-full w-full min-w-0 flex-1 [appearance:textfield] bg-transparent px-2 text-base tabular-nums outline-none placeholder:text-muted-foreground/75 sm:text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!montoValido(valor)}
                      onClick={() => applyToAll(s.id)}
                      className="h-9 rounded-[calc(var(--radius)-0.25rem)] px-3 sm:h-8"
                    >
                      Aplicar a todas
                      <span className="sr-only"> las familias: {s.name}</span>
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
          <p
            role="status"
            className={cn("text-xs text-muted-foreground", aplicado && "mt-3")}
          >
            {aplicado && servicioAplicado ? (
              <>
                <IconoCheck
                  aria-hidden="true"
                  className="mr-1 inline size-3.5 align-[-2px] text-emerald-600 dark:text-emerald-400"
                />
                {servicioAplicado.name}: {soles.format(num(aplicado.monto))}{" "}
                aplicado {aLasFamilias(Object.keys(aplicado.antes).length)}.
                Falta guardar.{" "}
                <button
                  type="button"
                  onClick={deshacer}
                  className="rounded-sm font-medium text-primary-text underline-offset-4 outline-none hover:underline focus-visible:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Deshacer
                </button>
              </>
            ) : null}
          </p>
        </div>
      ) : null}

      {/* Si no cabe, cada familia es una tarjeta (ver tarjetas-movil.ts). */}
      <div className="@container overflow-hidden rounded-xl border">
        <Table className="@max-2xl:block">
          <TableHeader className="@max-2xl:hidden">
            <TableRow>
              <TableHead>Familia</TableHead>
              <TableHead className="w-36">Deuda anterior</TableHead>
              {perFamily.map((s) => (
                <TableHead key={s.id} className="w-36">
                  {s.name} (S/)
                  {s.active ? null : <Aclaracion>inactivo</Aclaracion>}
                </TableHead>
              ))}
              {equal.map((s) => (
                <TableHead key={s.id} className="w-32 text-right">
                  {s.name}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="@max-2xl:block">
            {families.map((fam) => (
              <TableRow key={fam.id} className={filaTarjeta}>
                <TableCell className="font-medium @max-2xl:col-span-2 @max-2xl:p-0">
                  {fam.name}
                  {fam.active ? null : <Aclaracion>inactiva</Aclaracion>}
                </TableCell>
                <TableCell className="@max-2xl:p-0">
                  <label htmlFor={`debt_${fam.id}`} className={etiquetaCampo}>
                    Deuda anterior
                    <span className="sr-only"> de {fam.name}</span>
                  </label>
                  <Input
                    id={`debt_${fam.id}`}
                    name={`debt_${fam.id}`}
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    readOnly={cerrado}
                    value={debts[fam.id] ?? ""}
                    onChange={(e) =>
                      setDebts((prev) => ({
                        ...prev,
                        [fam.id]: e.target.value,
                      }))
                    }
                    className={cn(campoTabla, soloLectura)}
                  />
                  {/* La que mostraba: así se sabe si aquí la cambiaron. */}
                  <input
                    type="hidden"
                    name={`debt_antes_${fam.id}`}
                    value={initial.debts[fam.id] ?? ""}
                  />
                </TableCell>
                {perFamily.map((s) => {
                  const key = `${s.id}_${fam.id}`
                  return (
                    <TableCell key={s.id} className="@max-2xl:p-0">
                      <label
                        htmlFor={`charge_${key}`}
                        className={etiquetaCampo}
                      >
                        {s.name} (S/)
                        {s.active ? null : <Aclaracion>inactivo</Aclaracion>}
                        <span className="sr-only"> de {fam.name}</span>
                      </label>
                      <Input
                        id={`charge_${key}`}
                        name={`charge_${key}`}
                        type="number"
                        step="0.01"
                        min="0"
                        inputMode="decimal"
                        placeholder="0.00"
                        readOnly={cerrado}
                        value={charges[key] ?? ""}
                        onChange={(e) => {
                          setCharges((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                          // Así Deshacer no pisa este cambio hecho a mano.
                          if (aplicado?.serviceId === s.id) setAplicado(null)
                        }}
                        className={cn(
                          campoTabla,
                          soloLectura,
                          "transition-[color,background-color,border-color,box-shadow] duration-700 ease-out",
                          resaltado?.serviceId === s.id &&
                            "border-primary/60 bg-primary/10 duration-150 dark:bg-primary/15"
                        )}
                      />
                    </TableCell>
                  )
                })}
                {equal.map((s) => (
                  <TableCell
                    key={s.id}
                    className="text-right font-medium tabular-nums @max-2xl:p-0 @max-2xl:text-left"
                  >
                    <span className={etiquetaCampo}>{s.name}</span>
                    {soles.format(equalShares.get(`${s.id}_${fam.id}`) ?? 0)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {cerrado ? null : (
        <p className="text-xs text-muted-foreground">
          La deuda anterior es lo que la familia arrastra de meses previos. Deja
          un monto vacío o en 0 para no cobrar ese servicio en este período.
          {equal.length > 0
            ? " Las columnas en partes iguales se calculan solas a partir del total."
            : ""}
        </p>
      )}

      {state?.error ? (
        <p
          className="rounded-xl bg-destructive/8 px-3.5 py-3 text-sm text-destructive"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}
      {cerrado ? null : (
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : "Guardar cargos y deuda"}
          </Button>
        </div>
      )}
    </form>
  )
}
