"use client"

import { Fragment, type ReactNode, useState } from "react"
import { flushSync } from "react-dom"

import { Button } from "@workspace/ui/components/button"
import { FloatingInput } from "@workspace/ui/components/floating-field"
import {
  IconoCandado,
  IconoCandadoAbierto,
} from "@workspace/ui/components/iconos"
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
import { type Foto, type LugarDeFoto, lugarDeFamilia } from "@/lib/fotos"
import type { LecturaPrevia } from "@/lib/lecturas"
import { computeShares, consumos } from "@/lib/prorrateo"
import type { MesQueSigue } from "@/lib/reparto-de-luz"

import type { ElectricityState, saveElectricity } from "../actions"
import { Aclaracion } from "./aclaracion"
import { FotoMedicion } from "./foto-medicion"
import {
  campoTabla,
  etiquetaCampo,
  filaTarjeta,
  sinFlechas,
  soloLectura,
} from "./tarjetas-movil"

type FamilyRow = { id: number; name: string; active: boolean }
type FamiliaConMedidor = FamilyRow & {
  /** Se agregó con el mes ya calculado: entra solo si se anota su lectura. */
  opcional: boolean
}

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

/** La última lectura del medidor principal, con su fecha si se anotó. */
type PreviousMeter = LecturaPrevia & { date: string | null }

/** De qué medidor es una lectura: el de una familia o el que comparten. */
type Medidor = number | "principal"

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
  last: LecturaPrevia,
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

/**
 * El candado de una lectura anterior. Cerrado, sigue a la última del mes previo
 * y no se escribe; se abre para corregirla (cambiaron el medidor, por ejemplo)
 * y, al cerrarlo, vuelve a ser la del mes previo.
 */
