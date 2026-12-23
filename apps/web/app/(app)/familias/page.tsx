import { IconoActividad, IconoFamilias } from "@workspace/ui/components/iconos"

import { Avatar } from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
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
import type { Family as Familia } from "@/lib/generated/prisma/client"
import { prisma } from "@/lib/prisma"

import { DeleteButton } from "../_components/delete-button"
import { FormDialog } from "../_components/form-dialog"
import { DataPanel } from "../_components/data-panel"
import { MobileList, MobileListItem } from "../_components/mobile-list"
import { PageHeader } from "../_components/page-header"
import { createFamily, deleteFamily, updateFamily } from "./actions"
import { FamilyForm } from "./family-form"
import { requireAdminPage } from "@/lib/viewer"

export default async function FamiliasPage() {
  await requireAdminPage()

  const families = await prisma.family.findMany({
    orderBy: [{ order: "asc" }, { name: "asc" }],
  })
  const activeCount = families.filter((family) => family.active).length

  const estado = (family: Familia, className?: string) => (
    <StatusDot tone={family.active ? "success" : "muted"} className={className}>
      {family.active ? "Activa" : "Inactiva"}
    </StatusDot>
  )
  const accionesDe = (family: Familia) => (
    <div className="flex items-center justify-end gap-1">
      <FormDialog
        title="Editar familia"
        description={`Actualiza la configuración de ${family.name}.`}
        label={`Editar ${family.name}`}
        mode="edit"
      >
        <FamilyForm
          action={updateFamily.bind(null, family.id)}
          submitLabel="Guardar cambios"
          modal
          initial={{
            name: family.name,
            order: family.order,
            hasSubmeter: family.hasSubmeter,
            active: family.active,
          }}
        />
      </FormDialog>
      <form action={deleteFamily}>
        <input type="hidden" name="id" value={family.id} />
        <DeleteButton />
      </form>
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Familias"
        description="Administra las unidades que comparten gastos y define cómo participa cada una en el consumo."
        eyebrow="Organización"
        action={
          <FormDialog
            title="Nueva familia"
            description="Registra una unidad y define su participación en el reparto mensual."
            label="Nueva familia"
          >
            <FamilyForm
              action={createFamily}
              submitLabel="Crear familia"
              modal
            />
          </FormDialog>
        }
      />

      {families.length === 0 ? (
        <EmptyState
          icon={IconoFamilias}
          title="Crea tu primera familia"
          description="Las familias son la base para repartir consumos, cargos y registrar pagos."
        />
      ) : (
        <DataPanel
          meta={[
            {
              icon: IconoFamilias,
              label: `${families.length} ${families.length === 1 ? "familia" : "familias"}`,
            },
            { icon: IconoActividad, label: `${activeCount} activas` },
          ]}
        >
          <MobileList className="@xl:hidden">
            {families.map((family) => (
              <MobileListItem
                key={family.id}
                leading={<Avatar name={family.name} size="sm" />}
                title={family.name}
                meta={family.hasSubmeter ? "Con sub-medidor" : "Paga el resto"}
                valueMeta={estado(family, "text-xs")}
                action={accionesDe(family)}
              />
            ))}
          </MobileList>
          <div className="hidden @xl:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Orden</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Sub-medidor</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="w-24 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {families.map((family) => (
                  <TableRow key={family.id}>
                    <TableCell className="text-muted-foreground">
                      {family.order}
                    </TableCell>
                    <TableCell className="font-medium">{family.name}</TableCell>
                    <TableCell>
                      {family.hasSubmeter ? (
                        <Badge variant="default">Con sub-medidor</Badge>
                      ) : (
                        <Badge variant="warning">Resto</Badge>
                      )}
                    </TableCell>
                    <TableCell>{estado(family)}</TableCell>
                    <TableCell>{accionesDe(family)}</TableCell>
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
