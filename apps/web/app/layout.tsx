import { Geist, Geist_Mono } from "next/font/google"
import type { Metadata, Viewport } from "next"
import { Analytics } from "@vercel/analytics/next"

import "@workspace/ui/globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { leerColorSistema } from "@/lib/apariencia"
import { estilosDe } from "@/lib/paletas"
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

// La barra del navegador (y la de estado, instalada) toma el fondo de la app.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f6fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0c11" },
  ],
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
        <Analytics />
      </body>
    </html>
  )
}
