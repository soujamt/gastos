"use client"

import { createContext, useContext, useState, type ReactNode } from "react"

import { Button } from "@workspace/ui/components/button"
import { Tabs, TabsList, TabsTab } from "@workspace/ui/components/tabs"

// Solo tipos y componentes: un valor exportado desde un módulo "use client"
// llega al servidor como referencia, no como el valor.
export type Seccion = "lecturas" | "cargos" | "estado" | "pagos"

export type Pestana = {
  valor: Seccion
  nombre: string
  /** Nombre en el celular, donde las cuatro pestañas comparten el ancho. */
  corto?: string
  /** Cuántos registros hay (p. ej. pagos); no se muestra si es 0. */
  cuenta?: number
  /** Algo en la sección necesita revisión (deuda que no cuadra). */
  aviso?: boolean
}

const IrA = createContext<(seccion: Seccion) => void>(() => {})

/**
 * Las secciones del período, en pestañas para no recorrer una página larga.
 * La elegida queda en la URL (?seccion=pagos) con replaceState: sobrevive a
 * una recarga y a las acciones del servidor, sin una navegación por clic.
 * Los paneles se montan todos (keepMounted) para no perder lo escrito en un
 * formulario al cambiar de pestaña.
 */
export function SeccionesPeriodo({
  inicial,
  pestanas,
  children,
}: {
  inicial: Seccion
  pestanas: Pestana[]
  children: ReactNode
}) {
  const [actual, setActual] = useState<Seccion>(inicial)

  function ir(seccion: Seccion) {
    setActual(seccion)
    const url = new URL(window.location.href)
    url.searchParams.set("seccion", seccion)
    window.history.replaceState(null, "", url)
  }

  return (
    <IrA value={ir}>
      <Tabs value={actual} onValueChange={(valor) => ir(valor as Seccion)}>
        {/* Los paneles ya están montados: abrir al enfocar no tiene demora. */}
        <TabsList aria-label="Secciones del período" activateOnFocus>
          {pestanas.map((p) => (
            <TabsTab key={p.valor} value={p.valor}>
              {p.corto ? (
                <>
                  <span className="sm:hidden">{p.corto}</span>
                  <span className="max-sm:hidden">{p.nombre}</span>
                </>
              ) : (
                p.nombre
              )}
              {p.cuenta ? (
                <span className="rounded-full bg-foreground/[0.07] px-1.5 text-[11px] leading-5 tabular-nums">
                  {p.cuenta}
                </span>
              ) : null}
              {p.aviso ? (
                <>
                  <span
                    aria-hidden
                    className="size-1.5 shrink-0 rounded-full bg-amber-500"
                  />
                  <span className="sr-only">(revisar)</span>
                </>
              ) : null}
            </TabsTab>
          ))}
        </TabsList>
        {children}
      </Tabs>
    </IrA>
  )
}

/** Botón que abre otra sección, para los estados vacíos. */
export function IrASeccion({
  seccion,
  children,
}: {
  seccion: Seccion
  children: ReactNode
}) {
  const ir = useContext(IrA)
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => ir(seccion)}
    >
      {children}
    </Button>
  )
}
