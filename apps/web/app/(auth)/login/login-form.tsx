"use client"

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
import { useFormulario } from "@/hooks/use-formulario"

import { login } from "../actions"

export function LoginForm() {
  const [state, formulario, pending] = useFormulario(
    login,
    undefined,
    "ingresar"
  )

  return (
    <div className="relative w-full max-w-md">
      {/* Luces detrás de la tarjeta: el vidrio esmerilado deja ver su color. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 -z-10 size-80 animate-enter rounded-full bg-[radial-gradient(closest-side,var(--orb-1)_30%,transparent)] sm:-right-28 sm:size-96"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-20 -z-10 size-72 animate-enter rounded-full bg-[radial-gradient(closest-side,var(--orb-2)_30%,transparent)] [animation-delay:100ms] sm:-left-28 sm:size-80"
      />

      <div className="animate-enter rounded-3xl border border-transparent glass p-6 [--glass-blur:32px] [--glass-shadow:var(--glass-shadow-overlay)] [animation-delay:100ms] sm:p-8">
        <p className="text-[11px] font-bold tracking-[0.13em] text-primary-text uppercase">
          Bienvenido de nuevo
        </p>
        <h1 className="mt-2 text-[1.75rem] leading-tight font-semibold tracking-[-0.04em]">
          Ingresa a tu cuenta
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Usa tus credenciales para continuar al panel de administración.
        </p>

        <form {...formulario} className="mt-7 flex flex-col gap-4">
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
          {state?.error ? (
            <p
              className="rounded-xl bg-destructive/8 px-3.5 py-3 text-sm text-destructive"
              role="alert"
            >
              {state.error}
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
      {/* Va sobre una de las luces: el gris secundario no se leería encima. */}
      <p className="mt-6 animate-enter text-center text-xs leading-5 text-balance text-foreground/75 [animation-delay:200ms]">
        <IconoCandado className="mr-1 inline size-3.5 align-[-2px]" />
        Tu sesión está protegida y es exclusiva para usuarios autorizados.
      </p>
    </div>
  )
}
