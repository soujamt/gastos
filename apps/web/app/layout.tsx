import { Geist, Geist_Mono } from "next/font/google"
import type { Metadata, Viewport } from "next"
import { Analytics } from "@vercel/analytics/next"

import "@workspace/ui/globals.css"
import { DestrabarEsperas } from "@/components/destrabar-esperas"
import { ThemeProvider } from "@/components/theme-provider"
import { leerColorSistema } from "@/lib/apariencia"
import { barraDelNavegador, estilosDe } from "@/lib/paletas"
import { cn } from "@workspace/ui/lib/utils"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: {
    default: "GastosFam",
    template: "%s · GastosFam",
  },
  description:
    "Control claro y compartido de servicios, consumos y pagos familiares.",
  applicationName: "GastosFam",
  // Instalada en el iPhone (Compartir → Agregar a inicio) se abre como app.
  appleWebApp: { capable: true, title: "GastosFam", statusBarStyle: "default" },
}

// La barra del navegador (y la de estado, instalada) toma el fondo de la app,
// que un tema completo como Coral entibia.
export async function generateViewport(): Promise<Viewport> {
  const barra = barraDelNavegador(await leerColorSistema())
  return {
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: barra.claro },
      { media: "(prefers-color-scheme: dark)", color: barra.oscuro },
    ],
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const colorSistema = await leerColorSistema()

  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        geist.variable
      )}
    >
      <body>
        {/* El color del sistema elegido en Apariencia; la página lo reescribe
            para previsualizar antes de guardar. Vacío con el predeterminado. */}
        <style
          id="estilos-apariencia"
          dangerouslySetInnerHTML={{ __html: estilosDe(colorSistema) }}
        />
        <ThemeProvider>{children}</ThemeProvider>
        <DestrabarEsperas />
        <Analytics />
      </body>
    </html>
  )
}
