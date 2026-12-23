import {
  IconoDinero,
  IconoReloj,
  IconoReportes,
  IconoServicios,
  IconoTorta,
} from "@workspace/ui/components/iconos"

import { EmptyState } from "@workspace/ui/components/empty-state"
import { Stat } from "@workspace/ui/components/stat"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { leerCuentas, vistosDesdeHoy } from "@/lib/deudas"
import { enElAnio } from "@/lib/fechas"
import { ServiceType } from "@/lib/generated/prisma/enums"
import { monthLabels } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { familyFilter, getViewer } from "@/lib/viewer"

import { ChargeStatusDot } from "../_components/charge-status"
import { FilterChips } from "../_components/filter-chips"
import { PageHeader } from "../_components/page-header"
import { PagadoDespues } from "../_components/pagado-despues"
import { BarChart, type ChartSeries } from "./bar-chart"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

const listFormat = new Intl.ListFormat("es", {
  style: "long",
  type: "conjunction",
})

// Orden fijo de series: cada familia conserva su color aunque cambie el filtro.
const palette = [
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-1)",
]

function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: typeof IconoReportes
  children: React.ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-transparent glass">
      <h2 className="flex items-center gap-2 border-b px-5 py-4 text-sm font-medium sm:px-6">
        <Icon className="size-4 text-primary-text" />
        {title}
      </h2>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  )
}

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string }>
}) {
  const { familyScope } = await getViewer()
  const { anio } = await searchParams

  const [periods, allFamilies] = await Promise.all([
    prisma.period.findMany({
      orderBy: [{ year: "asc" }, { month: "asc" }],
      include: {
        bills: { include: { service: { select: { type: true } } } },
        charges: { include: { service: { select: { type: true } } } },
        statements: {
          include: { family: { select: { name: true, order: true } } },
        },
      },
    }),
    prisma.family.findMany({
      orderBy: [{ order: "asc" }, { name: "asc" }],
      select: { id: true, name: true, active: true },
    }),
  ])

  if (periods.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Reportes"
          eyebrow="Análisis"
          description="Consumo, morosidad y estados de cuenta por familia."
        />
        <EmptyState
          icon={IconoReportes}
          title="Aún no hay datos"
          description="Registra al menos un período con su consumo para ver los reportes."
        />
      </div>
    )
  }

  // Los reportes son por año: los gráficos rotulan solo el mes ("Ene"), así
  // que mezclar años juntaría enero de 2026 con enero de 2027. Por defecto, el
  // último año con períodos.
  const years = [...new Set(periods.map((p) => p.year))]
  const requestedYear = Number(anio)
  const year = years.includes(requestedYear)
    ? requestedYear
    : years[years.length - 1]!
  const periodsOfYear = periods.filter((p) => p.year === year)
  const yearChips = years.map((y) => ({
    label: String(y),
    href: `/reportes?anio=${y}`,
    active: y === year,
    count: periods.filter((p) => p.year === y).length,
  }))

  // Las activas y la que se desactivó pero tuvo cuenta en el año: sin ella los
  // totales no cuadrarían. Con el rol FAMILY, solo la suya.
  const conCuenta = new Set(
    periodsOfYear.flatMap((p) => p.statements.map((st) => st.familyId))
  )
  const families = allFamilies.filter((f) =>
    familyScope === null
      ? f.active || conCuenta.has(f.id)
      : f.id === familyScope
  )
  const visibleFamilyIds = new Set(families.map((f) => f.id))
  const series: ChartSeries[] = families.map((f) => ({
    key: String(f.id),
    name: f.name,
    color: palette[allFamilies.indexOf(f) % palette.length] ?? palette[0]!,
  }))

  // Consumo (kWh) por familia y recibo de luz, por período
  const rows = periodsOfYear.map((p) => {
    const kwhByFamily: Record<string, number> = {}
    let totalKwhPeriod = 0
    for (const c of p.charges) {
      if (c.service.type !== ServiceType.METERED) continue
      // El total del período es agregado (da contexto al recibo compartido).
      totalKwhPeriod += c.kwh ?? 0
      if (!visibleFamilyIds.has(c.familyId)) continue
      kwhByFamily[String(c.familyId)] =
        (kwhByFamily[String(c.familyId)] ?? 0) + (c.kwh ?? 0)
    }
    const meteredBills = p.bills.filter(
      (b) => b.service.type === ServiceType.METERED
    )
    const receipt = meteredBills.reduce(
      (sum, b) => sum + Number(b.totalAmount),
      0
    )
    // El precio sale de los kWh que cobra el recibo y no de los que marcó el
    // medidor de la familia: se leen en días distintos, y dividir entre los
    // segundos daba precios que no existen (de S/ 0.55 a S/ 1.37 en 2026).
    const billedKwh = meteredBills.every((b) => b.billedKwh)
      ? meteredBills.reduce((sum, b) => sum + (b.billedKwh ?? 0), 0)
      : 0
    return {
      id: p.id,
      label: p.label,
      month: monthLabels[p.month - 1]?.toLowerCase() ?? p.label,
      short: monthLabels[p.month - 1]?.slice(0, 3) ?? p.label,
      kwhByFamily,
      totalKwh: totalKwhPeriod,
      receipt,
      billedKwh,
      pricePerKwh: billedKwh > 0 && receipt > 0 ? receipt / billedKwh : 0,
    }
  })

  // Precio medio del año ponderado por consumo (no el promedio de los meses).
  const yearReceipts = rows.reduce(
    (sum, r) => sum + (r.pricePerKwh ? r.receipt : 0),
    0
  )
  const yearBilledKwh = rows.reduce(
    (sum, r) => sum + (r.pricePerKwh ? r.billedKwh : 0),
    0
  )
  const averagePrice = yearBilledKwh > 0 ? yearReceipts / yearBilledKwh : 0
  // Meses con recibo que todavía no dicen cuántos kWh cobra.
  const withoutBilledKwh = rows
    .filter((r) => r.receipt > 0 && !r.billedKwh)
    .map((r) => r.month)

  const totalBilled = periodsOfYear.reduce(
    (sum, p) =>
      sum +
      p.charges
        .filter((c) => visibleFamilyIds.has(c.familyId))
        .reduce((s, c) => s + Number(c.amount), 0),
    0
  )
  // Por el día en que se pagó, como en Pagos: lo que llega en enero por
  // diciembre es de este año, no del anterior.
  const {
    _sum: { amount: totalPaid },
  } = await prisma.payment.aggregate({
    where: { ...familyFilter(familyScope), paidAt: enElAnio(year) },
    _sum: { amount: true },
  })
  // El último mes del año elegido; se compara con el mes anterior aunque sea
  // de otro año (enero contra diciembre).
  const latest = periodsOfYear[periodsOfYear.length - 1]
  // Con lo que falta hoy: el saldo de un año pasado se paga en el siguiente.
  const latestStatements = vistosDesdeHoy(
    (latest?.statements ?? []).filter((st) =>
      visibleFamilyIds.has(st.familyId)
    ),
    await leerCuentas([...visibleFamilyIds])
  ).sort(
    (a, b) =>
      a.family.order - b.family.order ||
      a.family.name.localeCompare(b.family.name)
  )
  const pending = latestStatements.reduce(
    (sum, st) => sum + Math.max(0, st.balance),
    0
  )
  // Nota: no se compara "cobrado" contra "cargos" como tasa de cobranza porque
  // los pagos también cubren deuda arrastrada, que no es un cargo del período.

  // Variación del último período contra el anterior, para dar contexto al dato.
  const previous = latest ? periods[periods.indexOf(latest) - 1] : undefined
  const previousPending = (previous?.statements ?? [])
    .filter((st) => visibleFamilyIds.has(st.familyId))
    .reduce((sum, st) => sum + Math.max(0, Number(st.balance)), 0)

  // kWh de las familias visibles en un período (el anterior puede ser de otro año).
  const familiesKwh = (p?: (typeof periods)[number]) =>
    (p?.charges ?? [])
      .filter(
        (c) =>
          c.service.type === ServiceType.METERED &&
          visibleFamilyIds.has(c.familyId)
      )
      .reduce((sum, c) => sum + (c.kwh ?? 0), 0)
  const lastKwh = familiesKwh(latest)
  const previousKwh = familiesKwh(previous)

  /**
   * Variación contra el período anterior.
   *
   * El dinero se compara en valor absoluto y el consumo en porcentaje: cuando
   * la base es pequeña el porcentaje se dispara y deja de informar (pasar de
   * S/23 a S/268 es "+1065%", que no dice nada; "+S/245" sí).
   */
  function variation(current: number, before: number, unit: "pen" | "kwh") {
    if (before === 0 && current === 0) return null
    const diff = current - before
    const direction = (diff > 0 ? "up" : diff < 0 ? "down" : "flat") as
      "up" | "down" | "flat"
    if (unit === "pen") {
      return { value: soles.format(Math.abs(diff)), direction, diff }
    }
    if (!before) return null
    const pct = (diff / before) * 100
    return { value: `${Math.abs(pct).toFixed(1)}%`, direction, diff }
  }

  // Lo que falta hoy de un año pasado no se compara con cómo cerró otro mes.
  const esElUltimo = latest === periods[periods.length - 1]
  const pendingVar = esElUltimo
    ? variation(pending, previousPending, "pen")
    : null
  const kwhVar = variation(lastKwh, previousKwh, "kwh")

  const kpis = [
    {
      label: `Cargos de ${year}`,
      value: soles.format(totalBilled),
      icon: IconoReportes,
      hint: `${periodsOfYear.length} ${periodsOfYear.length === 1 ? "período" : "períodos"} registrados`,
    },
    {
      label: `Cobrado en ${year}`,
      value: soles.format(Number(totalPaid ?? 0)),
      icon: IconoDinero,
      hint: "Suma de los abonos del año",
    },
    {
      label: `Pendiente · ${latest?.label ?? "—"}`,
      value: soles.format(pending),
      icon: IconoReloj,
      hint: !esElUltimo
        ? "Lo que falta pagar hoy"
        : previous
          ? `vs ${previous.label}`
          : undefined,
      // Que suba lo pendiente es una mala señal.
      delta: pendingVar
        ? {
            value: pendingVar.value,
            direction: pendingVar.direction,
            tone:
              pendingVar.direction === "flat"
                ? ("neutral" as const)
                : pendingVar.diff > 0
                  ? ("negative" as const)
                  : ("positive" as const),
          }
        : undefined,
    },
    {
      label: `Consumo · ${latest?.label ?? "—"}`,
      value: `${lastKwh} kWh`,
      icon: IconoServicios,
      hint: previous ? `vs ${previous.label}` : undefined,
      // Consumir menos luz también es una buena señal.
      delta: kwhVar
        ? {
            value: kwhVar.value,
            direction: kwhVar.direction,
            tone:
              kwhVar.direction === "flat"
                ? ("neutral" as const)
                : kwhVar.diff > 0
                  ? ("negative" as const)
                  : ("positive" as const),
          }
        : undefined,
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reportes"
        eyebrow="Análisis"
        description="Evolución del consumo, recibos y morosidad por familia."
      />

      <FilterChips chips={yearChips} label="Año" />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Stat
            key={k.label}
            label={k.label}
            value={k.value}
            hint={k.hint}
            delta={k.delta}
            icon={k.icon}
          />
        ))}
      </div>

      <Panel title="Consumo por familia (kWh)" icon={IconoServicios}>
        <BarChart
          groups={rows.map((r) => ({ label: r.short, values: r.kwhByFamily }))}
          series={series}
          unit="kwh"
        />
      </Panel>

      <Panel title="Recibo mensual de luz" icon={IconoReportes}>
        <BarChart
          groups={rows.map((r) => ({
            label: r.short,
            values: { receipt: r.receipt },
          }))}
          series={[{ key: "receipt", name: "Recibo", color: "var(--chart-2)" }]}
          unit="pen"
        />
      </Panel>

      <Panel title="Precio por kWh" icon={IconoDinero}>
        <div className="flex flex-col gap-5">
          <p className="text-sm text-pretty text-muted-foreground">
            {averagePrice > 0 ? (
              <>
                Promedio de {year}:{" "}
                <span className="font-semibold text-foreground tabular-nums">
                  {soles.format(averagePrice)}
                </span>{" "}
                por kWh. Si un mes se aleja mucho del promedio, revisa el monto
                y los kWh anotados de ese recibo.
              </>
            ) : (
              "Anota en cada mes los kWh que cobra el recibo para ver a cuánto sale."
            )}
            {averagePrice > 0 && withoutBilledKwh.length > 0
              ? ` Falta anotar los kWh del recibo de ${listFormat.format(withoutBilledKwh)}.`
              : ""}
          </p>
          <BarChart
            groups={rows.map((r) => ({
              label: r.short,
              values: { price: r.pricePerKwh },
            }))}
            series={[
              { key: "price", name: "Precio por kWh", color: "var(--chart-3)" },
            ]}
            unit="pen"
          />
        </div>
      </Panel>

      <Panel title="Detalle por período" icon={IconoTorta}>
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Período</TableHead>
                {families.map((f) => (
                  <TableHead key={f.id} className="text-right">
                    {f.name.replace("Fam. ", "")}
                  </TableHead>
                ))}
                <TableHead className="text-right">Total kWh</TableHead>
                <TableHead className="text-right">kWh del recibo</TableHead>
                <TableHead className="text-right">Recibo</TableHead>
                <TableHead className="text-right">Por kWh</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.label}</TableCell>
                  {families.map((f) => (
                    <TableCell key={f.id} className="text-right tabular-nums">
                      {r.kwhByFamily[String(f.id)] ?? 0}
                    </TableCell>
                  ))}
                  <TableCell className="text-right tabular-nums">
                    {r.totalKwh}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {r.billedKwh || "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {soles.format(r.receipt)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {r.pricePerKwh ? soles.format(r.pricePerKwh) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Panel>

      <Panel title={`Morosidad · ${latest?.label ?? ""}`} icon={IconoTorta}>
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Familia</TableHead>
                <TableHead className="text-right">Cargos</TableHead>
                <TableHead className="text-right">Deuda ant.</TableHead>
                <TableHead className="text-right">Pagado</TableHead>
                <TableHead className="text-right">Saldo</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {latestStatements.map((st) => (
                <TableRow key={st.id}>
                  <TableCell className="font-medium">
                    {st.family.name}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {soles.format(Number(st.chargesTotal))}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {soles.format(Number(st.carriedDebt))}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {soles.format(Number(st.paymentsTotal) + st.pagadoDespues)}
                    <PagadoDespues
                      monto={st.pagadoDespues}
                      className="text-xs text-muted-foreground"
                    />
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {soles.format(st.balance)}
                  </TableCell>
                  <TableCell>
                    <ChargeStatusDot status={st.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Panel>
    </div>
  )
}
