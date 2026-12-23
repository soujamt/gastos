import type { ReactNode } from "react"
import Link from "next/link"
import {
  IconoCheckCirculo,
  IconoFlechaDerecha,
} from "@workspace/ui/components/iconos"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { cn } from "@workspace/ui/lib/utils"
import type { Paso } from "@/lib/lista-del-mes"

/**
 * Lo que toca hacer en el mes, en orden. Lo hecho se resume en su nombre y lo
 * pendiente dice qué falta; el siguiente paso lleva el color del sistema.
 */
export function ListaDelMes({
  mes,
  pasos,
  children,
  className,
}: {
  mes: string
  pasos: Paso[]
  /** Al pie: abrir el mes siguiente, cuando toca. */
  children?: ReactNode
  className?: string
}) {
  const hechos = pasos.filter((p) => p.falta === null).length
  const siguiente = pasos.find((p) => p.falta !== null)

  return (
    <Card className={cn("gap-3", className)}>
      <CardHeader>
        <CardTitle className="text-base">Lista de {mes}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {siguiente
            ? `${hechos} de ${pasos.length} pasos listos`
            : "Todo listo"}
        </p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <ol className="-mx-2 flex flex-col">
          {pasos.map((paso) => (
            <li key={paso.titulo}>
              <Link
                href={paso.href}
                className="group flex min-h-11 items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted sm:min-h-0 sm:py-2"
              >
                {paso.falta === null ? (
                  <IconoCheckCirculo className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-5 shrink-0 scale-85 items-center justify-center rounded-full border-2",
                      paso === siguiente
                        ? "border-primary-text"
                        : "border-muted-foreground/35"
                    )}
                  >
                    {paso === siguiente ? (
                      <span className="size-2 rounded-full bg-primary-text" />
                    ) : null}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="sr-only">
                    {paso.falta === null ? "Listo: " : "Pendiente: "}
                  </span>
                  <span
                    className={cn(
                      "text-sm leading-5",
                      paso.falta === null
                        ? "text-muted-foreground"
                        : "font-medium"
                    )}
                  >
                    {paso.titulo}
                  </span>
                  {paso.falta ? (
                    <span className="block text-xs leading-4.5 text-pretty text-muted-foreground">
                      {paso.falta}
                    </span>
                  ) : null}
                </span>
                <IconoFlechaDerecha className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-0 transition-[translate,opacity] duration-150 ease-out group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ol>
        {children}
      </CardContent>
    </Card>
  )
}
