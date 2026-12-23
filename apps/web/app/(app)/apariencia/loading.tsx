import { Skeleton } from "@workspace/ui/components/skeleton"

/** La forma de Apariencia: cabecera y dos secciones de ajustes. */
export default function Loading() {
  return (
    <div
      role="status"
      className="flex [animation:enter-fade_200ms_ease-out_150ms_both] flex-col gap-8"
    >
      <span className="sr-only">Cargando…</span>

      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-48 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>

      <div className="flex flex-col divide-y [&>*]:py-8 [&>*:first-child]:pt-0">
        {["h-44", "h-[50rem]"].map((alto) => (
          <div
            key={alto}
            className="grid grid-cols-1 gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10"
          >
            <div className="flex items-start gap-3.5 lg:flex-col lg:gap-4">
              <Skeleton className="size-10 shrink-0 rounded-xl" />
              <div className="flex w-full flex-col gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-full max-w-56" />
                <Skeleton className="h-3 w-40" />
              </div>
            </div>
            <Skeleton className={`${alto} rounded-2xl`} />
          </div>
        ))}
      </div>
    </div>
  )
}
