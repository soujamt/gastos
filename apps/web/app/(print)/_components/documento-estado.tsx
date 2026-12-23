import type { ReactNode } from "react"
import Image from "next/image"
import { Badge } from "@workspace/ui/components/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { cn } from "@workspace/ui/lib/utils"
import { BrandLogo } from "@/components/brand-logo"
import { VerFoto } from "@/components/visor-foto"
import type { EstadoDeCuenta } from "@/lib/estado-de-cuenta"
import { diasHasta, textoDePlazo, ZONA_HORARIA } from "@/lib/fechas"
import { aFoto } from "@/lib/fotos"
import { chargeStatusLabels, paymentMethodLabels } from "@/lib/labels"
import { celularLegible, mediosDePago } from "@/lib/medios-de-pago"
import { restoKwh } from "@/lib/prorrateo"

import { ConsumoReciente } from "./consumo-reciente"
import { CopiarNumero } from "./copiar"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})
const longDate = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "long",
  year: "numeric",
  // Los pagos se guardan a medianoche UTC (ver lib/fechas.ts).
  timeZone: "UTC",
})
// La fecha en que se genera el documento, en cambio, es hoy en Lima.
const generatedDate = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "long",
  year: "numeric",
  timeZone: ZONA_HORARIA,
})

/**
 * El documento del estado de cuenta, igual en la vista con sesión y en el
 * enlace público: lo que se ve en pantalla es lo que sale al imprimir. En el
 * papel va más junto y con dos pares lado a lado (medidor y consumo, saldo y
 * cómo pagar), para que entre en una hoja.
 */
