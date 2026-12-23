"use client"

import { type ComponentProps, type ReactNode, useRef } from "react"
import { useFormStatus } from "react-dom"

import { Button } from "@workspace/ui/components/button"

/** Dos toques más seguidos que esto son uno solo. */
const DOBLE_TOQUE_MS = 1000

/**
 * Cierra o reabre un mes. Dice que está guardando, para que nadie lo toque otra
 * vez por si no respondió; y si aun así llegan dos toques seguidos, el segundo
 * no cuenta: el botón ya haría lo contrario.
 */
export function BotonDeEstado({
  guardando,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "type" | "disabled" | "onClick"> & {
  /** Lo que muestra mientras guarda. Sin esto, solo se atenúa. */
  guardando?: ReactNode
}) {
  const { pending } = useFormStatus()
  const ultimoToque = useRef(-Infinity)

  return (
    <Button
      {...props}
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (e.timeStamp - ultimoToque.current < DOBLE_TOQUE_MS) {
          e.preventDefault()
        }
        ultimoToque.current = e.timeStamp
      }}
    >
      {pending ? (guardando ?? children) : children}
    </Button>
  )
}
