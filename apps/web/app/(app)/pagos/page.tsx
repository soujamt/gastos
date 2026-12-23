import Link from "next/link"
import { IconoActividad, IconoDinero } from "@workspace/ui/components/iconos"

import { Avatar, AvatarLabel } from "@workspace/ui/components/avatar"
import { EmptyState } from "@workspace/ui/components/empty-state"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { cn } from "@workspace/ui/lib/utils"
import { leerComoPagar } from "@/lib/como-pagar"
import { constanciasDePago } from "@/lib/constancias"
import { leerCuentas, vistosDesdeHoy } from "@/lib/deudas"
import { enElAnio } from "@/lib/fechas"
import { paymentMethodLabels } from "@/lib/labels"
import { familiasQuePagan, pagoInicial } from "@/lib/pagos"
import { prisma } from "@/lib/prisma"
import { familyFilter, getViewer } from "@/lib/viewer"

import { AccionesPago } from "../_components/acciones-pago"
import { DataPanel } from "../_components/data-panel"
import { FilterChips } from "../_components/filter-chips"
import { FormDialog } from "../_components/form-dialog"
import { MobileList, MobileListItem } from "../_components/mobile-list"
import { PageHeader } from "../_components/page-header"
import { ComoPagarForm } from "./como-pagar-form"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

/** En los filtros, sin los céntimos cuando son cero. */
const solesCortos = (monto: number) => soles.format(monto).replace(/\.00$/, "")

const fullDate = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  // Los pagos se guardan a medianoche UTC (ver lib/fechas.ts).
  timeZone: "UTC",
})
const shortDate = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
})

/** Junto al período el año sobra, salvo que se haya pagado en otro. */
function fechaJuntoAlPeriodo(paidAt: Date, year: number) {
  return paidAt.getUTCFullYear() === year
    ? shortDate.format(paidAt)
    : fullDate.format(paidAt)
}

