"use client"

import * as React from "react"
import { IconoCheckCirculo, IconoError } from "@workspace/ui/components/iconos"
import { useTheme } from "next-themes"
import { Toaster as Sonner, toast, type ToasterProps } from "sonner"

/**
 * Avisos de la app (Sonner) con los colores del tema y los iconos de Remix,
 * la misma librería que el resto de la interfaz.
 */
function Toaster(props: ToasterProps) {
  const { resolvedTheme = "system" } = useTheme()

  return (
    <Sonner
      theme={resolvedTheme as ToasterProps["theme"]}
      position="bottom-right"
      containerAriaLabel="Avisos"
      icons={{
        success: (
          <IconoCheckCirculo className="size-[18px] text-emerald-600 dark:text-emerald-400" />
        ),
        error: <IconoError className="size-[18px] text-destructive" />,
      }}
      toastOptions={{
        closeButtonAriaLabel: "Cerrar aviso",
        classNames: {
          toast: "!glass-overlay !border-transparent !rounded-2xl !gap-2.5",
          title: "!font-medium",
          description: "!text-muted-foreground",
        },
      }}
      style={
        {
          "--normal-bg": "var(--glass-fill-strong)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "transparent",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster, toast }
