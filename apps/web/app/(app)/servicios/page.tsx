import { IconoActividad, IconoServicios } from "@workspace/ui/components/iconos"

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
import type { Service as Servicio } from "@/lib/generated/prisma/client"
import { serviceTypeLabels } from "@/lib/labels"
import { prisma } from "@/lib/prisma"

import { DeleteButton } from "../_components/delete-button"
import { FormDialog } from "../_components/form-dialog"
import { DataPanel } from "../_components/data-panel"
import { MobileList, MobileListItem } from "../_components/mobile-list"
import { PageHeader } from "../_components/page-header"
import { createService, deleteService, updateService } from "./actions"
import { ServiceForm } from "./service-form"
import { requireAdminPage } from "@/lib/viewer"

export default async function ServiciosPage() {
  await requireAdminPage()

  const services = await prisma.service.findMany({ orderBy: { name: "asc" } })
  const activeCount = services.filter((service) => service.active).length

  const estado = (service: Servicio, className?: string) => (
    <StatusDot
      tone={service.active ? "success" : "muted"}
      className={className}
    >
      {service.active ? "Activo" : "Inactivo"}
    </StatusDot>
  )
  const accionesDe = (service: Servicio) => (
    <div className="flex items-center justify-end gap-1">
      <FormDialog
        title="Editar servicio"
        description={`Actualiza la configuración de ${service.name}.`}
        label={`Editar ${service.name}`}
        mode="edit"
      >
        <ServiceForm
          action={updateService.bind(null, service.id)}
          submitLabel="Guardar cambios"
          modal
          initial={{
            name: service.name,
            type: service.type,
            unit: service.unit,
            active: service.active,
          }}
        />
      </FormDialog>
      <form action={deleteService}>
        <input type="hidden" name="id" value={service.id} />
        <DeleteButton />
      </form>
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Servicios"
        description="Configura luz, agua y otros gastos con reglas de reparto claras para todos."
        eyebrow="Catálogo"
        action={
          <FormDialog
            title="Nuevo servicio"
            description="Define el servicio y la regla que se utilizará para repartirlo."
            label="Nuevo servicio"
          >
            <ServiceForm
              action={createService}
              submitLabel="Crear servicio"
              modal
            />
          </FormDialog>
        }
      />

      {services.length === 0 ? (
        <EmptyState
          icon={IconoServicios}
          title="Agrega tu primer servicio"
          description="Define si se repartirá por consumo, en partes iguales o con un monto fijo."
        />
      ) : (
        <DataPanel
          meta={[
            {
              icon: IconoServicios,
              label: `${services.length} ${services.length === 1 ? "servicio" : "servicios"}`,
            },
            { icon: IconoActividad, label: `${activeCount} activos` },
          ]}
        >
          <MobileList className="@xl:hidden">
            {services.map((service) => (
              <MobileListItem
                key={service.id}
                title={service.name}
                meta={[serviceTypeLabels[service.type], service.unit]
                  .filter(Boolean)
                  .join(" · ")}
                valueMeta={estado(service, "text-xs")}
                action={accionesDe(service)}
              />
            ))}
          </MobileList>
          <div className="hidden @xl:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Reparto</TableHead>
                  <TableHead>Unidad</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="w-24 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell className="font-medium">
                      {service.name}
                    </TableCell>
                    <TableCell>{serviceTypeLabels[service.type]}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {service.unit ?? "—"}
                    </TableCell>
                    <TableCell>{estado(service)}</TableCell>
                    <TableCell>{accionesDe(service)}</TableCell>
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
