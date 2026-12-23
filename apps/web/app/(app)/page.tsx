import type { ComponentProps } from "react"
import Link from "next/link"
import {
  IconoActividad,
  IconoCalendario,
  IconoDinero,
  IconoFlechaDerecha,
  IconoLista,
  IconoMensajeCobro,
  IconoReportes,
  IconoTarjeta,
} from "@workspace/ui/components/iconos"

import { auth } from "@/auth"
import { Avatar } from "@workspace/ui/components/avatar"
import { buttonVariants } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { StatusDot } from "@workspace/ui/components/status-dot"
import { cn } from "@workspace/ui/lib/utils"
import { EnviarEstado } from "@/components/enviar-estado"
import { leerComoPagar } from "@/lib/como-pagar"
import { type DetalleDeDeuda, deudasPorMes, vieneDeAntes } from "@/lib/deudas"
import { rutaEstadoPublico } from "@/lib/enlace-estado"
import { ChargeStatus } from "@/lib/generated/prisma/enums"
import { monthLabels } from "@/lib/labels"
import { pasosDelMes, tocaAbrirOtroMes } from "@/lib/lista-del-mes"
import { origenDeLaPeticion } from "@/lib/origen"
import { carryOverPreview, suggestNextPeriod } from "@/lib/periods"
import { prisma } from "@/lib/prisma"
import { familyFilter, getViewer } from "@/lib/viewer"
import { enlaceWhatsApp, mensajeRecordatorio } from "@/lib/whatsapp"

import { ChargeStatusDot } from "./_components/charge-status"
import { FormDialog } from "./_components/form-dialog"
import { ListaDelMes } from "./_components/lista-del-mes"
import { createPeriod } from "./periodos/actions"
import { PeriodForm } from "./periodos/period-form"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})

const shortDate = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "short",
  // Los pagos se guardan a medianoche UTC (ver lib/fechas.ts).
  timeZone: "UTC",
})

