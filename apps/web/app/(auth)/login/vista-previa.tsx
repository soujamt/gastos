import {
  IconoCheckCirculo,
  IconoServicios,
} from "@workspace/ui/components/iconos"

/** Un reparto de ejemplo: montos ilustrativos, no son datos de nadie. */
const REPARTO = [
  { nombre: "Familia 1", monto: 118.7, color: "var(--chart-2)" },
  { nombre: "Familia 2", monto: 109.3, color: "var(--chart-3)" },
  { nombre: "Familia 3", monto: 84.4, color: "var(--chart-4)" },
]
const TOTAL = REPARTO.reduce((suma, familia) => suma + familia.monto, 0)
const COBRADO = 212.4

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

const porcentaje = (monto: number) => Math.round((monto / TOTAL) * 100)

/**
 * La app en una imagen, junto al login: un recibo de luz repartido entre tres
 * familias, lo cobrado del mes y un estado de cuenta enviado. Tarjetas de
 * vidrio sobre luces de color, para que se note el material. Es decorativa
 * (aria-hidden) y sus montos son de ejemplo.
 */
export function VistaPrevia() {
  return (
    <div
      aria-hidden="true"
      className="relative w-full max-w-[32rem] pt-5 pb-16 select-none"
    >
      <div className="absolute top-0 -left-12 size-80 animate-enter rounded-full bg-[radial-gradient(closest-side,var(--orb-3)_30%,transparent)]" />
      <div className="absolute right-0 -bottom-4 size-72 animate-enter rounded-full bg-[radial-gradient(closest-side,var(--orb-2)_30%,transparent)] [animation-delay:100ms]" />

      <div className="relative w-[22rem]">
        <div className="animate-enter rounded-3xl border border-transparent glass p-5 [animation-delay:150ms]">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/15 text-primary-text">
              <IconoServicios className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Recibo de luz</span>
              <span className="block text-xs text-muted-foreground">
                248 kWh · 30 días
              </span>
            </span>
            <span className="rounded-full bg-[var(--glass-lens)] px-2.5 py-1 text-[11px] font-medium shadow-xs">
              Este mes
            </span>
          </div>

          <p className="mt-5 text-3xl font-semibold tracking-[-0.04em] tabular-nums">
            {soles.format(TOTAL)}
          </p>

          <div className="mt-4 flex h-2.5 gap-1">
            {REPARTO.map((familia) => (
              <span
                key={familia.nombre}
                className="h-full rounded-full"
                style={{
                  width: `${(familia.monto / TOTAL) * 100}%`,
                  background: familia.color,
                }}
              />
            ))}
          </div>

          <ul className="mt-4 flex flex-col gap-2.5 text-sm">
            {REPARTO.map((familia) => (
              <li key={familia.nombre} className="flex items-center gap-2.5">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: familia.color }}
                />
                <span className="flex-1 text-muted-foreground">
                  {familia.nombre}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {porcentaje(familia.monto)}%
                </span>
                <span className="w-20 text-right font-medium tabular-nums">
                  {soles.format(familia.monto)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="absolute -top-4 left-[calc(100%-9rem)] flex w-max animate-enter items-center gap-1.5 rounded-full border border-transparent glass-control px-3 py-1.5 text-xs font-medium [animation-delay:450ms]">
          <IconoCheckCirculo className="size-4 text-emerald-600 dark:text-emerald-400" />
          Estado enviado por WhatsApp
        </div>

        <div className="absolute top-[calc(100%-1rem)] left-[calc(100%-8rem)] flex w-[13.5rem] animate-enter items-center gap-3 rounded-3xl border border-transparent glass-overlay p-4 [animation-delay:300ms]">
          <Anillo pct={porcentaje(COBRADO)} />
          <span>
            <span className="block text-xs text-muted-foreground">
              Cobrado del mes
            </span>
            <span className="block text-lg font-semibold tracking-[-0.03em] tabular-nums">
              {soles.format(COBRADO)}
            </span>
          </span>
        </div>
      </div>
    </div>
  )
}

/** Avance en anillo: el trazo cubre el porcentaje del círculo. */
function Anillo({ pct }: { pct: number }) {
  const radio = 18
  const vuelta = 2 * Math.PI * radio

  return (
    <span className="relative flex size-12 shrink-0 items-center justify-center">
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
        <circle
          cx="22"
          cy="22"
          r={radio}
          fill="none"
          strokeWidth="4"
          className="stroke-foreground/10"
        />
        <circle
          cx="22"
          cy="22"
          r={radio}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          stroke="var(--chart-2)"
          strokeDasharray={`${(pct / 100) * vuelta} ${vuelta}`}
        />
      </svg>
      <span className="text-[11px] font-semibold tabular-nums">{pct}%</span>
    </span>
  )
}
