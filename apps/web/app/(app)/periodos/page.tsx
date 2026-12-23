import Link from "next/link"
import {
  IconoActividad,
  IconoCalendario,
  IconoCandadoAbierto,
} from "@workspace/ui/components/iconos"

import { Button } from "@workspace/ui/components/button"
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
import { diaDeCalendario } from "@/lib/fechas"
import { PeriodStatus } from "@/lib/generated/prisma/enums"
import { periodStatusLabels } from "@/lib/labels"
import { carryOverPreview, suggestNextPeriod } from "@/lib/periods"
import { prisma } from "@/lib/prisma"

import { DeleteButton } from "../_components/delete-button"
import { FormDialog } from "../_components/form-dialog"
import { DataPanel } from "../_components/data-panel"
import { PageHeader } from "../_components/page-header"
import {
  createPeriod,
  deletePeriod,
  setPeriodStatus,
  updatePeriod,
} from "./actions"
import { PeriodForm } from "./period-form"
import { requireAdminPage } from "@/lib/viewer"

export default async function PeriodosPage() {
  await requireAdminPage()

  const [periods, suggested, carryOver] = await Promise.all([
    prisma.period.findMany({
      orderBy: [{ year: "desc" }, { month: "desc" }],
      include: { _count: { select: { charges: true, payments: true } } },
    }),
    suggestNextPeriod(),
    carryOverPreview(),
  ])
  const openCount = periods.filter((period) => period.status === "OPEN").length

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
          ]}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Período</TableHead>
                <TableHead className="w-20">Días</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-24">Cargos</TableHead>
                <TableHead className="w-24 text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {periods.map((period) => (
                <TableRow key={period.id}>
                  <TableCell className="font-medium">
                    <Link
                      href={`/periodos/${period.id}`}
                      className="hover:text-primary-text hover:underline"
                    >
                      {period.label}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {period.days}
                  </TableCell>
                  <TableCell>
                    {period.status === "OPEN" ? (
                      <StatusDot tone="warning">
                        {periodStatusLabels.OPEN}
                      </StatusDot>
                    ) : (
                      <StatusDot tone="muted">
                        {periodStatusLabels.CLOSED}
                      </StatusDot>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {period._count.charges}
                  </TableCell>
                  <TableCell>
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
                        <form
                          action={setPeriodStatus.bind(
                            null,
                            period.id,
                            PeriodStatus.OPEN
                          )}
                        >
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Reabrir ${period.label}`}
                            title="Reabrir para corregirlo"
                            className="text-muted-foreground"
                          >
                            <IconoCandadoAbierto />
                          </Button>
                        </form>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataPanel>
      )}
    </div>
  )
}