export function DocumentoEstado({
  estado,
  rutaFotos,
}: {
  estado: EstadoDeCuenta
  /** Dónde se pide la foto cuando no hay sesión: el propio enlace público. */
  rutaFotos?: string
}) {
  const {
    period,
    family,
    charges,
    medicion,
    consumo,
    payments,
    carriedDebt,
    chargesTotal,
    paymentsTotal,
    pagadoDespues,
    balance,
    status,
    deuda,
    sigueEn,
  } = estado
  const comoPagar = balance > 0 ? datosParaPagar(estado) : null

  return (
    <article className="flex flex-col gap-7 rounded-2xl border border-transparent bg-card p-6 shadow-surface sm:p-8 print:grid print:grid-cols-2 print:items-start print:gap-4 print:rounded-none print:border-0 print:p-0 print:shadow-none print:[&_td]:py-1 print:[&_th]:h-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-5 print:col-span-2 print:pb-3">
        <div className="flex items-center gap-3">
          <BrandLogo size={40} />
          <div>
            <p className="font-semibold tracking-[-0.02em]">GastosFam</p>
            <p className="text-xs text-muted-foreground">
              Estado de cuenta · {period.label}
            </p>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            Familia
          </p>
          <p className="text-lg font-semibold tracking-[-0.02em]">
            {family.name}
          </p>
        </div>
      </header>

      <section className="flex flex-col gap-3 print:col-span-2">
        <h2 className="text-sm font-semibold">Detalle del período</h2>
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Concepto</TableHead>
                <TableHead className="text-right max-sm:hidden">
                  Consumo
                </TableHead>
                <TableHead className="text-right max-sm:hidden">
                  Participación
                </TableHead>
                <TableHead className="text-right">Importe</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {charges.map((c) => {
                const consumo =
                  c.kwh != null
                    ? `${c.kwh} ${c.service.unit ?? ""}`.trim()
                    : null
                const parte =
                  c.percentage != null
                    ? `${(Number(c.percentage) * 100).toFixed(1)}%`
                    : null
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">
                      {c.service.name}
                      <DetalleEnCelular datos={[consumo, parte]} />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums max-sm:hidden">
                      {consumo ?? "—"}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums max-sm:hidden">
                      {parte ?? "—"}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {soles.format(Number(c.amount))}
                    </TableCell>
                  </TableRow>
                )
              })}
              {charges.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center text-muted-foreground"
                  >
                    Sin cargos registrados en este período.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </section>

      {medicion ? (
        <Medicion
          medicion={medicion}
          familia={family.name}
          rutaFotos={rutaFotos}
          className={cn(!consumo && "print:col-span-2")}
        />
      ) : null}

      {payments.length > 0 ? (
        <section className="flex flex-col gap-3 print:order-1 print:col-span-2">
          <h2 className="text-sm font-semibold">Pagos recibidos</h2>
          <div className="overflow-hidden rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="max-sm:hidden">Método</TableHead>
                  <TableHead className="max-sm:hidden">Nota</TableHead>
                  <TableHead className="text-right">Importe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-muted-foreground">
                      {longDate.format(p.paidAt)}
                      <DetalleEnCelular
                        datos={[paymentMethodLabels[p.method], p.note]}
                      />
                    </TableCell>
                    <TableCell className="max-sm:hidden">
                      {paymentMethodLabels[p.method]}
                    </TableCell>
                    <TableCell className="text-muted-foreground max-sm:hidden">
                      {p.note ?? "—"}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {soles.format(Number(p.amount))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null}

      <section
        className={cn(
          "flex break-inside-avoid flex-col gap-2 rounded-xl bg-muted/50 p-5 print:order-1 print:p-4",
          !comoPagar && "print:col-span-2"
        )}
      >
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Cargos del período</span>
          <span className="tabular-nums">{soles.format(chargesTotal)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">
            {carriedDebt < 0 ? "A favor del mes anterior" : "Deuda anterior"}
          </span>
          <span className="tabular-nums">
            {carriedDebt < 0 ? "− " : null}
            {soles.format(Math.abs(carriedDebt))}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Pagos recibidos</span>
          <span className="tabular-nums">− {soles.format(paymentsTotal)}</span>
        </div>
        {pagadoDespues > 0 ? (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Pagado después</span>
            <span className="tabular-nums">
              − {soles.format(pagadoDespues)}
            </span>
          </div>
        ) : null}
        <div className="mt-2 flex items-baseline justify-between border-t pt-3">
          <span className="font-semibold">
            {balance < 0 ? "Saldo a favor" : "Saldo a pagar"}
          </span>
          <span className="text-2xl font-semibold tracking-[-0.03em] tabular-nums">
            {soles.format(Math.abs(balance))}
          </span>
        </div>
        {sigueEn && balance !== 0 ? (
          <p className="text-sm text-pretty">
            {balance > 0
              ? `También está en su estado de cuenta de ${sigueEn}: se paga una sola vez.`
              : `Ya pasó a su estado de cuenta de ${sigueEn}.`}
          </p>
        ) : null}
        {deuda ? (
          <div className="mt-1 flex flex-col gap-1.5 border-t pt-3 text-sm">
            <h3 className="font-medium">De qué meses es este saldo</h3>
            <dl className="flex flex-col gap-1">
              {deuda.sinMes > 0 ? (
                <MesDelSaldo mes="Deuda anterior" monto={deuda.sinMes} />
              ) : null}
              {deuda.meses.map((m) => (
                <MesDelSaldo key={m.periodId} mes={m.mes} monto={m.monto} />
              ))}
            </dl>
          </div>
        ) : null}
        <p className="mt-1 text-xs text-pretty text-muted-foreground">
          Estado: {chargeStatusLabels[status]}. El saldo se cobra redondeado a
          soles enteros
          {deuda ? " y cada pago cubre primero lo más antiguo" : ""}.
        </p>
      </section>

      {comoPagar ? <CuandoYComoPagar {...comoPagar} /> : null}

      {consumo ? (
        <ConsumoReciente
          {...consumo}
          className={cn(!medicion && "print:col-span-2")}
        />
      ) : null}

      <footer className="border-t pt-4 text-xs text-muted-foreground print:order-1 print:col-span-2">
        Documento generado el {generatedDate.format(new Date())} · Consumo de{" "}
        {period.days} días.
      </footer>
    </article>
  )
}

/** Hasta cuándo y cómo se paga; null si administración no lo ha escrito. */
function datosParaPagar({ period, comoPagar }: EstadoDeCuenta) {
  const limite = period.dueDate
  const medios = comoPagar ? mediosDePago(comoPagar) : []
  const efectivo = comoPagar?.efectivo ?? false
  if (!limite && medios.length === 0 && !efectivo) return null
  return { limite, medios, titular: comoPagar?.titular, efectivo }
}

function CuandoYComoPagar({
  limite,
  medios,
  titular,
  efectivo,
}: NonNullable<ReturnType<typeof datosParaPagar>>) {
  return (
    <section className="flex break-inside-avoid flex-col gap-3 print:order-1">
      <h2 className="text-sm font-semibold">Cómo pagar</h2>
      <dl className="divide-y rounded-xl border text-sm">
        {limite ? (
          <DatoDePago nombre="Fecha límite">
            {longDate.format(limite)}
            <Badge
              variant={diasHasta(limite) < 0 ? "danger" : "muted"}
              className="print:hidden"
            >
              {textoDePlazo(limite)}
            </Badge>
          </DatoDePago>
        ) : null}
        {medios.map(({ nombre, numero }) => (
          <DatoDePago key={nombre} nombre={nombre}>
            {celularLegible(numero)}
            <CopiarNumero medio={nombre} numero={numero} />
          </DatoDePago>
        ))}
        {medios.length > 0 && titular ? (
          <DatoDePago nombre="A nombre de">{titular}</DatoDePago>
        ) : null}
        {efectivo ? (
          <DatoDePago nombre="Efectivo">
            {medios.length > 0 ? "También se acepta" : "Se acepta"}
          </DatoDePago>
        ) : null}
      </dl>
    </section>
  )
}

function DatoDePago({
  nombre,
  children,
}: {
  nombre: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
      <dt className="text-muted-foreground">{nombre}</dt>
      <dd className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium tabular-nums">
        {children}
      </dd>
    </div>
  )
}

/** La foto del medidor junto a sus lecturas, para que cada quien las compruebe. */
function Medicion({
  medicion,
  familia,
  rutaFotos,
  className,
}: {
  medicion: NonNullable<EstadoDeCuenta["medicion"]>
  familia: string
  rutaFotos?: string
  className?: string
}) {
  const { unidad, anterior, actual, marcado, deLasDemas } = medicion
  const foto = aFoto(medicion.foto, rutaFotos)
  const titulo =
    deLasDemas === null ? `Medidor de ${familia}` : "Medidor principal"

  return (
    <section
      className={cn("flex break-inside-avoid flex-col gap-3", className)}
    >
      <h2 className="text-sm font-semibold">{titulo}</h2>
      <div className="flex items-center gap-4 rounded-xl border p-3 sm:gap-6 sm:p-4 print:gap-4">
        <VerFoto
          titulo={titulo}
          foto={foto}
          className="shrink-0 cursor-zoom-in overflow-hidden rounded-lg ring-1 ring-foreground/10 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Image
            src={foto.src}
            alt=""
            width={foto.ancho}
            height={foto.alto}
            unoptimized
            // Que ya esté cargada si se imprime apenas se abre.
            loading="eager"
            className="h-32 w-24 object-cover sm:h-36 sm:w-28 print:h-auto print:max-h-44 print:w-auto print:max-w-33"
          />
        </VerFoto>
        <dl className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
          {anterior !== null && actual !== null ? (
            <>
              <DatoDeMedicion nombre="Lectura anterior" valor={anterior} />
              <DatoDeMedicion nombre="Lectura actual" valor={actual} />
            </>
          ) : null}
          {deLasDemas === null ? (
            <DatoDeMedicion
              nombre="Consumo"
              valor={`${marcado} ${unidad}`}
              total
            />
          ) : (
            <>
              <DatoDeMedicion
                nombre="Consumo de todas"
                valor={`${marcado} ${unidad}`}
              />
              <DatoDeMedicion
                nombre="De las otras familias"
                valor={`− ${deLasDemas} ${unidad}`}
              />
              <DatoDeMedicion
                nombre={`Consumo de ${familia}`}
                valor={`${restoKwh(marcado, deLasDemas)} ${unidad}`}
                total
              />
            </>
          )}
        </dl>
      </div>
    </section>
  )
}

function DatoDeMedicion({
  nombre,
  valor,
  total = false,
}: {
  nombre: string
  valor: ReactNode
  /** El resultado: va separado y destacado. */
  total?: boolean
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap justify-between gap-x-4",
        total && "mt-1 border-t pt-2.5 font-semibold"
      )}
    >
      <dt className={cn(!total && "text-muted-foreground")}>{nombre}</dt>
      <dd className="tabular-nums">{valor}</dd>
    </div>
  )
}

/**
 * En el celular las tablas dejan solo el concepto y el importe, que si no
 * quedaba escondido a la derecha; lo demás va en letra chica bajo el concepto.
 */
function DetalleEnCelular({ datos }: { datos: (string | null)[] }) {
  const texto = datos.filter(Boolean).join(" · ")
  if (!texto) return null
  return (
    <span className="mt-0.5 block text-xs font-normal text-pretty whitespace-normal text-muted-foreground tabular-nums sm:hidden">
      {texto}
    </span>
  )
}

function MesDelSaldo({ mes, monto }: { mes: string; monto: number }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{mes}</dt>
      <dd className="tabular-nums">{soles.format(monto)}</dd>
    </div>
  )
}
