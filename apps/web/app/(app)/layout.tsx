import { redirect } from "next/navigation"

import { Toaster } from "@workspace/ui/components/sonner"

import { auth } from "@/auth"
import { readFlash } from "@/lib/flash"
import { roleLabels } from "@/lib/labels"
import { prisma } from "@/lib/prisma"

import { BarraLateral, type Cuenta } from "./_components/barra-lateral"
import { CurrentSection } from "./_components/current-section"
import { FlashToast } from "./_components/flash-toast"
import { MobileNavigation } from "./_components/mobile-navigation"
import { ThemeToggle } from "./_components/theme-toggle"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session?.user) {
    redirect("/login")
  }
  const isAdmin = session.user.role === "ADMIN"
  const email = session.user.email ?? ""
  const cuenta: Cuenta = {
    nombre: session.user.name ?? email.split("@")[0] ?? "Usuario",
    correo: email,
    rol: roleLabels[session.user.role],
  }
  const [flashMessage, openPeriods] = await Promise.all([
    readFlash(),
    isAdmin ? prisma.period.count({ where: { status: "OPEN" } }) : 0,
  ])
  const counts = openPeriods ? { "/periodos": openPeriods } : undefined

  return (
    // Vidrio líquido: las luces del fondo quedan fijas y la página se
    // desplaza entera por encima. En escritorio, la barra lateral es un panel
    // de vidrio ahumado que se queda quieto; en celular va en un cajón. La
    // cabecera flota arriba y desenfoca lo que pasa por debajo.
    <div className="min-h-svh md:flex">
      <a
        href="#contenido"
        className="sr-only rounded-lg bg-background px-3 py-2 text-sm font-medium shadow-overlay focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60]"
      >
        Saltar al contenido
      </a>

      <aside
        className="hidden md:sticky md:top-0 md:block md:h-svh md:self-start"
        aria-label="Barra lateral"
      >
        <BarraLateral isAdmin={isAdmin} counts={counts} cuenta={cuenta} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 shrink-0">
          {/* Borde de desplazamiento en vez de una línea: el contenido se
              desenfoca y se desvanece al pasar por debajo. */}
          <div aria-hidden="true" className="scroll-edge" />
          <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <MobileNavigation
              isAdmin={isAdmin}
              counts={counts}
              cuenta={cuenta}
            />
            <div className="min-w-0 flex-1">
              <CurrentSection />
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main id="contenido" tabIndex={-1} className="flex-1 outline-none">
          <div className="mx-auto w-full max-w-[1280px] px-4 pt-4 pb-8 sm:px-6 sm:pt-6 sm:pb-10 lg:px-8">
            {children}
          </div>
        </main>
      </div>
      <Toaster />
      <FlashToast flash={flashMessage} />
    </div>
  )
}
