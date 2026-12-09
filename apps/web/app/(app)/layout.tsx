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
    // En escritorio: la barra lateral sobre una carcasa oscura (igual en
    // ambos temas) y el contenido en un lienzo redondeado que se desplaza por
    // dentro. En celular, una página normal con la barra en un cajón.
    <div className="min-h-svh md:flex md:h-svh md:overflow-hidden md:bg-neutral-950">
      <a
        href="#contenido"
        className="sr-only rounded-lg bg-background px-3 py-2 text-sm font-medium shadow-overlay focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60]"
      >
        Saltar al contenido
      </a>

      <aside className="hidden md:block" aria-label="Barra lateral">
        <BarraLateral isAdmin={isAdmin} counts={counts} cuenta={cuenta} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
        <div className="flex min-h-0 flex-1 flex-col md:overflow-hidden md:rounded-2xl md:bg-background md:shadow-panel">
          <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-xl sm:px-6 md:static md:bg-transparent md:backdrop-blur-none [@media(prefers-reduced-transparency:reduce)]:bg-background">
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
          </header>
          <main
            id="contenido"
            tabIndex={-1}
            className="flex-1 outline-none md:min-h-0 md:overflow-y-auto md:overscroll-contain"
          >
            <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
              {children}
            </div>
          </main>
        </div>
      </div>
      <Toaster />
      <FlashToast flash={flashMessage} />
    </div>
  )
}
