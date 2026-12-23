import type { ReactNode } from "react"

/** Junto al nombre, por qué esa familia o ese servicio es distinto: "(resto)". */
export function Aclaracion({ children }: { children: ReactNode }) {
  return (
    <span className="ml-2 text-xs font-normal text-muted-foreground">
      ({children})
    </span>
  )
}
