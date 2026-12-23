"use client"

import { Fragment, type ReactNode, useActionState, useState } from "react"

import { Button } from "@workspace/ui/components/button"
import { FloatingInput } from "@workspace/ui/components/floating-field"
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
import { type Foto, type LugarDeFoto, lugarDeFamilia } from "@/lib/fotos"
import { computeShares, restoKwh } from "@/lib/prorrateo"

import type { ElectricityState, saveElectricity } from "../actions"
import { FotoMedicion } from "./foto-medicion"
import { campoTabla, etiquetaCampo, filaTarjeta } from "./tarjetas-movil"

type FamilyRow = { id: number; name: string; hasSubmeter: boolean }

type ReadingState = Record<number, { previous: string; current: string }>

export type ElectricityInitial = {
  totalAmount: string
  /** Los kWh que cobra el recibo. */
  billedKwh: string
  issueDate: string
  meterPrev: string
  meterCurr: string
  readingDate: string
  /** Consumo del medidor principal cuando no hay lecturas para calcularlo. */
  totalMeterKwh: string
  readings: ReadingState
}

function num(value: string) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})
const plural = new Intl.PluralRules("es")
const listFormat = new Intl.ListFormat("es", {
  style: "long",
  type: "conjunction",
})
const fechaLarga = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  // Las fechas de lectura son días del calendario (ver lib/fechas.ts).
  timeZone: "UTC",
})

type PreviousReading = { label: string; current: number }
/** La última lectura del medidor principal, con su fecha si se anotó. */
export type PreviousMeter = PreviousReading & { date: string | null }

/** Las fotos del mes, por lo que muestra cada una. */
export type FotosDelMes = Partial<Record<LugarDeFoto, Foto>>

/** Días entre dos fechas "AAAA-MM-DD". */
function diasEntre(desde: string, hasta: string) {
  return Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000)
}

/**
 * Explica qué pasa si la lectura anterior no es la lectura actual del mes
 * previo: si es menor, esos kWh ya se cobraron el mes pasado; si es mayor,
 * nadie los paga a esa familia y terminan en la familia resto. Sin familia, es
 * el medidor principal: esos kWh no se reparten entre nadie.
 */
function continuityWarning(
  gap: number,
  last: PreviousReading,
  familyName?: string,
  restoName?: string
) {
  const kwh = Math.abs(gap)
  const one = plural.select(kwh) === "one"
  const reference = `No coincide con la lectura actual de ${last.label} (${last.current})`
  if (gap < 0) {
    return `${reference}: ${one ? "se cobraría" : "se cobrarían"} ${kwh} kWh dos veces.`
  }
  const quedaria = `${reference}: ${one ? "quedaría" : "quedarían"} ${kwh} kWh`
  if (!familyName) return `${quedaria} sin repartir.`
  const payer = restoName
    ? `; ${one ? "lo pagaría" : "los pagaría"} ${restoName}`
    : ""
  return `${quedaria} sin cobrar a ${familyName}${payer}.`
}

/** Aviso de que una lectura anterior no cuadra, con el atajo para corregirla. */
function AvisoLectura({
  children,
  valor,
  onUsar,
}: {
  children: ReactNode
  valor: number
  onUsar: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm whitespace-normal text-amber-900 dark:text-amber-200">
      <span className="min-w-0 flex-1">{children}</span>
      <Button type="button" variant="outline" size="xs" onClick={onUsar}>
        Usar {valor}
      </Button>
    </div>
  )
}

