"use client"

import { useEffect } from "react"
import Link from "next/link"

import { Button, buttonVariants } from "@workspace/ui/components/button"
import { EmptyState } from "@workspace/ui/components/empty-state"
import { IconoAlerta } from "@workspace/ui/components/iconos"

/**
 * Error al cargar una sección del panel: la barra lateral sigue ahí, así que
 * se puede reintentar o irse a otra sección. El código (digest) es el mismo
 * que queda en los registros del servidor.
 */
export default function ErrorDeSeccion({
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
    <EmptyState
      icon={IconoAlerta}
      title="Algo salió mal"
      description="No pudimos cargar esta sección. Vuelve a intentarlo en un momento."
      action={
        <div className="flex flex-col items-center gap-4">
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" onClick={() => unstable_retry()}>
              Reintentar
            </Button>
            <Link
              href="/"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Ir al inicio
            </Link>
          </div>
          {error.digest ? (
            <p className="text-xs text-muted-foreground">
              Código del error: {error.digest}
            </p>
          ) : null}
        </div>
      }
    />
  )
}
