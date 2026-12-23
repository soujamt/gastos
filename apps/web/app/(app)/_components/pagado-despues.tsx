import { cn } from "@workspace/ui/lib/utils"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

/** De lo pagado de un mes, lo que se anotó en los siguientes. Va bajo el monto. */
export function PagadoDespues({
  monto,
  className,
}: {
  monto: number
  className?: string
}) {
  if (monto <= 0) return null
  return (
    <span className={cn("block", className)}>
      {soles.format(monto)} después
    </span>
  )
}
