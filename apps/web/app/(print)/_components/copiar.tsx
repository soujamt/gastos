"use client"

import { useEffect, useState, useTransition } from "react"
import { IconoCheck, IconoCopiar } from "@workspace/ui/components/iconos"

import { Button } from "@workspace/ui/components/button"

/** Copia un texto y avisa por unos segundos que ya está copiado. */
function useCopiar(texto: string, aviso: string) {
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    if (!copiado) return
    const temporizador = setTimeout(() => setCopiado(false), 2500)
    return () => clearTimeout(temporizador)
  }, [copiado])

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
    } catch {
      // Sin permiso de portapapeles (o fuera de HTTPS): se muestra el texto
      // seleccionado para copiarlo a mano.
      window.prompt(aviso, texto)
    }
  }

  return { copiado, copiar }
}

/** Copia el enlace público del estado de cuenta, para pegarlo donde haga falta. */
export function CopiarEnlace({
  enlace,
  alCopiar,
}: {
  enlace: string
  /** Se copia para mandarlo: queda anotado como enviado. */
  alCopiar: () => Promise<void>
}) {
  const { copiado, copiar } = useCopiar(
    enlace,
    "Copia el enlace del estado de cuenta:"
  )
  const [, startTransition] = useTransition()
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          copiar()
          startTransition(async () => {
            await alCopiar().catch(() => {})
          })
        }}
      >
        {copiado ? <IconoCheck /> : <IconoCopiar />}
        {copiado ? "Enlace copiado" : "Copiar enlace"}
      </Button>
      <Anuncio>{copiado ? "Enlace copiado al portapapeles." : ""}</Anuncio>
    </>
  )
}

/** Copia el celular al que se paga, para pegarlo en Yape o Plin. */
export function CopiarNumero({
  medio,
  numero,
}: {
  medio: string
  numero: string
}) {
  const { copiado, copiar } = useCopiar(numero, `Copia el número de ${medio}:`)
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="xs"
        onClick={copiar}
        aria-label={`Copiar el número de ${medio}`}
        className="h-9 px-3 sm:h-7 sm:px-2.5 print:hidden"
      >
        {copiado ? <IconoCheck /> : <IconoCopiar />}
        {copiado ? "Copiado" : "Copiar"}
      </Button>
      <Anuncio>{copiado ? "Número copiado al portapapeles." : ""}</Anuncio>
    </>
  )
}

function Anuncio({ children }: { children: string }) {
  return (
    <span role="status" aria-live="polite" className="sr-only">
      {children}
    </span>
  )
}