export function ElectricityForm({
  action,
  periodId,
  serviceId,
  families,
  initial,
  fotos,
  previousReadings = {},
  previousMeter = null,
  prefilledFrom = [],
  checkContinuity = false,
}: {
  action: (
    prev: ElectricityState,
    formData: FormData
  ) => ReturnType<typeof saveElectricity>
  periodId: number
  serviceId: number
  families: FamilyRow[]
  initial: ElectricityInitial
  fotos: FotosDelMes
  /** familyId -> lectura actual del último mes con lectura de esa familia. */
  previousReadings?: Record<number, PreviousReading>
  /** Lectura actual del medidor principal en el mes previo. */
  previousMeter?: PreviousMeter | null
  /** Meses de los que se precargó la lectura anterior. */
  prefilledFrom?: string[]
  /** Avisar si la lectura anterior no cuadra con el mes previo (períodos abiertos). */
  checkContinuity?: boolean
}) {
  const [state, formAction, pending] = useActionState(action, undefined)

  const submetered = families.filter((f) => f.hasSubmeter)
  const resto = families.find((f) => !f.hasSubmeter)

  const [totalAmount, setTotalAmount] = useState(initial.totalAmount)
  const [billedKwh, setBilledKwh] = useState(initial.billedKwh)
  const [meterPrev, setMeterPrev] = useState(initial.meterPrev)
  const [meterCurr, setMeterCurr] = useState(initial.meterCurr)
  // Sin fecha anotada, la del día en que se tomó la foto del medidor.
  const [readingDate, setReadingDate] = useState(
    initial.readingDate || fotos.principal?.fecha || ""
  )
  const [totalMeterKwh, setTotalMeterKwh] = useState(initial.totalMeterKwh)
  const [readings, setReadings] = useState<ReadingState>(initial.readings)

  function setReading(
    id: number,
    field: "previous" | "current",
    value: string
  ) {
    setReadings((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? { previous: "", current: "" }), [field]: value },
    }))
  }

  /** El control de una foto. La de un medidor, además, dice cuándo se leyó. */
  function foto(lugar: LugarDeFoto, titulo: string, enTabla = false) {
    return (
      <FotoMedicion
        periodId={periodId}
        serviceId={serviceId}
        lugar={lugar}
        titulo={titulo}
        foto={fotos[lugar]}
        onFecha={
          lugar === "recibo"
            ? undefined
            : (fecha) => setReadingDate((anotada) => anotada || fecha)
        }
        enTabla={enTabla}
      />
    )
  }

  // Con las dos lecturas del medidor principal el consumo sale solo. Sin ellas
  // se escribe a mano: es lo que tienen los meses anteriores.
  const meterDiff =
    meterPrev.trim() !== "" && meterCurr.trim() !== ""
      ? num(meterCurr) - num(meterPrev)
      : null
  const meterKwh =
    meterDiff === null ? num(totalMeterKwh) : Math.max(0, meterDiff)
  const meterGap =
    checkContinuity && previousMeter && meterPrev.trim() !== ""
      ? num(meterPrev) - previousMeter.current
      : 0
  const dias =
    previousMeter?.date && readingDate
      ? diasEntre(previousMeter.date, readingDate)
      : null

  const submeteredKwh = submetered.reduce((sum, f) => {
    const r = readings[f.id] ?? { previous: "", current: "" }
    return sum + Math.max(0, num(r.current) - num(r.previous))
  }, 0)

  const restoConsumption = resto ? restoKwh(meterKwh, submeteredKwh) : 0

  const shareInput = [
    ...submetered.map((f) => {
      const r = readings[f.id] ?? { previous: "", current: "" }
      return { id: f.id, kwh: Math.max(0, num(r.current) - num(r.previous)) }
    }),
    ...(resto ? [{ id: resto.id, kwh: restoConsumption }] : []),
  ]

  const { totalKwh, shares } = computeShares(num(totalAmount), shareInput)
  const shareById = new Map(shares.map((s) => [s.id, s]))
  const restoShare = resto ? shareById.get(resto.id) : undefined
  const restoPct = restoShare ? (restoShare.percentage * 100).toFixed(1) : "0.0"
  const nameById = new Map(families.map((f) => [f.id, f.name]))

  // Los montos se redondean a soles enteros, así que lo repartido puede diferir
  // unos céntimos del recibo. Se muestra en vez de esconderlo.
  const repartido = shares.reduce((sum, s) => sum + s.amount, 0)
  const roundingDiff = num(totalAmount)
    ? Number((repartido - num(totalAmount)).toFixed(2))
    : 0

  // El recibo no cobra lo mismo que marcó el medidor: la empresa lo lee otro
  // día. La diferencia se muestra para notar un recibo raro o un dato mal
  // escrito.
  const reciboKwh = num(billedKwh)
  const diferencia = reciboKwh - meterKwh

  return (
    <form
      action={formAction}
      className="flex flex-col gap-6 rounded-2xl border border-transparent glass p-5 sm:p-6"
    >
      <input type="hidden" name="serviceId" value={serviceId} />

      <section aria-labelledby="titulo-recibo" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="titulo-recibo" className="text-sm font-medium">
            Recibo
          </h2>
          {foto("recibo", "Recibo de luz")}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FloatingInput
            id="totalAmount"
            name="totalAmount"
            type="number"
            label="Recibo total (S/)"
            step="0.01"
            min="0"
            inputMode="decimal"
            required
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
          />
          <FloatingInput
            id="billedKwh"
            name="billedKwh"
            type="number"
            label="kWh que cobra el recibo"
            min="0"
            inputMode="numeric"
            value={billedKwh}
            onChange={(e) => setBilledKwh(e.target.value)}
          />
          <FloatingInput
            id="issueDate"
            name="issueDate"
            type="date"
            label="Fecha del recibo"
            fixedLabel
            defaultValue={initial.issueDate}
          />
        </div>
      </section>

      <section
        aria-labelledby="titulo-principal"
        className="flex flex-col gap-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="titulo-principal" className="text-sm font-medium">
              Medidor principal
            </h2>
            <p className="mt-0.5 text-xs text-pretty text-muted-foreground">
              El que comparten todas las familias. Con sus dos lecturas, el
              consumo se calcula solo.
            </p>
          </div>
          {foto("principal", "Medidor principal")}
        </div>
        <div className="grid grid-cols-1 gap-x-3 gap-y-4 min-[340px]:grid-cols-2 sm:gap-x-4 lg:grid-cols-4">
          <FloatingInput
            id="meterPrev"
            name="meterPrev"
            type="number"
            label="Lectura anterior"
            min="0"
            inputMode="numeric"
            value={meterPrev}
            onChange={(e) => setMeterPrev(e.target.value)}
            boxClassName="min-w-0"
          />
          <FloatingInput
            id="meterCurr"
            name="meterCurr"
            type="number"
            label="Lectura actual"
            min="0"
            inputMode="numeric"
            value={meterCurr}
            onChange={(e) => setMeterCurr(e.target.value)}
            error={
              meterDiff !== null && meterDiff < 0
                ? "Es menor que la anterior"
                : undefined
            }
            boxClassName="min-w-0"
          />
          <FloatingInput
            id="readingDate"
            name="readingDate"
            type="date"
            label="Fecha de lectura"
            fixedLabel
            value={readingDate}
            onChange={(e) => setReadingDate(e.target.value)}
            // En media fila de un celular angosto la fecha sale cortada.
            boxClassName="min-w-0 min-[340px]:max-[379px]:col-span-2"
          />
          <FloatingInput
            id="totalMeterKwh"
            name="totalMeterKwh"
            type="number"
            label="Consumo (kWh)"
            min="0"
            inputMode="numeric"
            readOnly={meterDiff !== null}
            value={meterDiff !== null ? String(meterKwh) : totalMeterKwh}
            onChange={(e) => setTotalMeterKwh(e.target.value)}
            boxClassName="min-w-0 min-[340px]:max-[379px]:col-span-2"
          />
        </div>
        {meterGap !== 0 && previousMeter ? (
          <AvisoLectura
            valor={previousMeter.current}
            onUsar={() => setMeterPrev(String(previousMeter.current))}
          >
            {continuityWarning(meterGap, previousMeter)}
          </AvisoLectura>
        ) : null}
        {dias !== null && previousMeter?.date ? (
          dias > 0 ? (
            <p className="text-xs text-muted-foreground">
              {dias} {dias === 1 ? "día" : "días"} desde la lectura anterior,
              del {fechaLarga.format(new Date(previousMeter.date))}.
            </p>
          ) : (
            <p className="text-xs text-amber-800 dark:text-amber-300">
              La fecha de lectura debería ser posterior a la anterior, del{" "}
              {fechaLarga.format(new Date(previousMeter.date))}.
            </p>
          )
        ) : null}
      </section>

      {prefilledFrom.length > 0 ? (
        <p className="-mb-3 text-xs text-muted-foreground">
          La lectura anterior se tomó de la lectura actual de{" "}
          {listFormat.format(prefilledFrom)}.
        </p>
      ) : null}

      {/* Debajo de sm cada familia es una tarjeta (ver tarjetas-movil.ts). */}
      <div className="overflow-hidden rounded-xl border">
        <Table className="max-sm:block">
          <TableHeader className="max-sm:hidden">
            <TableRow>
              <TableHead>Familia</TableHead>
              <TableHead className="w-28">Lect. anterior</TableHead>
              <TableHead className="w-28">Lect. actual</TableHead>
              <TableHead className="w-14">Foto</TableHead>
              <TableHead className="w-20 text-right">kWh</TableHead>
              <TableHead className="w-16 text-right">%</TableHead>
              <TableHead className="w-28 text-right">A pagar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="max-sm:block">
            {submetered.map((fam) => {
              const r = readings[fam.id] ?? { previous: "", current: "" }
              const share = shareById.get(fam.id)
              const last = previousReadings[fam.id]
              const typed = r.previous.trim() === "" ? null : Number(r.previous)
              const gap =
                checkContinuity &&
                last &&
                typed !== null &&
                Number.isFinite(typed)
                  ? typed - last.current
                  : 0
              const kwh = share?.kwh ?? 0
              const pct = share ? (share.percentage * 100).toFixed(1) : "0.0"
              return (
                <Fragment key={fam.id}>
                  <TableRow
                    className={cn(filaTarjeta, gap !== 0 && "border-b-0")}
                  >
                    <TableCell className="font-medium max-sm:p-0">
                      {fam.name}
                      <span className="block text-xs font-normal text-muted-foreground tabular-nums sm:hidden">
                        {kwh} kWh · {pct}%
                      </span>
                    </TableCell>
                    <TableCell className="max-sm:order-2 max-sm:p-0">
                      <label
                        htmlFor={`prev_${fam.id}`}
                        className={etiquetaCampo}
                      >
                        Lectura anterior
                        <span className="sr-only"> de {fam.name}</span>
                      </label>
                      <Input
                        id={`prev_${fam.id}`}
                        name={`prev_${fam.id}`}
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={r.previous}
                        onChange={(e) =>
                          setReading(fam.id, "previous", e.target.value)
                        }
                        className={campoTabla}
                      />
                    </TableCell>
                    <TableCell className="max-sm:order-3 max-sm:p-0">
                      <label
                        htmlFor={`curr_${fam.id}`}
                        className={etiquetaCampo}
                      >
                        Lectura actual
                        <span className="sr-only"> de {fam.name}</span>
                      </label>
                      <Input
                        id={`curr_${fam.id}`}
                        name={`curr_${fam.id}`}
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={r.current}
                        onChange={(e) =>
                          setReading(fam.id, "current", e.target.value)
                        }
                        className={campoTabla}
                      />
                    </TableCell>
                    <TableCell className="max-sm:order-4 max-sm:col-span-2 max-sm:p-0">
                      {foto(
                        lugarDeFamilia(fam.id),
                        `Medidor de ${fam.name}`,
                        true
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums max-sm:hidden">
                      {kwh}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums max-sm:hidden">
                      {pct}%
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums max-sm:order-1 max-sm:p-0">
                      {soles.format(share?.amount ?? 0)}
                    </TableCell>
                  </TableRow>
                  {gap !== 0 && last ? (
                    <TableRow className="hover:bg-transparent max-sm:block">
                      <TableCell
                        colSpan={7}
                        className="pt-0 max-sm:block max-sm:pb-4"
                      >
                        <AvisoLectura
                          valor={last.current}
                          onUsar={() =>
                            setReading(fam.id, "previous", String(last.current))
                          }
                        >
                          {continuityWarning(gap, last, fam.name, resto?.name)}
                        </AvisoLectura>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              )
            })}

            {resto ? (
              <TableRow className={cn(filaTarjeta, "bg-muted/30")}>
                <TableCell className="font-medium max-sm:p-0">
                  {resto.name}
                  <span className="ml-2 text-xs text-muted-foreground">
                    (resto)
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground tabular-nums sm:hidden">
                    {restoConsumption} kWh · {restoPct}% · lo que queda del
                    medidor
                  </span>
                </TableCell>
                <TableCell
                  className="text-xs text-muted-foreground max-sm:hidden"
                  colSpan={3}
                >
                  Consumo restante del medidor
                </TableCell>
                <TableCell className="text-right tabular-nums max-sm:hidden">
                  {restoConsumption}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums max-sm:hidden">
                  {restoPct}%
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums max-sm:order-1 max-sm:p-0">
                  {soles.format(shareById.get(resto.id)?.amount ?? 0)}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl bg-muted/55 px-4 py-3 text-sm text-muted-foreground">
        <span>
          Total kWh:{" "}
          <span className="font-semibold text-foreground">{totalKwh}</span>
        </span>
        <span>
          Suma repartida:{" "}
          <span className="font-semibold text-foreground">
            {soles.format(repartido)}
          </span>
        </span>
        {roundingDiff !== 0 ? (
          <span>
            Ajuste por redondeo:{" "}
            <span className="font-semibold text-foreground">
              {roundingDiff > 0 ? "+" : "−"}
              {soles.format(Math.abs(roundingDiff))}
            </span>
          </span>
        ) : null}
        {reciboKwh > 0 ? (
          <span>
            Recibo:{" "}
            <span className="font-semibold text-foreground">
              {reciboKwh} kWh
            </span>
            {meterKwh > 0
              ? diferencia === 0
                ? ", igual que tu medidor"
                : `, ${Math.abs(diferencia)} ${diferencia > 0 ? "más" : "menos"} que tu medidor`
              : ""}
            {num(totalAmount) > 0 ? (
              <>
                , a{" "}
                <span className="font-semibold text-foreground">
                  {soles.format(num(totalAmount) / reciboKwh)}
                </span>{" "}
                por kWh
              </>
            ) : null}
          </span>
        ) : null}
      </div>

      {resto && meterKwh > 0 && submeteredKwh > meterKwh ? (
        <p className="rounded-xl bg-amber-500/10 px-3.5 py-3 text-sm text-pretty text-amber-900 dark:text-amber-200">
          Los medidores de las familias suman {submeteredKwh} kWh, más que los{" "}
          {meterKwh} del medidor principal: {resto.name} quedaría en 0. Revisa
          las lecturas.
        </p>
      ) : null}

      {resto && !meterKwh ? (
        <p className="text-sm text-muted-foreground">
          Ingresa las lecturas del medidor principal, o su consumo, para
          calcular lo que le toca a {nameById.get(resto.id)}.
        </p>
      ) : null}

      {state?.error ? (
        <p
          className="rounded-xl bg-destructive/8 px-3.5 py-3 text-sm text-destructive"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex justify-end border-t pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Calcular y guardar cargos"}
        </Button>
      </div>
    </form>
  )
}
