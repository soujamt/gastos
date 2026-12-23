"use client"

import Link from "next/link"

import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { DialogClose } from "@workspace/ui/components/dialog"
import {
  FloatingInput,
  FloatingPasswordInput,
  FloatingSelect,
} from "@workspace/ui/components/floating-field"
import { useFormulario } from "@/hooks/use-formulario"
import { Role } from "@/lib/generated/prisma/enums"
import { roleLabels } from "@/lib/labels"

import type { FormState } from "./actions"

type Initial = {
  email: string
  name: string | null
  role: string
  familyId: number | null
  active: boolean
}

export function UserForm({
  action,
  initial,
  families,
  submitLabel,
  isEdit = false,
  esPropia = false,
  modal = false,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>
  initial?: Initial
  families: { id: number; name: string }[]
  submitLabel: string
  isEdit?: boolean
  /** La cuenta de quien la edita: su rol y su acceso no se los cambia él. */
  esPropia?: boolean
  modal?: boolean
}) {
  const [state, formulario, pending] = useFormulario(action, undefined)

  const form = (
    <form {...formulario} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FloatingInput
          id="name"
          name="name"
          label="Nombre"
          hint="Ej. Ana Silva"
          defaultValue={initial?.name ?? ""}
          autoFocus={modal}
        />
        <FloatingInput
          id="email"
          name="email"
          type="email"
          label="Correo"
          hint="correo@ejemplo.com"
          defaultValue={initial?.email}
          autoCapitalize="none"
          spellCheck={false}
          required
        />
      </div>

      {esPropia ? (
        <>
          <input type="hidden" name="role" value={initial?.role} />
          <input type="hidden" name="active" value="on" />
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <FloatingSelect
              id="role"
              name="role"
              label="Rol de acceso"
              defaultValue={initial?.role ?? Role.FAMILY}
            >
              {Object.values(Role).map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </FloatingSelect>
            <FloatingSelect
              id="familyId"
              name="familyId"
              label="Familia vinculada"
              placeholder="Ninguna"
              defaultValue={initial?.familyId ?? ""}
            >
              <option value="">Ninguna</option>
              {families.map((family) => (
                <option key={family.id} value={family.id}>
                  {family.name}
                </option>
              ))}
            </FloatingSelect>
          </div>
          <p className="-mt-2 text-xs leading-5 text-muted-foreground">
            La familia vinculada solo se utiliza para cuentas con rol “Familia”.
          </p>
        </>
      )}

      <FloatingPasswordInput
        id="password"
        name="password"
        label={isEdit ? "Nueva contraseña (opcional)" : "Contraseña temporal"}
        hint={
          isEdit
            ? "Déjala vacía para conservar la actual"
            : "Mínimo 8 caracteres"
        }
        autoComplete="new-password"
        required={!isEdit}
      />

      {esPropia ? (
        <p className="text-xs leading-5 text-pretty text-muted-foreground">
          Es tu cuenta: solo otro administrador puede cambiar tu rol o quitarte
          el acceso.
        </p>
      ) : (
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="active"
            defaultChecked={initial?.active ?? true}
            className="size-4 accent-primary"
          />
          <span>
            <span className="font-medium">Acceso habilitado</span>
            <span className="ml-1.5 text-xs text-muted-foreground">
              puede iniciar sesión
            </span>
          </span>
        </label>
      )}

      {state?.error ? (
        <p
          className="rounded-xl bg-destructive/8 px-3.5 py-3 text-sm text-destructive"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}

      <div className="mt-1 flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
        {modal ? (
          <DialogClose render={<Button type="button" variant="outline" />}>
            Cancelar
          </DialogClose>
        ) : (
          <Link
            href="/usuarios"
            className={buttonVariants({ variant: "outline" })}
          >
            Cancelar
          </Link>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
        </Button>
      </div>
    </form>
  )

  return modal ? (
    form
  ) : (
    <Card className="max-w-2xl">
      <CardContent>{form}</CardContent>
    </Card>
  )
}
