"use client"

import { useEffect } from "react"

import { buttonVariants } from "@workspace/ui/components/button"
import { toast } from "@workspace/ui/components/sonner"
import { cn } from "@workspace/ui/lib/utils"

import type { Flash } from "@/lib/flash"

const FLASH_COOKIE = "gastosfam-flash"
// Un mismo aviso puede llegar en más de un render: se muestra una sola vez.
const shown = new Set<string>()

export function FlashToast({ flash }: { flash: Flash | null }) {
  useEffect(() => {
    if (!flash || shown.has(flash.id)) return
    shown.add(flash.id)

    document.cookie = `${FLASH_COOKIE}=; Max-Age=0; path=/; SameSite=Lax`

    if (flash.type === "error") {
      // Un error dice cómo resolverlo: se queda hasta que se cierre.
      toast.error(flash.message, {
        description: flash.description,
        duration: Infinity,
        closeButton: true,
      })
    } else {
      // El aviso viaja en una cookie que el navegador puede cambiar: solo se
      // enlaza a WhatsApp, lo único que la app pone ahí.
      const { action } = flash
      const enlace = action?.href.startsWith("https://wa.me/") ? action : null
      const id: string | number = toast.success(flash.message, {
        description: flash.description,
        ...(enlace && {
          // Más tiempo que un aviso común: hay algo que tocar.
          duration: 15_000,
          closeButton: true,
          action: (
            <a
              href={enlace.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => toast.dismiss(id)}
              className={cn(
                buttonVariants({ variant: "outline", size: "xs" }),
                "ml-auto"
              )}
            >
              {enlace.label}
            </a>
          ),
        }),
      })
    }
  }, [flash])

  return null
}