export default async function PagosPage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string; familia?: string }>
}) {
  const { familyScope, isAdmin } = await getViewer()
  const { anio, familia } = await searchParams
  const deTodas = familyScope === null

  // De todos los pagos, solo lo que necesitan los filtros para sus totales.
  const [resumen, familias] = await Promise.all([
    prisma.payment.findMany({
      where: familyFilter(familyScope),
      select: { familyId: true, paidAt: true, amount: true },
    }),
    deTodas
      ? prisma.family.findMany({
          where: { OR: [{ active: true }, { payments: { some: {} } }] },
          orderBy: [{ order: "asc" }, { name: "asc" }],
          select: { id: true, name: true, active: true },
        })
      : [],
  ])

  // El año es el del día en que se pagó, no el del mes que se paga. Por
  // defecto, el último con pagos.
  const years = [
    ...new Set(resumen.map((p) => p.paidAt.getUTCFullYear())),
  ].sort((a, b) => a - b)
  const year = years.find((y) => String(y) === anio) ?? years.at(-1) ?? 0
  const elegida = familias.find((f) => String(f.id) === familia)
  const delAnio = resumen.filter((p) => p.paidAt.getUTCFullYear() === year)
  const total = (familyId?: number) =>
    delAnio
      .filter((p) => familyId === undefined || p.familyId === familyId)
      .reduce((sum, p) => sum + Number(p.amount), 0)
  const filtro = (y: number, familyId?: number) =>
    `/pagos?anio=${y}${familyId ? `&familia=${familyId}` : ""}`

  const payments = await prisma.payment.findMany({
    where: {
      ...(elegida ? { familyId: elegida.id } : familyFilter(familyScope)),
      paidAt: enElAnio(year),
    },
    include: {
      family: { select: { name: true } },
      period: { select: { id: true, label: true, year: true } },
    },
    orderBy: [{ paidAt: "desc" }, { id: "desc" }],
  })

  // Solo quien administra corrige pagos y envía constancias.
  const periodIds = [...new Set(payments.map((p) => p.periodId))]
  const [cierres, cuentas, constancias, comoPagar] = isAdmin
    ? await Promise.all([
        prisma.statement.findMany({
          where: { periodId: { in: periodIds } },
          include: { family: { select: { name: true } } },
        }),
        leerCuentas(),
        constanciasDePago(payments),
        leerComoPagar(),
      ])
    : [[], new Map<number, never>(), new Map<number, string>(), null]
  // Cada pago se corrige contra lo que falta hoy de su mes.
  const estados = vistosDesdeHoy(cierres, cuentas)
  const quienesPagan = new Map(
    periodIds.map((id) => [
      id,
      familiasQuePagan(
        familias.filter((f) => f.active),
        estados.filter((e) => e.periodId === id)
      ),
    ])
  )
  const accionesDe = (p: (typeof payments)[number], compacto = false) => (
    <AccionesPago
      id={p.id}
      familia={p.family.name}
      periodo={p.period.label}
      pago={pagoInicial(p)}
      familias={quienesPagan.get(p.periodId) ?? []}
      constancia={constancias.get(p.id)}
      compacto={compacto}
    />
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Pagos"
        description={
          deTodas
            ? "Consulta todos los abonos registrados por familia y período."
            : "Tu historial de abonos por período."
        }
        eyebrow="Movimientos"
        action={
          isAdmin ? (
            <FormDialog
              title="Cómo pagar"
              description="Cómo te pagan las familias."
              label="Cómo pagar"
              mode="custom"
            >
              <ComoPagarForm initial={comoPagar} />
            </FormDialog>
          ) : null
        }
      />

      {resumen.length === 0 ? (
        <EmptyState
          icon={IconoDinero}
          title="Aún no hay pagos"
          description="Los abonos aparecerán aquí cuando los registres dentro de un período."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <FilterChips
              label="Año"
              chips={years.map((y) => ({
                label: String(y),
                href: filtro(y, elegida?.id),
                active: y === year,
              }))}
            />
            {deTodas ? (
              <FilterChips
                label="Familia"
                chips={[
                  {
                    label: "Todas",
                    href: filtro(year),
                    active: !elegida,
                    count: solesCortos(total()),
                  },
                  ...familias.map((f) => ({
                    label: f.name.replace("Fam. ", ""),
                    href: filtro(year, f.id),
                    active: f === elegida,
                    count: solesCortos(total(f.id)),
                  })),
                ]}
              />
            ) : null}
          </div>
          <DataPanel
            meta={[
              {
                icon: IconoDinero,
                label: `${soles.format(total(elegida?.id))} en ${year}`,
              },
              {
                icon: IconoActividad,
                label: `${payments.length} ${payments.length === 1 ? "pago" : "pagos"}`,
              },
            ]}
          >
            {payments.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                {elegida?.name} no tiene pagos en {year}.
              </p>
            ) : null}
            <MobileList className="@4xl:hidden">
              {payments.map((p) => (
                <MobileListItem
                  key={p.id}
                  leading={
                    deTodas ? <Avatar name={p.family.name} size="sm" /> : null
                  }
                  title={deTodas ? p.family.name : p.period.label}
                  meta={
                    deTodas
                      ? `${fechaJuntoAlPeriodo(p.paidAt, p.period.year)} · ${p.period.label}`
                      : fullDate.format(p.paidAt)
                  }
                  value={soles.format(Number(p.amount))}
                  valueMeta={paymentMethodLabels[p.method]}
                  action={isAdmin ? accionesDe(p, true) : null}
                />
              ))}
            </MobileList>
            <div className={cn("hidden", payments.length > 0 && "@4xl:block")}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-28">Fecha</TableHead>
                    {deTodas ? <TableHead>Familia</TableHead> : null}
                    <TableHead>Período</TableHead>
                    <TableHead>Método</TableHead>
                    <TableHead>Nota</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                    {isAdmin ? (
                      <TableHead className="w-32">
                        <span className="sr-only">Acciones</span>
                      </TableHead>
                    ) : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                        {fullDate.format(p.paidAt)}
                      </TableCell>
                      {deTodas ? (
                        <TableCell className="font-medium">
                          <AvatarLabel name={p.family.name} />
                        </TableCell>
                      ) : null}
                      <TableCell>
                        {isAdmin ? (
                          <Link
                            href={`/periodos/${p.period.id}`}
                            className="hover:text-primary-text hover:underline"
                          >
                            {p.period.label}
                          </Link>
                        ) : (
                          p.period.label
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {paymentMethodLabels[p.method]}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {p.note ?? "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {soles.format(Number(p.amount))}
                      </TableCell>
                      {isAdmin ? (
                        <TableCell className="text-right">
                          {accionesDe(p)}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </DataPanel>
        </>
      )}
    </div>
  )
}
