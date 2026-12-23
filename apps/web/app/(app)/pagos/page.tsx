import Link from "next/link"
import { IconoDinero } from "@workspace/ui/components/iconos"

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
import { leerComoPagar } from "@/lib/como-pagar"
import { constanciasDePago } from "@/lib/constancias"
import { leerCuentas, vistosDesdeHoy } from "@/lib/deudas"
import { paymentMethodLabels } from "@/lib/labels"
import { familiasQuePagan, pagoInicial } from "@/lib/pagos"
import { prisma } from "@/lib/prisma"
import { familyFilter, getViewer } from "@/lib/viewer"

import { AccionesPago } from "../_components/acciones-pago"
import { DataPanel } from "../_components/data-panel"
import { FormDialog } from "../_components/form-dialog"
import { MobileList, MobileListItem } from "../_components/mobile-list"
import { PageHeader } from "../_components/page-header"
import { ComoPagarForm } from "./como-pagar-form"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})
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

export default async function PagosPage() {
  const { familyScope, isAdmin } = await getViewer()

  const payments = await prisma.payment.findMany({
    where: familyFilter(familyScope),
    include: {
      family: { select: { name: true } },
      period: { select: { id: true, label: true, year: true } },
    },
    orderBy: { paidAt: "desc" },
    take: 200,
  })

  // Solo quien administra corrige pagos y envía constancias.
  const periodIds = [...new Set(payments.map((p) => p.periodId))]
  const [familias, cierres, cuentas, constancias, comoPagar] = isAdmin
    ? await Promise.all([
        prisma.family.findMany({
          where: { active: true },
          orderBy: [{ order: "asc" }, { name: "asc" }],
          select: { id: true, name: true },
        }),
        prisma.statement.findMany({
          where: { periodId: { in: periodIds } },
          include: { family: { select: { name: true } } },
        }),
        leerCuentas(),
        constanciasDePago(payments),
        leerComoPagar(),
      ])
    : [[], [], new Map<number, never>(), new Map<number, string>(), null]
  // Cada pago se corrige contra lo que falta hoy de su mes.
  const estados = vistosDesdeHoy(cierres, cuentas)
  const quienesPagan = new Map(
    periodIds.map((id) => [
      id,
      familiasQuePagan(
        familias,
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
          isAdmin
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

      {payments.length === 0 ? (
        <EmptyState
          icon={IconoDinero}
          title="Aún no hay pagos"
          description="Los abonos aparecerán aquí cuando los registres dentro de un período."
        />
      ) : (
        <DataPanel
          meta={[
            {
              icon: IconoDinero,
              label: `${payments.length} ${payments.length === 1 ? "movimiento" : "movimientos"}`,
            },
          ]}
        >
          <MobileList>
            {payments.map((p) => (
              <MobileListItem
                key={p.id}
                leading={
                  isAdmin ? <Avatar name={p.family.name} size="sm" /> : null
                }
                title={isAdmin ? p.family.name : p.period.label}
                meta={
                  isAdmin
                    ? `${fechaJuntoAlPeriodo(p.paidAt, p.period.year)} · ${p.period.label}`
                    : fullDate.format(p.paidAt)
                }
                value={soles.format(Number(p.amount))}
                valueMeta={paymentMethodLabels[p.method]}
                action={isAdmin ? accionesDe(p, true) : null}
              />
            ))}
          </MobileList>
          <div className="hidden sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-28">Fecha</TableHead>
                  {isAdmin ? <TableHead>Familia</TableHead> : null}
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
                    {isAdmin ? (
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
      )}
    </div>
  )
}
