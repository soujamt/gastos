import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { BrandLogo } from "@/components/brand-logo"

import { LoginForm } from "./login-form"
import { VistaPrevia } from "./vista-previa"

export default async function LoginPage() {
  const session = await auth()
  if (session?.user) {
    redirect("/")
  }

  return (
    // Vidrio líquido sobre luces de color. En escritorio, a la izquierda la
    // marca y una vista de la app; a la derecha la tarjeta de ingreso. En el
    // celular, la marca centrada y la tarjeta.
    <main className="min-h-svh overflow-clip">
      <div className="mx-auto grid min-h-svh w-full max-w-6xl items-center gap-12 px-5 py-10 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-12">
        <section
          aria-label="GastosFam"
          className="hidden flex-col gap-10 lg:flex"
        >
          <div className="flex animate-enter items-center gap-3">
            <BrandLogo size={44} />
            <div>
              <div className="font-semibold tracking-[-0.02em]">GastosFam</div>
              <div className="text-xs text-muted-foreground">
                Finanzas compartidas
              </div>
            </div>
          </div>

          <div className="animate-enter [animation-delay:50ms]">
            <p className="text-xs font-bold tracking-[0.14em] text-primary-text uppercase">
              Claridad para todos
            </p>
            <p className="mt-4 text-[2.75rem] leading-[1.05] font-semibold tracking-[-0.045em] xl:text-5xl">
              Cada consumo claro.
              <br />
              <span className="text-primary-text">Cada pago en orden.</span>
            </p>
            <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">
              Centraliza recibos, lecturas y abonos en un solo lugar para que el
              reparto familiar sea transparente y fácil de gestionar.
            </p>
          </div>

          <VistaPrevia />
        </section>

        <section className="flex flex-col items-center">
          <div className="mb-8 flex animate-enter flex-col items-center text-center lg:hidden">
            <BrandLogo
              size={60}
              className="shadow-[0_10px_28px_-10px_color-mix(in_oklch,var(--primary)_60%,transparent)]"
            />
            <p className="mt-3 text-lg font-semibold tracking-[-0.02em]">
              GastosFam
            </p>
            <p className="text-xs text-muted-foreground">
              Finanzas compartidas
            </p>
          </div>
          <LoginForm />
        </section>
      </div>
    </main>
  )
}
