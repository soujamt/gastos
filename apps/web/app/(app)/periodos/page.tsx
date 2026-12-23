import Link from "next/link"
import {
  IconoActividad,
  IconoCalendario,
  IconoCandadoAbierto,
  IconoReloj,
} from "@workspace/ui/components/iconos"

import { EmptyState } from "@workspace/ui/components/empty-state"
import { StatusDot } from "@workspace/ui/components/status-dot"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { porCobrar } from "@/lib/deudas"
import { diaDeCalendario } from "@/lib/fechas"
import { ChargeStatus, PeriodStatus } from "@/lib/generated/prisma/enums"
import { periodStatusLabels } from "@/lib/labels"
import { carryOverPreview, suggestNextPeriod } from "@/lib/periods"
import { prisma } from "@/lib/prisma"

import { ChargeStatusDot } from "../_components/charge-status"
import { DataPanel } from "../_components/data-panel"
import { DeleteButton } from "../_components/delete-button"
import { FormDialog } from "../_components/form-dialog"
import { MobileList, MobileListItem } from "../_components/mobile-list"
import { PageHeader } from "../_components/page-header"
import {
  createPeriod,
  deletePeriod,
  setPeriodStatus,
  updatePeriod,
} from "./actions"
import { BotonDeEstado } from "./boton-de-estado"
import { PeriodForm } from "./period-form"
import { requireAdminPage } from "@/lib/viewer"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

export default async function PeriodosPage() {
  await requireAdminPage()

  const [periods, pendiente, suggested, carryOver] = await Promise.all([
    prisma.period.findMany({
      orderBy: [{ year: "desc" }, { month: "desc" }],
      include: { _count: { select: { charges: true, payments: true } } },
    }),
    porCobrar(),
    suggestNextPeriod(),
    carryOverPreview(),
  ])
  type Periodo = (typeof periods)[number]
  const openCount = periods.filter((period) => period.status === "OPEN").length

  const enlace = (period: Periodo) => (
    <Link
      href={`/periodos/${period.id}`}
      // En el celular, un blanco más alto que el texto para tocarlo bien.
      className="hover:text-primary-text hover:underline @max-xl:-my-2 @max-xl:block @max-xl:py-2"
    >
      {period.label}
    </Link>
  )
  const estado = (period: Periodo, className?: string) => (
    <StatusDot
      tone={period.status === "OPEN" ? "warning" : "muted"}
      className={className}
    >
      {periodStatusLabels[period.status]}
    </StatusDot>
  )
  const falta = (period: Periodo) => pendiente.porMes.get(period.id) ?? 0
  /** Nada si el mes todavía no tiene montos. */
  const pagado = (period: Periodo, className?: string) =>
    period._count.charges > 0 ? (
      <ChargeStatusDot status={ChargeStatus.PAID} className={className} />
    ) : null
  const accionesDe = (period: Periodo) => (
    <div className="flex items-center justify-end gap-1">
      {period.status === "OPEN" ? (
        <>
          <FormDialog
            title="Editar período"
            description={`Actualiza la configuración de ${period.label}.`}
            label={`Editar ${period.label}`}
            mode="edit"
          >
            <PeriodForm
              action={updatePeriod.bind(null, period.id)}
              submitLabel="Guardar cambios"
              modal
              initial={{
                year: period.year,
                month: period.month,
                days: period.days,
                status: period.status,
                dueDate: diaDeCalendario(period.dueDate),
              }}
            />
          </FormDialog>
          <form action={deletePeriod}>
            <input type="hidden" name="id" value={period.id} />
            {period._count.payments > 0 ? (
              <DeleteButton
                title={`No se puede eliminar ${period.label}`}
                confirmText="Tiene pagos registrados. Para borrar el mes, elimina primero sus pagos."
                impedido
              />
            ) : (
              <DeleteButton
                title={`¿Eliminar ${period.label}?`}
                confirmText="Se borran también su recibo, lecturas, fotos y cargos. Esta acción no se puede deshacer."
              />
            )}
          </form>
        </>
      ) : (
        <form action={setPeriodStatus.bind(null, period.id, PeriodStatus.OPEN)}>
          <BotonDeEstado
            variant="ghost"
            size="icon-sm"
            aria-label={`Reabrir ${period.label}`}
            title="Reabrir para corregirlo"
            className="text-muted-foreground"
          >
            <IconoCandadoAbierto />
          </BotonDeEstado>
        </form>
      )}
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Períodos"
        description="Organiza cada ciclo de facturación, desde las lecturas hasta la conciliación de pagos."
        eyebrow="Operación mensual"
        action={
          <FormDialog
            title="Nuevo período"
            description="Abre un ciclo para registrar consumos, cargos y pagos."
            label="Nuevo período"
          >
            <PeriodForm
              action={createPeriod}
              submitLabel="Crear período"
              modal
              initial={suggested}
              carryOver={carryOver}
            />
          </FormDialog>
        }
      />

      {periods.length === 0 ? (
        <EmptyState
          icon={IconoCalendario}
          title="Abre tu primer período"
          description="Cada período reúne recibos, lecturas, cargos y pagos de un mes."
        />
      ) : (
        <DataPanel
          meta={[
            {
              icon: IconoCalendario,
              label: `${periods.length} ${periods.length === 1 ? "período" : "períodos"}`,
            },
            {
              icon: IconoActividad,
              label: `${openCount} ${openCount === 1 ? "abierto" : "abiertos"}`,
            },
            {
              icon: IconoReloj,
              label: `${soles.format(pendiente.total)} por cobrar`,
            },
          ]}
        >
          <MobileList className="@xl:hidden">
            {periods.map((period) => (
              <MobileListItem
                key={period.id}
                title={enlace(period)}
                meta={estado(period, "text-xs")}
                value={falta(period) > 0 ? soles.format(falta(period)) : null}
                valueMeta={
                  falta(period) > 0 ? "falta cobrar" : pagado(period, "text-xs")
                }
                action={accionesDe(period)}
              />
            ))}
          </MobileList>
          <div className="hidden @xl:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Período</TableHead>
                  <TableHead className="w-20">Días</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Falta cobrar</TableHead>
                  <TableHead className="w-24 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map((period) => (
                  <TableRow key={period.id}>
                    <TableCell className="font-medium">
                      {enlace(period)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {period.days}
                    </TableCell>
                    <TableCell>{estado(period)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {falta(period) > 0
                        ? soles.format(falta(period))
                        : (pagado(period) ?? "—")}
                    </TableCell>
                    <TableCell>{accionesDe(period)}</TableCell>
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
