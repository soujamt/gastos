"use client"

import { useEffect } from "react"
import Link from "next/link"

import { Button, buttonVariants } from "@workspace/ui/components/button"

import { PantallaAviso } from "@/components/pantalla-aviso"

/**
 * Error al cargar una página fuera del panel (login, estado de cuenta) o en
 * el propio layout del panel. El código (digest) es el mismo que queda en los
 * registros del servidor, para encontrar el error exacto.
 */
export default function ErrorDePagina({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <PantallaAviso
      etiqueta="Error"
      titulo="Algo salió mal"
      acciones={
        <>
          <Button onClick={() => unstable_retry()}>Reintentar</Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Ir al inicio
          </Link>
        </>
      }
    >
      <p>No pudimos cargar esta página. Vuelve a intentarlo en un momento.</p>
      {error.digest ? (
        <p className="mt-2 text-xs">Código del error: {error.digest}</p>
      ) : null}
    </PantallaAviso>
  )
}
