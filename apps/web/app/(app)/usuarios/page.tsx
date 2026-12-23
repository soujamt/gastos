import { IconoUsuarios } from "@workspace/ui/components/iconos"

import { Avatar, AvatarLabel } from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import { StatusDot } from "@workspace/ui/components/status-dot"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { roleLabels } from "@/lib/labels"
import { prisma } from "@/lib/prisma"

import { DataPanel } from "../_components/data-panel"
import { DeleteButton } from "../_components/delete-button"
import { FormDialog } from "../_components/form-dialog"
import { MobileList, MobileListItem } from "../_components/mobile-list"
import { PageHeader } from "../_components/page-header"
import { createUser, deleteUser, updateUser } from "./actions"
import { UserForm } from "./user-form"
import { requireAdminPage } from "@/lib/viewer"

export default async function UsuariosPage() {
  const { user: yo } = await requireAdminPage()

  const [users, families] = await Promise.all([
    prisma.user.findMany({
      orderBy: { email: "asc" },
      include: { family: { select: { name: true } } },
    }),
    prisma.family.findMany({
      // También la inactiva que ya tiene usuarios: si no se ofreciera, editar a
      // uno de ellos lo desvincularía.
      where: { OR: [{ active: true }, { users: { some: {} } }] },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ])
  const adminCount = users.filter((user) => user.role === "ADMIN").length
  type Usuario = (typeof users)[number]
  const esPropia = (id: number) => yo.id === String(id)

  const estado = (user: Usuario, className?: string) => (
    <StatusDot tone={user.active ? "success" : "muted"} className={className}>
      {user.active ? "Activo" : "Inactivo"}
    </StatusDot>
  )
  const accionesDe = (user: Usuario) => (
    <div className="flex items-center justify-end gap-1">
      <FormDialog
        title="Editar usuario"
        description={`Actualiza los datos y permisos de ${user.name ?? user.email}.`}
        label={`Editar ${user.email}`}
        mode="edit"
      >
        <UserForm
          action={updateUser.bind(null, user.id)}
          families={families}
          submitLabel="Guardar cambios"
          isEdit
          esPropia={esPropia(user.id)}
          modal
          initial={{
            email: user.email,
            name: user.name,
            role: user.role,
            familyId: user.familyId,
            active: user.active,
          }}
        />
      </FormDialog>
      {esPropia(user.id) ? null : (
        <form action={deleteUser}>
          <input type="hidden" name="id" value={user.id} />
          <DeleteButton confirmText="La cuenta perderá el acceso al sistema de forma permanente." />
        </form>
      )}
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Usuarios"
        description="Controla quién puede acceder, qué puede gestionar y a qué familia pertenece."
        eyebrow="Seguridad"
        action={
          <FormDialog
            title="Nuevo usuario"
            description="Crea una cuenta y asigna el nivel de acceso adecuado."
            label="Nuevo usuario"
          >
            <UserForm
              action={createUser}
              families={families}
              submitLabel="Crear usuario"
              modal
            />
          </FormDialog>
        }
      />

      <DataPanel
        meta={[
          {
            icon: IconoUsuarios,
            label: `${users.length} ${users.length === 1 ? "usuario" : "usuarios"}`,
          },
          {
            icon: IconoUsuarios,
            label: `${adminCount} ${adminCount === 1 ? "administrador" : "administradores"}`,
          },
        ]}
      >
        <MobileList className="@3xl:hidden">
          {users.map((user) => (
            <MobileListItem
              key={user.id}
              leading={<Avatar name={user.name ?? user.email} size="sm" />}
              title={
                <>
                  {user.name ?? user.email}
                  {esPropia(user.id) ? (
                    <Badge className="ml-2">Tú</Badge>
                  ) : null}
                </>
              }
              meta={
                <>
                  {user.name ? (
                    <span className="block">{user.email}</span>
                  ) : null}
                  {[roleLabels[user.role], user.family?.name]
                    .filter(Boolean)
                    .join(" · ")}
                </>
              }
              valueMeta={estado(user, "text-xs")}
              action={accionesDe(user)}
            />
          ))}
        </MobileList>
        <div className="hidden @3xl:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuario</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Familia</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-24 text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <span className="inline-flex items-center gap-2.5">
                      <AvatarLabel
                        name={user.name ?? user.email}
                        hint={user.name ? user.email : undefined}
                      />
                      {esPropia(user.id) ? <Badge>Tú</Badge> : null}
                    </span>
                  </TableCell>
                  <TableCell>{roleLabels[user.role]}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {user.family?.name ?? "—"}
                  </TableCell>
                  <TableCell>{estado(user)}</TableCell>
                  <TableCell>{accionesDe(user)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DataPanel>
    </div>
  )
}
