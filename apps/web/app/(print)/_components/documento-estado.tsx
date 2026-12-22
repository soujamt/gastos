import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { BrandLogo } from "@/components/brand-logo"
import type { EstadoDeCuenta } from "@/lib/estado-de-cuenta"
import { ZONA_HORARIA } from "@/lib/fechas"
import { chargeStatusLabels, paymentMethodLabels } from "@/lib/labels"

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
 * enlace público: lo que se ve en pantalla es lo que sale al imprimir.
 */
export function DocumentoEstado({ estado }: { estado: EstadoDeCuenta }) {
  const {
    period,
    family,
    charges,
    payments,
    carriedDebt,
    chargesTotal,
    paymentsTotal,
    balance,
    status,
    deuda,
  } = estado

  return (
    <article className="flex flex-col gap-7 rounded-2xl border border-transparent bg-card p-6 shadow-surface sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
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

      <section className="flex flex-col gap-3">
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

      {payments.length > 0 ? (
        <section className="flex flex-col gap-3">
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

      <section className="flex flex-col gap-2 rounded-xl bg-muted/50 p-5">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Cargos del período</span>
          <span className="tabular-nums">{soles.format(chargesTotal)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Deuda anterior</span>
          <span className="tabular-nums">{soles.format(carriedDebt)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Pagos recibidos</span>
          <span className="tabular-nums">− {soles.format(paymentsTotal)}</span>
        </div>
        <div className="mt-2 flex items-baseline justify-between border-t pt-3">
          <span className="font-semibold">Saldo a pagar</span>
          <span className="text-2xl font-semibold tracking-[-0.03em] tabular-nums">
            {soles.format(balance)}
          </span>
        </div>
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

      <footer className="border-t pt-4 text-xs text-muted-foreground">
        Documento generado el {generatedDate.format(new Date())} · Consumo de{" "}
        {period.days} días.
      </footer>
    </article>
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