function CandadoLectura({
  de,
  previa,
  corregida,
  onAlternar,
  className,
}: {
  de: string
  previa: LecturaPrevia
  corregida: boolean
  onAlternar: () => void
  className?: string
}) {
  const Icono = corregida ? IconoCandadoAbierto : IconoCandado
  const accion = corregida
    ? `Volver a la lectura de ${previa.label} (${previa.current})`
    : "Corregir la lectura anterior"
  return (
    <button
      type="button"
      onClick={onAlternar}
      aria-label={`${accion}: ${de}`}
      title={accion}
      className={cn(
        "flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <Icono className="size-4" />
    </button>
  )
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

/** Qué pasa en el mes que sigue si aquí se corrige una lectura. */
function avisoDelSiguiente(siguen: MesQueSigue[]) {
  if (siguen.length === 0) return null
  const nombres = (meses: MesQueSigue[]) =>
    listFormat.format(meses.map((m) => m.label))
  const cerrados = siguen.filter((m) => m.cerrado)
  return `Las lecturas actuales son el punto de partida de ${nombres(siguen)}: ${
    cerrados.length > 0
      ? `para corregir una hay que reabrir también ${nombres(cerrados)}`
      : "si corriges una, su luz también se recalcula"
  }.`
}

export function ElectricityForm({
  action,
  periodId,
  serviceId,
  conMedidor: submetered,
  resto,
  initial,
  fotos,
  previousReadings,
  previousMeter,
  siguen,
  cerrado,
}: {
  action: (
    prev: ElectricityState,
    formData: FormData
  ) => ReturnType<typeof saveElectricity>
  periodId: number
  serviceId: number
  conMedidor: FamiliaConMedidor[]
  /** La que paga lo que queda del medidor principal. */
  resto?: FamilyRow
  initial: ElectricityInitial
  fotos: FotosDelMes
  /** familyId -> lectura actual del último mes con lectura de esa familia. */
  previousReadings: Record<number, LecturaPrevia>
  /** Lectura actual del medidor principal en el mes previo. */
  previousMeter: PreviousMeter | null
  /** Los meses posteriores que empiezan en las lecturas de este. */
  siguen: MesQueSigue[]
  /** El mes está cerrado: todo se ve y nada se cambia. */
  cerrado: boolean
}) {
  const [state, formulario, pending] = useFormulario(action, undefined)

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

  /** La última lectura de un medidor, si hay de dónde seguir. */
  const previaDe = (medidor: Medidor) =>
    medidor === "principal" ? previousMeter : previousReadings[medidor]
  // Una lectura anterior guardada que no sigue al mes previo se corrigió a
  // propósito: empieza con el candado abierto, para no cambiarla al guardar.
  const [corregidas, setCorregidas] = useState<Set<Medidor>>(
    () =>
      new Set(
        (
          [
            ["principal", initial.meterPrev],
            ...submetered.map((f) => [
              f.id,
              initial.readings[f.id]?.previous ?? "",
            ]),
          ] as [Medidor, string][]
        )
          .filter(([medidor, valor]) => {
            const previa = previaDe(medidor)
            return (
              previa && valor.trim() !== "" && Number(valor) !== previa.current
            )
          })
          .map(([medidor]) => medidor)
      )
  )

  function setAnterior(medidor: Medidor, valor: string) {
    if (medidor === "principal") setMeterPrev(valor)
    else setReading(medidor, "previous", valor)
  }

  /** Abre el candado y deja el cursor en el campo, o vuelve al mes previo. */
  function alternarCandado(medidor: Medidor, campo: string) {
    const previa = previaDe(medidor)
    if (!previa) return
    const abrir = !corregidas.has(medidor)
    // Ya, y no al terminar el clic: el celular solo abre el teclado si el campo
    // se puede escribir en el momento de enfocarlo.
    flushSync(() =>
      setCorregidas((antes) => {
        const ahora = new Set(antes)
        if (abrir) ahora.add(medidor)
        else ahora.delete(medidor)
        return ahora
      })
    )
    if (abrir) {
      const input = document.getElementById(campo) as HTMLInputElement | null
      input?.focus()
      input?.select()
    } else {
      setAnterior(medidor, String(previa.current))
    }
  }

  /** Lo que necesita el campo de una lectura anterior, según su candado. */
  function candadoDe(
    medidor: Medidor,
    de: string,
    campo: string,
    className?: string
  ) {
    const previa = previaDe(medidor)
    const conCandado = !cerrado && !!previa
    const corregida = corregidas.has(medidor)
    return {
      readOnly: cerrado || (conCandado && !corregida),
      boton: conCandado ? (
        <CandadoLectura
          de={de}
          previa={previa}
          corregida={corregida}
          onAlternar={() => alternarCandado(medidor, campo)}
          className={className}
        />
      ) : null,
      // El servidor solo acepta otra lectura anterior si llega esta marca.
      marca:
        conCandado && corregida ? (
          <input type="hidden" name={`corregida_${medidor}`} value="1" />
        ) : null,
    }
  }

  /**
   * Lo que hay que decir de una lectura anterior con el candado abierto. Si se
   * acaba de escribir, qué pasa con los kWh de diferencia; si ya estaba
   * guardada así, solo el dato.
   */
  function notaDe(
    medidor: Medidor,
    valor: string,
    guardada: string,
    familia?: string
  ) {
    const previa = previaDe(medidor)
    if (cerrado || !previa || !corregidas.has(medidor)) return null
    const escrita = valor.trim() === "" ? NaN : Number(valor)
    if (!Number.isFinite(escrita) || escrita === previa.current) return null
    if (valor === guardada) {
      return (
        <p className="text-xs whitespace-normal text-muted-foreground">
          Distinta a la de {previa.label}, que terminó en {previa.current}.
        </p>
      )
    }
    return (
      <AvisoLectura
        valor={previa.current}
        onUsar={() => setAnterior(medidor, String(previa.current))}
      >
        {continuityWarning(
          escrita - previa.current,
          previa,
          familia,
          resto?.name
        )}
      </AvisoLectura>
    )
  }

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
        soloVer={cerrado}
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
  const dias =
    previousMeter?.date && readingDate
      ? diasEntre(previousMeter.date, readingDate)
      : null

  const medidas = submetered.map((f) => {
    const r = readings[f.id] ?? { previous: "", current: "" }
    // Sin la anterior todavía no hay consumo: un medidor nuevo no empieza en 0.
    const kwh = r.previous.trim() === "" ? 0 : num(r.current) - num(r.previous)
    return { id: f.id, kwh: Math.max(0, kwh) }
  })
  const submeteredKwh = medidas.reduce((sum, m) => sum + m.kwh, 0)

  const { totalKwh, shares } = computeShares(
    num(totalAmount),
    consumos(medidas, resto?.id, meterKwh)
  )
  const shareById = new Map(shares.map((s) => [s.id, s]))
  const restoShare = resto ? shareById.get(resto.id) : undefined
  const restoConsumption = restoShare?.kwh ?? 0
  const restoPct = restoShare ? (restoShare.percentage * 100).toFixed(1) : "0.0"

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

  const principal = candadoDe("principal", "medidor principal", "meterPrev")
  // De qué meses vienen las lecturas anteriores que siguen fijas.
  const mesesPrevios = cerrado
    ? []
    : [
        ...new Set(
          (["principal", ...submetered.map((f) => f.id)] as Medidor[])
            .filter((medidor) => !corregidas.has(medidor))
            .flatMap((medidor) => previaDe(medidor)?.label ?? [])
        ),
      ]
  const notas = [
    mesesPrevios.length > 0
      ? `La lectura anterior viene fija de ${listFormat.format(mesesPrevios)}. Si hay que corregirla, abre su candado.`
      : null,
    avisoDelSiguiente(siguen),
  ].filter(Boolean)
  // En un mes cerrado sin fotos, la columna no diría nada.
  const conFotos =
    !cerrado || submetered.some((f) => fotos[lugarDeFamilia(f.id)])

  return (
    <form
      {...formulario}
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
            readOnly={cerrado}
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
            readOnly={cerrado}
            value={billedKwh}
            onChange={(e) => setBilledKwh(e.target.value)}
          />
          <FloatingInput
            id="issueDate"
            name="issueDate"
            type="date"
            label="Fecha del recibo"
            fixedLabel
            readOnly={cerrado}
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
            readOnly={principal.readOnly}
            end={principal.boton}
            value={meterPrev}
            onChange={(e) => setMeterPrev(e.target.value)}
            boxClassName="min-w-0"
          />
          {principal.marca}
          <FloatingInput
            id="meterCurr"
            name="meterCurr"
            type="number"
            label="Lectura actual"
            min="0"
            inputMode="numeric"
            readOnly={cerrado}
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
            readOnly={cerrado}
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
            readOnly={cerrado || meterDiff !== null}
            value={meterDiff !== null ? String(meterKwh) : totalMeterKwh}
            onChange={(e) => setTotalMeterKwh(e.target.value)}
            boxClassName="min-w-0 min-[340px]:max-[379px]:col-span-2"
          />
        </div>
        {notaDe("principal", meterPrev, initial.meterPrev)}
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

      {notas.length > 0 ? (
        <p className="-mb-3 text-xs text-pretty text-muted-foreground">
          {notas.join(" ")}
        </p>
      ) : null}

      {/* Si no cabe, cada familia es una tarjeta (ver tarjetas-movil.ts). */}
      <div className="@container overflow-hidden rounded-xl border">
        <Table className="@max-2xl:block">
          <TableHeader className="@max-2xl:hidden">
            <TableRow>
              <TableHead>Familia</TableHead>
              <TableHead className="w-32">Lect. anterior</TableHead>
              <TableHead className="w-28">Lect. actual</TableHead>
              {conFotos ? <TableHead className="w-14">Foto</TableHead> : null}
              <TableHead className="w-20 text-right">kWh</TableHead>
              <TableHead className="w-16 text-right">%</TableHead>
              <TableHead className="w-28 text-right">A pagar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="@max-2xl:block">
            {submetered.map((fam) => {
              const r = readings[fam.id] ?? { previous: "", current: "" }
              const share = shareById.get(fam.id)
              const candado = candadoDe(
                fam.id,
                fam.name,
                `prev_${fam.id}`,
                "absolute inset-y-0 right-0 h-full"
              )
              const nota = notaDe(
                fam.id,
                r.previous,
                initial.readings[fam.id]?.previous ?? "",
                fam.name
              )
              const kwh = share?.kwh ?? 0
              const pct = share ? (share.percentage * 100).toFixed(1) : "0.0"
              return (
                <Fragment key={fam.id}>
                  <TableRow className={cn(filaTarjeta, nota && "border-b-0")}>
                    <TableCell className="font-medium @max-2xl:p-0">
                      {fam.name}
                      {fam.active ? null : <Aclaracion>inactiva</Aclaracion>}
                      {fam.opcional ? (
                        <Aclaracion>no entró en este mes</Aclaracion>
                      ) : null}
                      <span className="block text-xs font-normal text-muted-foreground tabular-nums @2xl:hidden">
                        {kwh} kWh · {pct}%
                      </span>
                    </TableCell>
                    <TableCell className="@max-2xl:order-2 @max-2xl:p-0">
                      <label
                        htmlFor={`prev_${fam.id}`}
                        className={etiquetaCampo}
                      >
                        Lectura anterior
                        <span className="sr-only"> de {fam.name}</span>
                      </label>
                      <div className="relative">
                        <Input
                          id={`prev_${fam.id}`}
                          name={`prev_${fam.id}`}
                          type="number"
                          min="0"
                          inputMode="numeric"
                          readOnly={candado.readOnly}
                          value={r.previous}
                          onChange={(e) =>
                            setReading(fam.id, "previous", e.target.value)
                          }
                          className={cn(
                            campoTabla,
                            soloLectura,
                            candado.boton && cn(sinFlechas, "pr-9")
                          )}
                        />
                        {candado.boton}
                        {candado.marca}
                      </div>
                    </TableCell>
                    <TableCell className="@max-2xl:order-3 @max-2xl:p-0">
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
                        readOnly={cerrado}
                        value={r.current}
                        onChange={(e) =>
                          setReading(fam.id, "current", e.target.value)
                        }
                        className={cn(campoTabla, soloLectura)}
                      />
                    </TableCell>
                    {conFotos ? (
                      <TableCell className="@max-2xl:order-4 @max-2xl:col-span-2 @max-2xl:p-0 @max-2xl:empty:hidden">
                        {foto(
                          lugarDeFamilia(fam.id),
                          `Medidor de ${fam.name}`,
                          true
                        )}
                      </TableCell>
                    ) : null}
                    <TableCell className="text-right tabular-nums @max-2xl:hidden">
                      {kwh}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums @max-2xl:hidden">
                      {pct}%
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums @max-2xl:order-1 @max-2xl:p-0">
                      {soles.format(share?.amount ?? 0)}
                    </TableCell>
                  </TableRow>
                  {nota ? (
                    <TableRow className="hover:bg-transparent @max-2xl:block">
                      <TableCell
                        colSpan={7}
                        className="pt-0 @max-2xl:block @max-2xl:pb-4"
                      >
                        {nota}
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              )
            })}

            {resto ? (
              <TableRow className={cn(filaTarjeta, "bg-muted/30")}>
                <TableCell className="font-medium @max-2xl:p-0">
                  {resto.name}
                  <Aclaracion>
                    {resto.active ? "resto" : "resto, inactiva"}
                  </Aclaracion>
                  <span className="block text-xs font-normal text-muted-foreground tabular-nums @2xl:hidden">
                    {restoConsumption} kWh · {restoPct}% · lo que queda del
                    medidor
                  </span>
                </TableCell>
                <TableCell
                  className="text-xs text-muted-foreground @max-2xl:hidden"
                  colSpan={conFotos ? 3 : 2}
                >
                  Consumo restante del medidor
                </TableCell>
                <TableCell className="text-right tabular-nums @max-2xl:hidden">
                  {restoConsumption}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums @max-2xl:hidden">
                  {restoPct}%
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums @max-2xl:order-1 @max-2xl:p-0">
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
          calcular lo que le toca a {resto.name}.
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

      {cerrado ? null : (
        <div className="flex justify-end border-t pt-5">
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : "Calcular y guardar cargos"}
          </Button>
        </div>
      )}
    </form>
  )
}
