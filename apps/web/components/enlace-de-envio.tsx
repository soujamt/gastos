"use client"

import { type ComponentProps, useTransition } from "react"

/** Abre WhatsApp con el mensaje escrito y lo anota como enviado. */
export function EnlaceDeEnvio({
  alEnviar,
  ...props
}: Omit<ComponentProps<"a">, "target" | "rel" | "onClick"> & {
  alEnviar: () => Promise<void>
}) {
  const [, startTransition] = useTransition()
  return (
    <a
      {...props}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        startTransition(async () => {
          // Al pasar a WhatsApp el celular puede cortar la respuesta. La marca
          // ya se guardó en el servidor: no hay nada que avisar.
          await alEnviar().catch(() => {})
        })
      }
    />
  )
}
