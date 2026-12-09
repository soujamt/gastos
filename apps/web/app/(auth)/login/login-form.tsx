"use client"

import { useActionState } from "react"
import { Button } from "@workspace/ui/components/button"
import {
  FloatingInput,
  FloatingPasswordInput,
} from "@workspace/ui/components/floating-field"
import {
  IconoCandado,
  IconoCorreo,
  IconoFlechaDerecha,
} from "@workspace/ui/components/iconos"

import { login } from "../actions"

export function LoginForm() {
  const [error, formAction, pending] = useActionState(login, undefined)

  return (
    <div className="w-full max-w-md">
      <div className="animate-enter">
        <p className="text-[11px] font-bold tracking-[0.13em] text-primary-text uppercase">
          Bienvenido de nuevo
        </p>
        <h2 className="mt-2 text-3xl font-semibold tracking-[-0.045em]">
          Ingresa a tu cuenta
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Usa tus credenciales para continuar al panel de administración.
        </p>
      </div>

      <div className="mt-8 animate-enter rounded-2xl border border-transparent bg-card p-5 shadow-surface [animation-delay:100ms] sm:p-7">
        <form action={formAction} className="flex flex-col gap-4">
          <FloatingInput
            id="email"
            name="email"
            type="email"
            label="Correo electrónico"
            icon={IconoCorreo}
            hint="nombre@ejemplo.com"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
          />
          <FloatingPasswordInput
            id="password"
            name="password"
            label="Contraseña"
            icon={IconoCandado}
            autoComplete="current-password"
            required
          />
          {error ? (
            <p
              className="rounded-xl bg-destructive/8 px-3.5 py-3 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={pending}
            className="mt-1 w-full"
            size="lg"
          >
            {pending ? "Ingresando…" : "Ingresar"}
            {!pending ? <IconoFlechaDerecha /> : null}
          </Button>
        </form>
      </div>
      <p className="mt-5 animate-enter text-center text-xs text-muted-foreground [animation-delay:200ms]">
        Tu sesión está protegida y es exclusiva para usuarios autorizados.
      </p>
    </div>
  )
}
