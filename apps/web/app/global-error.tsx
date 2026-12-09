"use client"

import { useEffect } from "react"

import "@workspace/ui/globals.css"
import { Button } from "@workspace/ui/components/button"

import { PantallaAviso } from "@/components/pantalla-aviso"

/**
 * Último recurso: un error en el layout raíz. Reemplaza todo el documento,
 * así que trae su propio <html>, los estilos y el título.
 */
export default function ErrorGlobal({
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
    <html lang="es">
      <body className="font-sans antialiased">
        <title>Algo salió mal · GastosFam</title>
        <PantallaAviso
          etiqueta="Error"
          titulo="Algo salió mal"
          acciones={
            <Button onClick={() => unstable_retry()}>Reintentar</Button>
          }
        >
          <p>No pudimos abrir GastosFam. Vuelve a intentarlo en un momento.</p>
          {error.digest ? (
            <p className="mt-2 text-xs">Código del error: {error.digest}</p>
          ) : null}
        </PantallaAviso>
      </body>
    </html>
  )
}
