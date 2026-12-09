"use client"

import { useEffect, useState } from "react"
import { IconoCheck, IconoCopiar } from "@workspace/ui/components/iconos"

import { Button } from "@workspace/ui/components/button"

/** Copia el enlace público del estado de cuenta, para pegarlo donde haga falta. */
export function CopiarEnlace({ enlace }: { enlace: string }) {
  const [copiado, setCopiado] = useState(false)

  // El aviso vuelve solo a "Copiar enlace" tras unos segundos.
  useEffect(() => {
    if (!copiado) return
    const temporizador = setTimeout(() => setCopiado(false), 2500)
    return () => clearTimeout(temporizador)
  }, [copiado])

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
    } catch {
      // Sin permiso de portapapeles (o fuera de HTTPS): se muestra el enlace
      // seleccionado para copiarlo a mano.
      window.prompt("Copia el enlace del estado de cuenta:", enlace)
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={copiar}>
        {copiado ? (
          <IconoCheck className="size-4" />
        ) : (
          <IconoCopiar className="size-4" />
        )}
        {copiado ? "Enlace copiado" : "Copiar enlace"}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {copiado ? "Enlace copiado al portapapeles." : ""}
      </span>
    </>
  )
}
