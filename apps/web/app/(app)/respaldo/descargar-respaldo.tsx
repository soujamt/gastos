"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { IconoCargando, IconoDescargar } from "@workspace/ui/components/iconos"

import { buttonVariants } from "@workspace/ui/components/button"

/** Cada cuánto se pregunta si terminó y hasta cuándo. */
const CADA_MS = 2000
const HASTA_MS = 60_000

/**
 * Descarga el respaldo. Es un enlace normal, para que el archivo llegue por el
 * navegador en cualquier equipo; mientras se arma, lo dice, y al terminar la
 * página muestra la fecha nueva.
 */
export function DescargarRespaldo({ ultimo }: { ultimo: number | null }) {
  const router = useRouter()
  /** El último que había al pedirlo; sin definir, si no se está descargando. */
  const [desde, setDesde] = useState<number | null>()
  const armando = desde !== undefined && desde === ultimo

  useEffect(() => {
    if (!armando) return
    const consulta = setInterval(() => router.refresh(), CADA_MS)
    const limite = setTimeout(() => setDesde(undefined), HASTA_MS)
    return () => {
      clearInterval(consulta)
      clearTimeout(limite)
    }
  }, [armando, router])

  return (
    // No es una página: con <Link> se pediría sola al pasar por encima.
    <a
      href="/api/respaldo"
      onClick={(e) => {
        // Un segundo toque lo bajaría dos veces.
        if (armando) e.preventDefault()
        else setDesde(ultimo)
      }}
      className={buttonVariants()}
    >
      {armando ? (
        <IconoCargando className="size-4 motion-safe:animate-spin" />
      ) : (
        <IconoDescargar className="size-4" />
      )}
      <span role="status">
        {armando ? "Preparando…" : "Descargar respaldo"}
      </span>
    </a>
  )
}
