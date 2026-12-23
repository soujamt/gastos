import { cn } from "@workspace/ui/lib/utils"
import type { ConsumoDeUnMes } from "@/lib/consumo"
import { monthLabels } from "@/lib/labels"

/**
 * El consumo de este mes junto a los anteriores. Son pocas barras y el
 * documento también se imprime: cada una lleva su número, sin eje ni nada que
 * dependa de pasar el cursor.
 */
export function ConsumoReciente({
  meses,
  unidad,
  className,
}: {
  meses: ConsumoDeUnMes[]
  unidad: string
  className?: string
}) {
  const maximo = Math.max(1, ...meses.map((m) => m.kwh ?? 0))
  const actual = meses.at(-1)

  return (
    <section
      className={cn("flex break-inside-avoid flex-col gap-3", className)}
    >
      <h2 className="text-sm font-semibold">Consumo de los últimos meses</h2>
      <figure className="flex flex-col gap-4 rounded-xl border p-4 sm:p-5 print:gap-3 print:p-4">
        <ol className="flex">
          {meses.map((mes) => {
            const nombre = monthLabels[mes.month - 1] ?? ""
            const esActual = mes === actual
            return (
              <li
                key={`${mes.year}-${mes.month}`}
                className="flex min-w-0 flex-1 flex-col items-center gap-2 text-xs"
              >
                <span className="sr-only">
                  {`${nombre} ${mes.year}: ${mes.kwh === null ? "sin medir" : `${mes.kwh} ${unidad}`}`}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-32 w-full flex-col items-center justify-end gap-1.5 border-b leading-4 tabular-nums print:h-24",
                    esActual ? "font-semibold" : "text-muted-foreground"
                  )}
                >
                  {mes.kwh ?? "—"}
                  {mes.kwh ? (
                    <span
                      className={cn(
                        "min-h-0.5 w-6 shrink-0 rounded-t-[4px] [print-color-adjust:exact]",
                        esActual ? "bg-primary-text" : "bg-muted-foreground/40"
                      )}
                      // Deja arriba el alto de su número.
                      style={{
                        height: `calc((100% - 1.375rem) * ${mes.kwh / maximo})`,
                      }}
                    />
                  ) : null}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    esActual ? "font-semibold" : "text-muted-foreground"
                  )}
                >
                  {nombre.slice(0, 3)}
                </span>
              </li>
            )
          })}
        </ol>
        <figcaption className="text-xs leading-5 text-pretty text-muted-foreground">
          {resumen(meses, unidad)} Cada mes va de una lectura del medidor a la
          siguiente, así que unos cubren más días que otros.
        </figcaption>
      </figure>
    </section>
  )
}

/**
 * Este mes frente al promedio de los anteriores. No se compara solo con el
 * último: si una lectura se toma tarde, un mes sube lo que el otro baja.
 */
function resumen(meses: ConsumoDeUnMes[], unidad: string) {
  const este = meses.at(-1)?.kwh ?? 0
  const anteriores = meses
    .slice(0, -1)
    .flatMap((m) => (m.kwh === null ? [] : [m.kwh]))
  const promedio = Math.round(
    anteriores.reduce((suma, kwh) => suma + kwh, 0) / anteriores.length
  )
  return anteriores.length === 1
    ? `Este mes: ${este} ${unidad}. El anterior: ${promedio} ${unidad}.`
    : `Este mes: ${este} ${unidad}. Promedio de los ${anteriores.length} anteriores: ${promedio} ${unidad}.`
}