export default async function DashboardPage() {
  const session = await auth()
  const { familyScope, isAdmin, isFamily } = await getViewer()

  const [
    families,
    services,
    openPeriods,
    latestPeriod,
    recentPayments,
    suggested,
    carryOver,
  ] = await Promise.all([
    prisma.family.count({ where: { active: true } }),
    prisma.service.count({ where: { active: true } }),
    prisma.period.count({ where: { status: "OPEN" } }),
    prisma.period.findFirst({
      orderBy: [{ year: "desc" }, { month: "desc" }],
      include: {
        // Rol FAMILY: el resumen se limita a su propio estado de cuenta.
        statements: {
          where: familyFilter(familyScope),
          include: { family: { select: { name: true, order: true } } },
        },
      },
    }),
    prisma.payment.findMany({
      where: familyFilter(familyScope),
      orderBy: { paidAt: "desc" },
      take: 4,
      include: {
        family: { select: { name: true } },
        period: { select: { id: true, label: true } },
      },
    }),
    // Solo administración abre períodos.
    isAdmin ? suggestNextPeriod() : undefined,
    isAdmin ? carryOverPreview() : undefined,
  ])

  const totals = latestPeriod?.statements.reduce(
    (acc, statement) => {
      acc.billed +=
        Number(statement.chargesTotal) + Number(statement.carriedDebt)
      acc.paid += Number(statement.paymentsTotal)
      acc.pending += Math.max(0, Number(statement.balance))
      return acc
    },
    { billed: 0, paid: 0, pending: 0 }
  ) ?? { billed: 0, paid: 0, pending: 0 }

  // Quién debe qué en el período más reciente, en el orden de las familias.
  const balances = [...(latestPeriod?.statements ?? [])].sort(
    (a, b) =>
      a.family.order - b.family.order ||
      a.family.name.localeCompare(b.family.name)
  )

  // Seguimiento de deudas (solo administración): de qué meses es la deuda de
  // cada familia y un recordatorio por WhatsApp con el enlace a su estado de
  // cuenta.
  const [deudas, origen, comoPagar, pasos] =
    isAdmin && latestPeriod
      ? await Promise.all([
          deudasPorMes(
            balances.map((s) => s.familyId),
            latestPeriod
          ),
          origenDeLaPeticion(),
          leerComoPagar(),
          pasosDelMes(latestPeriod, balances),
        ])
      : [new Map<number, never>(), "", null, null]

  const collectionRate = totals.billed
    ? Math.min(100, Math.round((totals.paid / totals.billed) * 100))
    : 0
  const displayName =
    session?.user.name ?? session?.user.email?.split("@")[0] ?? "equipo"

  const indicadores = [
    { nombre: "Familias activas", valor: families },
    { nombre: "Servicios activos", valor: services },
    { nombre: "Períodos abiertos", valor: openPeriods },
  ]

  // Períodos, familias y servicios son rutas de gestión (requireAdminPage):
  // a los demás roles solo se les ofrece lo que pueden abrir.
  const ownStatement = isFamily ? latestPeriod?.statements[0] : undefined
  const nextSteps = [
    ...(isAdmin
      ? [
          {
            href: "/periodos",
            label: "Crear el primer período",
            detail: "Comienza el control mensual",
            icon: IconoCalendario,
          },
        ]
      : []),
    ...(latestPeriod && ownStatement
      ? [
          {
            href: `/estado/${latestPeriod.id}/${ownStatement.familyId}`,
            label: "Ver mi estado de cuenta",
            detail:
              Number(ownStatement.balance) > 0
                ? `Saldo ${soles.format(Number(ownStatement.balance))}${
                    latestPeriod.dueDate
                      ? `, hasta el ${shortDate.format(latestPeriod.dueDate)}`
                      : ` de ${latestPeriod.label}`
                  }`
                : `${latestPeriod.label} · al día`,
            icon: IconoLista,
          },
        ]
      : []),
    {
      href: "/pagos",
      label: isFamily ? "Ver mis pagos" : "Ver pagos",
      detail: `${recentPayments.length} movimientos recientes`,
      icon: IconoDinero,
    },
    {
      href: "/reportes",
      label: "Ver reportes",
      detail: "Consumo y saldos por período",
      icon: IconoReportes,
    },
  ]

  return (
    <div className="flex flex-col gap-7 lg:gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-[11px] font-bold tracking-[0.13em] text-primary-text uppercase">
            Resumen financiero
          </span>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.04em] sm:text-[2rem]">
            Hola, {displayName}
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Aquí tienes el estado de los gastos compartidos al día de hoy.
          </p>
        </div>
        {isAdmin ? (
          <NuevoPeriodo
            label="Abrir nuevo período"
            initial={suggested}
            carryOver={carryOver}
          />
        ) : null}
      </div>

      {/* Una sola cuadrícula para que las columnas queden alineadas: la lista
          del mes ocupa dos filas, junto a la cifra principal y los indicadores.
          grid-cols-1 fija la columna al ancho de la pantalla: sin ella crece
          con el texto más largo y el celular achica toda la página. */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr] xl:grid-rows-[1fr_auto]">
        <div className="relative isolate overflow-hidden rounded-2xl bg-hero p-6 text-white shadow-hero sm:p-8">
          {/* Luz suave desde la esquina y un filo claro arriba: profundidad sin
              adornos que compitan con la cifra. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_100%_0%,oklch(1_0_0/0.14),transparent_60%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] shadow-[inset_0_0_0_1px_oklch(1_0_0/0.08),inset_0_1px_0_oklch(1_0_0/0.24)]"
          />
          {/* La lista del mes puede ser más alta: los totales bajan con ella. */}
          <div className="relative flex h-full flex-col">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-[0.1em] text-white/65 uppercase">
                  {latestPeriod?.label ?? "Sin período registrado"}
                </p>
                <p className="mt-5 text-sm text-white/70">Saldo pendiente</p>
                <p className="mt-1 text-3xl font-semibold tracking-[-0.04em] tabular-nums sm:text-4xl">
                  {soles.format(totals.pending)}
                </p>
              </div>
              <div className="flex size-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15 ring-inset">
                <IconoTarjeta className="size-5" />
              </div>
            </div>

            <div className="min-h-8 flex-1" />
            <div className="grid grid-cols-2 gap-6 border-t border-white/15 pt-5 sm:grid-cols-3">
              <div>
                <p className="text-xs text-white/65">Total facturado</p>
                <p className="mt-1 font-semibold tabular-nums">
                  {soles.format(totals.billed)}
                </p>
              </div>
              <div>
                <p className="text-xs text-white/65">Total cobrado</p>
                <p className="mt-1 font-semibold tabular-nums">
                  {soles.format(totals.paid)}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs text-white/65">Avance</p>
                <p className="mt-1 font-semibold tabular-nums">
                  {collectionRate}% conciliado
                </p>
              </div>
            </div>

            {/* La tarjeta es oscura en los dos modos: su barra toma el color de
                fondo oscuro (`dark`), que se distingue con cualquier tema. */}
            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div
                className="dark h-full rounded-full bg-primary-text"
                style={{ width: `${collectionRate}%` }}
              />
            </div>
          </div>
        </div>

        {pasos && latestPeriod ? (
          <ListaDelMes
            mes={latestPeriod.label}
            pasos={pasos}
            className="xl:row-span-2"
          >
            {suggested && tocaAbrirOtroMes(latestPeriod) ? (
              <NuevoPeriodo
                label={`Abrir ${monthLabels[suggested.month - 1]} ${suggested.year}`}
                initial={suggested}
                carryOver={carryOver}
                className="mt-auto w-full"
              />
            ) : null}
          </ListaDelMes>
        ) : (
          <Card className="justify-between">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Próximos pasos</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Lo que conviene revisar ahora
                  </p>
                </div>
                <IconoActividad className="size-5 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {nextSteps.map(({ icon: Icon, ...item }) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-muted"
                >
                  <span className="flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary-text">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {item.label}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {item.detail}
                    </span>
                  </span>
                  <IconoFlechaDerecha className="size-4 text-muted-foreground transition-[translate,color] duration-150 ease-out group-hover:text-foreground motion-safe:group-hover:translate-x-0.5" />
                </Link>
              ))}
            </CardContent>
          </Card>
        )}

        <dl
          className={cn(
            "grid grid-cols-3 divide-x divide-border/70 rounded-2xl border border-transparent glass py-4",
            !pasos && "xl:col-span-2"
          )}
        >
          {indicadores.map(({ nombre, valor }) => (
            <div
              key={nombre}
              className="flex flex-col-reverse justify-end gap-0.5 px-4 sm:px-6"
            >
              <dt className="text-xs text-muted-foreground">{nombre}</dt>
              <dd className="text-xl font-semibold tracking-[-0.03em] tabular-nums">
                {valor}
              </dd>
            </div>
          ))}
        </dl>

        <Card className={cn(!isAdmin && "xl:col-span-2")}>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Actividad reciente</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Últimos pagos registrados en el sistema
              </p>
            </div>
            <Link
              href="/pagos"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "text-muted-foreground"
              )}
            >
              Ver todos
              <IconoFlechaDerecha />
            </Link>
          </CardHeader>
          <CardContent>
            {recentPayments.length ? (
              <div className="divide-y">
                {recentPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                      <IconoDinero className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-pretty break-words">
                        {payment.family.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {payment.period.label} ·{" "}
                        {shortDate.format(payment.paidAt)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">
                      {soles.format(Number(payment.amount))}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Los pagos registrados aparecerán aquí.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Saldo por familia: el total pendiente de arriba, desglosado. Solo
            para administración; cada familia ya ve su propio estado de cuenta
            en "Próximos pasos". */}
        {isAdmin && latestPeriod ? (
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Saldo por familia</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  {latestPeriod.label}
                </p>
              </div>
              <Link
                href={`/periodos/${latestPeriod.id}`}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "text-muted-foreground"
                )}
              >
                Ver período
                <IconoFlechaDerecha />
              </Link>
            </CardHeader>
            <CardContent>
              {balances.length ? (
                <div className="-mx-2 flex flex-col gap-1">
                  {balances.map((statement) => {
                    const balance = Number(statement.balance)
                    const deuda = deudas.get(statement.familyId)
                    const recordatorio = deuda
                      ? enlaceWhatsApp(
                          mensajeRecordatorio({
                            familia: statement.family.name,
                            saldo: balance,
                            deuda,
                            pago: { limite: latestPeriod.dueDate, comoPagar },
                            periodo: latestPeriod.label,
                            enlace: `${origen}${rutaEstadoPublico(latestPeriod.id, statement.familyId)}`,
                          })
                        )
                      : null
                    return (
                      // Toda la fila abre el estado de cuenta (el enlace del
                      // nombre la cubre con ::after); el recordatorio queda
                      // encima como su propio botón.
                      <div
                        key={statement.id}
                        className="relative flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted"
                      >
                        <Avatar name={statement.family.name} size="sm" />
                        <span className="min-w-0 flex-1">
                          <Link
                            href={`/estado/${latestPeriod.id}/${statement.familyId}`}
                            aria-label={`Estado de cuenta de ${statement.family.name}`}
                            className="block text-sm font-medium text-pretty break-words outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
                          >
                            {statement.family.name}
                          </Link>
                          {deuda && vieneDeAntes(deuda, latestPeriod.id) ? (
                            <StatusDot
                              tone={
                                statement.status === ChargeStatus.PARTIAL
                                  ? "warning"
                                  : "danger"
                              }
                              className={cn(
                                "flex max-w-full text-xs text-muted-foreground",
                                // En el celular baja a otro renglón en vez de
                                // cortar los meses; el punto queda en el primero.
                                "items-start whitespace-normal [&>:first-child]:mt-[0.3125rem]",
                                "sm:items-center sm:whitespace-nowrap sm:[&>:first-child]:mt-0"
                              )}
                            >
                              <span className="text-pretty sm:truncate">
                                {textoDeDeuda(deuda)}
                              </span>
                            </StatusDot>
                          ) : (
                            <ChargeStatusDot
                              status={statement.status}
                              className="flex text-xs text-muted-foreground"
                            />
                          )}
                        </span>
                        <span
                          className={cn(
                            "text-sm font-semibold tabular-nums",
                            balance <= 0 && "text-muted-foreground"
                          )}
                        >
                          {soles.format(Math.max(0, balance))}
                        </span>
                        {recordatorio ? (
                          <EnviarEstado
                            periodId={latestPeriod.id}
                            familyId={statement.familyId}
                            familia={statement.family.name}
                            mensajeHref={recordatorio}
                            esRecordatorio
                            aria-label={`Recordar a ${statement.family.name} su saldo por WhatsApp`}
                            title="Recordar por WhatsApp"
                            className={cn(
                              buttonVariants({
                                variant: "ghost",
                                size: "icon-sm",
                              }),
                              "relative z-10 text-muted-foreground hover:bg-[var(--glass-lens)]"
                            )}
                          >
                            <IconoMensajeCobro />
                          </EnviarEstado>
                        ) : (
                          <span
                            aria-hidden="true"
                            className="size-9 shrink-0"
                          />
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  Aún no hay cargos en {latestPeriod.label}. Regístralos en el
                  período para ver el saldo de cada familia.
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  )
}

/** Abrir un mes, desde la cabecera o al pie de la lista del anterior. */
function NuevoPeriodo({
  label,
  className,
  ...formulario
}: {
  label: string
  className?: string
} & Pick<ComponentProps<typeof PeriodForm>, "initial" | "carryOver">) {
  return (
    <FormDialog
      title="Nuevo período"
      description="Abre un ciclo para registrar consumos, cargos y pagos."
      label={label}
      className={className}
    >
      <PeriodForm
        action={createPeriod}
        submitLabel="Crear período"
        modal
        {...formulario}
      />
    </FormDialog>
  )
}

/** "Debe desde Octubre 2026 · 3 meses", contando solo lo que falta pagar. */
function textoDeDeuda({ meses, sinMes }: DetalleDeDeuda) {
  const primero = meses[0]?.mes
  if (!primero) return "Debe de meses anteriores"
  if (sinMes > 0) return `Debe desde antes de ${primero}`
  return meses.length > 1
    ? `Debe desde ${primero} · ${meses.length} meses`
    : `Debe desde ${primero}`
}
