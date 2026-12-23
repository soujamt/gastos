import type { ReactNode } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  IconoCandado,
  IconoCheckCirculo,
  IconoEstadoCuenta,
  IconoMensajeCobro,
  IconoReloj,
  IconoServicios,
  IconoTarjeta,
} from "@workspace/ui/components/iconos"

import { Avatar } from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Stat } from "@workspace/ui/components/stat"
import { TabsPanel } from "@workspace/ui/components/tabs"
import { cn } from "@workspace/ui/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { type Adelanto, adelantoDe, mesesDesde } from "@/lib/adelanto"
import { leerComoPagar } from "@/lib/como-pagar"
import { constanciasDePago } from "@/lib/constancias"
import { deudasQueNoCuadran, leerCuentas, vistosDesdeHoy } from "@/lib/deudas"
import { rutaEstadoPublico } from "@/lib/enlace-estado"
import { envioDe } from "@/lib/envios"
import { familiasDelMes, otrosServiciosDelMes } from "@/lib/familias-del-mes"
import { diaDeCalendario, ZONA_HORARIA } from "@/lib/fechas"
import { aFoto, CAMPOS_DE_FOTO } from "@/lib/fotos"
import { PeriodStatus, ServiceType } from "@/lib/generated/prisma/enums"
import { paymentMethodLabels } from "@/lib/labels"
import { lecturasPrevias, medidorPrevio } from "@/lib/lecturas"
import { origenDeLaPeticion } from "@/lib/origen"
import { familiasQuePagan, pagoInicial } from "@/lib/pagos"
import { previousPeriodOf } from "@/lib/periods"
import { prisma } from "@/lib/prisma"
import { repartoPorMedidor, roundToStep } from "@/lib/prorrateo"
import { mesesQueSiguen } from "@/lib/reparto-de-luz"
import { requireAdminPage } from "@/lib/viewer"
import { enlaceWhatsApp, mensajeEstadoDeCuenta } from "@/lib/whatsapp"

import { EnviarEstado } from "@/components/enviar-estado"

import { AccionesPago } from "../../_components/acciones-pago"
import { ChargeStatusDot } from "../../_components/charge-status"
import { FormDialog } from "../../_components/form-dialog"
import { MobileList, MobileListItem } from "../../_components/mobile-list"
import { PagadoDespues } from "../../_components/pagado-despues"
import {
  addPayment,
  carryForwardDebt,
  pullPreviousBalances,
  saveElectricity,
  saveOtherCharges,
  setPeriodStatus,
  updatePeriod,
} from "../actions"
import { BotonDeEstado } from "../boton-de-estado"
import { PeriodForm } from "../period-form"
import {
  ElectricityForm,
  type ElectricityInitial,
  type FotosDelMes,
} from "./electricity-form"
import {
  OtherChargesForm,
  type OtherChargesInitial,
} from "./other-charges-form"
import { PagoReciboForm } from "./pago-recibo-form"
import { PaymentForm } from "./payment-form"
import {
  IrASeccion,
  type Pestana,
  type Seccion,
  SeccionesPeriodo,
} from "./secciones"

const SECCIONES = [
  "lecturas",
  "cargos",
  "estado",
  "pagos",
] as const satisfies readonly Seccion[]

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

const longDate = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
})
// Un envío es un instante, no un día del calendario: se ve con la hora de Lima.
const diaEnLima = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  timeZone: ZONA_HORARIA,
})

export default async function PeriodoWorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ seccion?: string }>
}) {
  await requireAdminPage()

  const [{ id }, { seccion }] = await Promise.all([params, searchParams])
  const periodId = Number(id)
  if (!Number.isInteger(periodId)) notFound()

  const period = await prisma.period.findUnique({ where: { id: periodId } })
  if (!period) notFound()

  const [service, otherServices, families, cierres, cuentas, payments] =
    await Promise.all([
      prisma.service.findFirst({
        where: { type: ServiceType.METERED, active: true },
        orderBy: { id: "asc" },
      }),
      otrosServiciosDelMes(periodId),
      familiasDelMes(periodId),
      prisma.statement.findMany({
        where: { periodId },
        include: { family: { select: { name: true, order: true } } },
      }),
      leerCuentas(),
      prisma.payment.findMany({
        where: { periodId },
        include: { family: { select: { name: true } } },
        orderBy: { paidAt: "desc" },
      }),
    ])

  // Los saldos, como están hoy: un mes que se pagó después ya no se debe.
  const statements = vistosDesdeHoy(cierres, cuentas)

  // Cargos de servicios no medidos (agua, otros) ya registrados
  const otherCharges = await prisma.charge.findMany({
    where: { periodId, serviceId: { in: otherServices.map((s) => s.id) } },
  })
  const otherInitial: OtherChargesInitial = {
    debts: {},
    charges: {},
    equalTotals: {},
  }
  // El total de un servicio en partes iguales se reconstruye sumando sus cargos.
  for (const svc of otherServices.filter((s) => s.type === ServiceType.EQUAL)) {
    const total = otherCharges
      .filter((c) => c.serviceId === svc.id)
      .reduce((sum, c) => sum + Number(c.amount), 0)
    if (total > 0) otherInitial.equalTotals[svc.id] = String(total)
  }
  for (const st of statements) {
    otherInitial.debts[st.familyId] = String(Number(st.carriedDebt))
  }
  const equalIds = new Set(
    otherServices.filter((s) => s.type === ServiceType.EQUAL).map((s) => s.id)
  )
  for (const c of otherCharges) {
    if (equalIds.has(c.serviceId)) continue
    otherInitial.charges[`${c.serviceId}_${c.familyId}`] = String(
      Number(c.amount)
    )
  }

  statements.sort(
    (a, b) =>
      a.family.order - b.family.order ||
      a.family.name.localeCompare(b.family.name)
  )

  const [bill, readings, photos] = service
    ? await Promise.all([
        prisma.bill.findUnique({
          where: { periodId_serviceId: { periodId, serviceId: service.id } },
        }),
        prisma.reading.findMany({
          where: { periodId, serviceId: service.id },
        }),
        prisma.photo.findMany({
          where: { periodId, serviceId: service.id },
          select: CAMPOS_DE_FOTO,
        }),
      ])
    : [null, [], []]
  const fotos: FotosDelMes = Object.fromEntries(
    photos.map((p) => [p.slot, aFoto(p)])
  )

  const readingsInitial: ElectricityInitial["readings"] = {}
  for (const r of readings) {
    readingsInitial[r.familyId] = {
      previous: String(r.previous),
      current: String(r.current),
    }
  }

  const isOpen = period.status === PeriodStatus.OPEN
  const previous = await previousPeriodOf(period.year, period.month)
  // La lectura anterior sigue a la última de cada medidor. Se precarga en los
  // meses abiertos; uno cerrado muestra solo lo que tiene guardado.
  const [previas, previousMeter, siguen, previousStatements] =
    await Promise.all([
      service ? lecturasPrevias(service.id, period) : new Map<number, never>(),
      service ? medidorPrevio(service.id, period) : null,
      service && isOpen ? mesesQueSiguen(service.id, period) : [],
      previous
        ? prisma.statement.findMany({
            where: { periodId: previous.id },
            select: { familyId: true, balance: true },
          })
        : [],
    ])
  if (isOpen) {
    for (const [familyId, previa] of previas) {
      readingsInitial[familyId] ??= {
        previous: String(previa.current),
        current: "",
      }
    }
  }

  // Deuda anterior que ya no coincide con el saldo del mes previo (un pago
  // tardío o una edición a mano). Solo se avisa en períodos abiertos.
  const descuadres =
    isOpen && previous
      ? deudasQueNoCuadran(families, statements, previousStatements)
      : []

  const initial: ElectricityInitial = {
    totalAmount: bill ? bill.totalAmount.toString() : "",
    billedKwh: String(bill?.billedKwh ?? ""),
    issueDate: diaDeCalendario(bill?.issueDate),
    meterPrev: String(
      bill?.meterPrev ?? (isOpen ? previousMeter?.current : null) ?? ""
    ),
    meterCurr: String(bill?.meterCurr ?? ""),
    readingDate: diaDeCalendario(bill?.readingDate),
    totalMeterKwh: String(bill?.totalKwh ?? ""),
    readings: readingsInitial,
  }

  // Lo que se cobra por familia se redondea a soles enteros (igual que el
  // saldo), para que los KPIs cuadren: Total a cobrar = Pagado + Pendiente. Lo
  // que una pagó de más no baja lo que deben las otras: va aparte.
  const totals = statements.reduce(
    (acc, s) => {
      acc.porCobrar += roundToStep(
        Number(s.carriedDebt) + Number(s.chargesTotal)
      )
      acc.pagado += Number(s.paymentsTotal) + s.pagadoDespues
      acc.pendiente += Math.max(0, s.balance)
      acc.aFavor += Math.max(0, -s.balance)
      return acc
    },
    { porCobrar: 0, pagado: 0, pendiente: 0, aFavor: 0 }
  )

  const pagadoPct =
    totals.porCobrar > 0
      ? Math.min(100, Math.round((totals.pagado / totals.porCobrar) * 100))
      : null

  // Sin recibo de luz el período está por armar y se abre en las lecturas;
  // después, en el estado de cuenta, que es lo que más se consulta. ?seccion=
  // manda: la pestaña elegida sobrevive a una recarga.
  const seccionInicial: Seccion =
    SECCIONES.find((s) => s === seccion) ?? (bill ? "estado" : "lecturas")
  const pestanas: Pestana[] = [
    { valor: "lecturas", nombre: service?.name ?? "Lecturas" },
    {
      valor: "cargos",
      nombre: "Otros cargos",
      corto: "Cargos",
      aviso: descuadres.length > 0,
    },
    { valor: "estado", nombre: "Estado de cuenta", corto: "Saldos" },
    { valor: "pagos", nombre: "Pagos", cuenta: payments.length },
  ]

  // Cada estado de cuenta se puede mandar por WhatsApp, como imagen o con un
  // enlace de solo lectura, para las familias que no entran a la app.
  const [origen, constancias, comoPagar, desdeEsteMes] = await Promise.all([
    origenDeLaPeticion(),
    constanciasDePago(payments),
    leerComoPagar(),
    mesesDesde(period),
  ])

  const quienesPagan = familiasQuePagan(families, statements)
  const accionesDelPago = (p: (typeof payments)[number], compacto = false) => (
    <AccionesPago
      id={p.id}
      familia={p.family.name}
      periodo={period.label}
      pago={pagoInicial(p)}
      familias={quienesPagan}
      constancia={constancias.get(p.id)}
      compacto={compacto}
    />
  )
  const accionesDe = (s: (typeof statements)[number]) => (
    <AccionesEstado
      periodId={periodId}
      familyId={s.familyId}
      familia={s.family.name}
      mensajeHref={enlaceWhatsApp(
        mensajeEstadoDeCuenta({
          familia: s.family.name,
          periodo: period.label,
          cargos: Number(s.chargesTotal),
          deudaAnterior: Number(s.carriedDebt),
          pagado: Number(s.paymentsTotal),
          pagadoDespues: s.pagadoDespues,
          saldo: s.balance,
          esElUltimoMes: !s.ultimoMes,
          pago: { limite: period.dueDate, comoPagar },
          enlace: `${origen}${rutaEstadoPublico(periodId, s.familyId)}`,
        })
      )}
    />
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold tracking-[0.13em] text-primary-text uppercase">
            Espacio del período
          </span>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-[-0.035em] sm:text-[1.75rem]">
              {period.label}
            </h1>
            {isOpen ? (
              <Badge variant="warning">Abierto</Badge>
            ) : (
              <Badge variant="muted">Cerrado</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Consumo de {period.days} días
            {period.dueDate
              ? ` · pagar hasta el ${longDate.format(period.dueDate)}`
              : " · prorrateo de luz"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <form
            action={setPeriodStatus.bind(
              null,
              periodId,
              isOpen ? PeriodStatus.CLOSED : PeriodStatus.OPEN
            )}
          >
            <BotonDeEstado
              variant="outline"
              size="sm"
              guardando={isOpen ? "Cerrando…" : "Reabriendo…"}
            >
              {isOpen ? "Cerrar período" : "Reabrir período"}
            </BotonDeEstado>
          </form>
          {isOpen ? (
            <FormDialog
              title="Editar período"
              description={`Actualiza la configuración de ${period.label}.`}
              label="Editar período"
              mode="custom"
            >
              <PeriodForm
                action={updatePeriod.bind(null, periodId)}
                submitLabel="Guardar cambios"
                modal
                initial={{
                  year: period.year,
                  month: period.month,
                  days: period.days,
                  status: period.status,
                  dueDate: diaDeCalendario(period.dueDate),
                }}
              />
            </FormDialog>
          ) : null}
        </div>
      </div>

      {/* Resumen siempre visible, sobre las pestañas. En el celular es una
          grilla compacta para que las pestañas queden a mano. */}
      <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-transparent glass sm:hidden [&>div]:border-border/70 [&>div:nth-child(-n+2)]:border-b [&>div:nth-child(odd)]:border-r">
        <ResumenDato
          etiqueta="Total a cobrar"
          valor={soles.format(totals.porCobrar)}
        />
        <ResumenDato
          etiqueta="Pagado"
          valor={soles.format(totals.pagado)}
          nota={pagadoPct != null ? `${pagadoPct}%` : undefined}
        />
        <ResumenDato
          etiqueta="Pendiente"
          valor={soles.format(totals.pendiente)}
          nota={
            totals.aFavor > 0
              ? `${soles.format(totals.aFavor)} a favor`
              : undefined
          }
        />
        <ResumenDato etiqueta="Total kWh" valor={bill?.totalKwh ?? "—"} />
      </dl>
      <div className="hidden gap-3 sm:grid sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Total a cobrar"
          value={soles.format(totals.porCobrar)}
          icon={IconoTarjeta}
          hint={`${statements.length} familias`}
        />
        <Stat
          label="Pagado"
          value={soles.format(totals.pagado)}
          icon={IconoCheckCirculo}
          delta={
            pagadoPct != null
              ? { value: `${pagadoPct}%`, direction: "up", tone: "positive" }
              : undefined
          }
        />
        <Stat
          label="Pendiente"
          value={soles.format(totals.pendiente)}
          icon={IconoReloj}
          hint={
            totals.aFavor > 0
              ? `Aparte, hay ${soles.format(totals.aFavor)} a favor`
              : totals.pendiente > 0
                ? "Por conciliar"
                : "Todo conciliado"
          }
        />
        <Stat
          label="Total kWh"
          value={bill?.totalKwh ?? "—"}
          icon={IconoServicios}
          hint={`Consumo de ${period.days} días`}
        />
      </div>

      {families.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No hay familias activas. Agrégalas en{" "}
          <Link href="/familias" className="text-primary-text underline">
            Familias
          </Link>
          .
        </div>
      ) : (
        <SeccionesPeriodo inicial={seccionInicial} pestanas={pestanas}>
          <TabsPanel value="lecturas" keepMounted>
            {isOpen ? null : <AvisoCerrado mes={period.label} />}
            {service ? (
              <ElectricityForm
                // Como en Otros cargos: al guardar se rehace con lo que quedó
                // en la base (la lectura anterior deducida, por ejemplo).
                key={JSON.stringify(initial)}
                action={saveElectricity.bind(null, periodId)}
                periodId={periodId}
                serviceId={service.id}
                {...repartoPorMedidor(families, service.id)}
                initial={initial}
                fotos={fotos}
                previousReadings={Object.fromEntries(previas)}
                previousMeter={previousMeter}
                siguen={siguen}
                cerrado={!isOpen}
              />
            ) : (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                No hay un servicio medido activo. Crea uno de tipo “Medido (por
                consumo)” en{" "}
                <Link href="/servicios" className="text-primary-text underline">
                  Servicios
                </Link>
                .
              </div>
            )}
          </TabsPanel>

          <TabsPanel value="cargos" keepMounted>
            {isOpen ? null : <AvisoCerrado mes={period.label} />}
            {descuadres.length > 0 && previous ? (
              <div className="flex flex-col gap-3 rounded-xl bg-amber-500/10 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:text-amber-200">
                <div>
                  <p className="font-medium">
                    La deuda anterior no coincide con los saldos de{" "}
                    {previous.label}
                  </p>
                  <ul className="mt-1 flex flex-col gap-0.5 opacity-85">
                    {descuadres.map((d) => (
                      <li key={d.id}>
                        {d.name}: deuda anterior {soles.format(d.anotada)},
                        saldo de {previous.label} {soles.format(d.saldo)}
                      </li>
                    ))}
                  </ul>
                </div>
                <form action={pullPreviousBalances.bind(null, periodId)}>
                  <Button type="submit" variant="outline" size="sm">
                    Actualizar con los saldos de {previous.label}
                  </Button>
                </form>
              </div>
            ) : null}
            {otherServices.length === 0 ? (
              <div className="rounded-2xl border border-dashed glass-soft p-8 text-center text-sm text-muted-foreground">
                No hay servicios de monto fijo. Crea uno (por ejemplo, Agua) en{" "}
                <Link href="/servicios" className="text-primary-text underline">
                  Servicios
                </Link>{" "}
                para poder cobrarlo aquí.
              </div>
            ) : (
              <OtherChargesForm
                // El formulario guarda lo escrito en su propio estado. Si la
                // deuda o los cargos cambian en el servidor (al actualizar la
                // deuda anterior), se rehace con los valores nuevos; si no,
                // "Guardar" volvería a escribir los viejos.
                key={JSON.stringify(otherInitial)}
                action={saveOtherCharges.bind(null, periodId)}
                families={families}
                services={otherServices}
                initial={otherInitial}
                cerrado={!isOpen}
              />
            )}
          </TabsPanel>

          <TabsPanel value="estado" keepMounted>
            {statements.length === 0 ? (
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed glass-soft p-8 text-center text-sm text-muted-foreground">
                <p>
                  Todavía no hay estados de cuenta: se arman solos al guardar
                  los cargos del período.
                </p>
                {service ? (
                  <IrASeccion seccion="lecturas">
                    Ir a {service.name}
                  </IrASeccion>
                ) : null}
              </div>
            ) : (
              <>
                <div className="@container overflow-hidden rounded-2xl border border-transparent glass">
                  <MobileList className="@4xl:hidden">
                    {statements.map((s) => {
                      const total =
                        Number(s.chargesTotal) + Number(s.carriedDebt)
                      const pagado = Number(s.paymentsTotal) + s.pagadoDespues
                      return (
                        <MobileListItem
                          key={s.id}
                          leading={<Avatar name={s.family.name} size="sm" />}
                          title={s.family.name}
                          meta={
                            <>
                              Pagó {soles.format(pagado)} de{" "}
                              {soles.format(total)}
                              <PagadoDespues monto={s.pagadoDespues} />
                              <EstadoDeEnvio cuenta={s} />
                            </>
                          }
                          value={saldoDe(s)}
                          valueMeta={
                            <ChargeStatusDot
                              status={s.status}
                              className="text-xs"
                            />
                          }
                          action={accionesDe(s)}
                        />
                      )
                    })}
                  </MobileList>
                  <div className="hidden @4xl:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Familia</TableHead>
                          <TableHead className="text-right">Cargos</TableHead>
                          <TableHead className="text-right">
                            Deuda ant.
                          </TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead className="text-right">Pagado</TableHead>
                          <TableHead className="text-right">Saldo</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead className="w-24">
                            <span className="sr-only">Acciones</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {statements.map((s) => {
                          const cargos = Number(s.chargesTotal)
                          const deuda = Number(s.carriedDebt)
                          return (
                            <TableRow key={s.id}>
                              <TableCell className="font-medium">
                                {s.family.name}
                                <EstadoDeEnvio
                                  cuenta={s}
                                  className="text-xs font-normal text-muted-foreground"
                                />
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {soles.format(cargos)}
                              </TableCell>
                              <TableCell className="text-right text-muted-foreground tabular-nums">
                                {soles.format(deuda)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {soles.format(cargos + deuda)}
                              </TableCell>
                              <TableCell className="text-right text-emerald-600 tabular-nums dark:text-emerald-400">
                                {soles.format(
                                  Number(s.paymentsTotal) + s.pagadoDespues
                                )}
                                <PagadoDespues
                                  monto={s.pagadoDespues}
                                  className="text-xs text-muted-foreground"
                                />
                              </TableCell>
                              <TableCell className="text-right font-medium tabular-nums">
                                {saldoDe(s)}
                              </TableCell>
                              <TableCell>
                                <ChargeStatusDot status={s.status} />
                              </TableCell>
                              <TableCell className="text-right">
                                {accionesDe(s)}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">
                    El saldo se cobra redondeado a soles enteros; puede diferir
                    unos céntimos del total exacto por el redondeo.
                    {statements.some((s) => s.pagadoDespues > 0)
                      ? " Lo pagado después se anotó en los meses siguientes: cada pago cubre primero lo más antiguo."
                      : null}
                  </p>
                  <form
                    action={carryForwardDebt.bind(null, periodId)}
                    className="shrink-0"
                  >
                    <Button type="submit" variant="outline" size="sm">
                      Arrastrar saldo al siguiente mes
                    </Button>
                  </form>
                </div>
              </>
            )}
          </TabsPanel>

          <TabsPanel value="pagos" keepMounted>
            <div className="flex flex-col gap-4 rounded-2xl border border-transparent glass p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <h2 className="font-semibold">¿Recibiste un abono?</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Regístralo sin salir de este período y actualizaremos el
                  saldo.
                </p>
              </div>
              <FormDialog
                title="Registrar pago"
                description={`Agrega un abono al período ${period.label}.`}
                label="Registrar pago"
              >
                <PaymentForm
                  action={addPayment.bind(null, periodId)}
                  families={quienesPagan}
                />
              </FormDialog>
            </div>
            {bill && service ? (
              <PagoDelRecibo
                recibo={bill}
                servicio={service.name}
                mes={period.label}
                adelanto={adelantoDe(bill, desdeEsteMes)}
                pendiente={isOpen || desdeEsteMes.length === 1}
              />
            ) : null}
            {payments.length > 0 ? (
              <div className="@container overflow-hidden rounded-2xl border border-transparent glass">
                <MobileList className="@2xl:hidden">
                  {payments.map((p) => (
                    <MobileListItem
                      key={p.id}
                      leading={<Avatar name={p.family.name} size="sm" />}
                      title={p.family.name}
                      meta={`${shortDate.format(p.paidAt)} · ${paymentMethodLabels[p.method]}`}
                      value={soles.format(Number(p.amount))}
                      action={accionesDelPago(p, true)}
                    />
                  ))}
                </MobileList>
                <div className="hidden @2xl:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-20">Fecha</TableHead>
                        <TableHead>Familia</TableHead>
                        <TableHead>Método</TableHead>
                        <TableHead>Nota</TableHead>
                        <TableHead className="text-right">Monto</TableHead>
                        <TableHead className="w-32">
                          <span className="sr-only">Acciones</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                            {shortDate.format(p.paidAt)}
                          </TableCell>
                          <TableCell className="font-medium">
                            {p.family.name}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {paymentMethodLabels[p.method]}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {p.note ?? "—"}
                          </TableCell>
                          <TableCell className="text-right font-medium tabular-nums">
                            {soles.format(Number(p.amount))}
                          </TableCell>
                          <TableCell className="text-right">
                            {accionesDelPago(p)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <p className="px-1 text-sm text-muted-foreground">
                Todavía no hay pagos registrados en {period.label}.
              </p>
            )}
          </TabsPanel>
        </SeccionesPeriodo>
      )}
    </div>
  )
}

/** Lo que falta pagar o, si pagó de más, cuánto tiene a favor. */
function saldoDe({ balance }: { balance: number }) {
  return balance < 0
    ? `${soles.format(-balance)} a favor`
    : soles.format(balance)
}

/** Enviar por WhatsApp y abrir el estado de cuenta imprimible de una familia. */
function AccionesEstado({
  periodId,
  familyId,
  familia,
  mensajeHref,
}: {
  periodId: number
  familyId: number
  familia: string
  mensajeHref: string
}) {
  const icono = cn(
    buttonVariants({ variant: "ghost", size: "icon-sm" }),
    "text-muted-foreground"
  )
  return (
    <div className="flex items-center justify-end gap-0.5">
      <EnviarEstado
        periodId={periodId}
        familyId={familyId}
        familia={familia}
        mensajeHref={mensajeHref}
        aria-label={`Enviar el estado de cuenta de ${familia} por WhatsApp`}
        title="Enviar por WhatsApp"
        className={icono}
      >
        <IconoMensajeCobro />
      </EnviarEstado>
      <Link
        href={`/estado/${periodId}/${familyId}`}
        aria-label={`Estado de cuenta de ${familia}`}
        title="Ver estado de cuenta imprimible"
        className={icono}
      >
        <IconoEstadoCuenta />
      </Link>
    </div>
  )
}

/** Cuándo se le pagó el recibo a la empresa y cuánto hubo que adelantar. */
function PagoDelRecibo({
  recibo,
  servicio,
  mes,
  adelanto,
  pendiente,
}: {
  recibo: { id: number; totalAmount: unknown; paidAt: Date | null }
  servicio: string
  mes: string
  adelanto: Adelanto
  /** Sin fecha en el mes en curso falta pagarlo; en uno viejo, solo anotarla. */
  pendiente: boolean
}) {
  const nombre = `Recibo de ${servicio.toLowerCase()}`
  const { paidAt } = recibo
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-transparent glass p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div>
        <h2 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-semibold">
          {nombre}: {soles.format(Number(recibo.totalAmount))}
          {paidAt ? (
            <Badge variant="success">Pagado</Badge>
          ) : pendiente ? (
            <Badge variant="warning">Por pagar</Badge>
          ) : (
            <Badge variant="muted">Sin fecha de pago</Badge>
          )}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-pretty text-muted-foreground">
          {paidAt || pendiente
            ? textoDelAdelanto(paidAt, adelanto)
            : "Si anotas qué día lo pagaste, verás cuánto adelantaste."}
        </p>
      </div>
      <FormDialog
        title={nombre}
        description={`Lo que se le paga a la empresa por ${mes}.`}
        label={paidAt ? "Cambiar fecha" : "Anotar pago"}
        mode="custom"
        className="shrink-0"
      >
        <PagoReciboForm
          billId={recibo.id}
          pagadoEl={diaDeCalendario(recibo.paidAt)}
        />
      </FormDialog>
    </div>
  )
}

function textoDelAdelanto(
  paidAt: Date | null,
  { cubierto, adelantado, porRecuperar, conDeudaAnterior }: Adelanto
) {
  // Sin esto parecería que falta plata: pagaron más de lo que cubre el recibo.
  const nota = conDeudaAnterior
    ? " Lo que pagan cubre primero las deudas anteriores."
    : ""
  if (!paidAt) {
    if (adelantado === 0) return "Las familias ya lo cubrieron completo."
    return cubierto === 0
      ? `Las familias todavía no cubren nada: si lo pagas hoy, lo adelantas completo.${nota}`
      : `Las familias ya cubrieron ${soles.format(cubierto)}: si lo pagas hoy, adelantas ${soles.format(adelantado)}.${nota}`
  }
  const dia = longDate.format(paidAt)
  if (adelantado === 0) {
    return `Lo pagaste el ${dia} sin adelantar nada: las familias ya lo habían cubierto.`
  }
  const adelanto =
    cubierto === 0
      ? `Lo pagaste el ${dia} y lo adelantaste completo.`
      : `Lo pagaste el ${dia}. Las familias habían cubierto ${soles.format(cubierto)} y adelantaste ${soles.format(adelantado)}.`
  return porRecuperar === 0
    ? `${adelanto} Ya lo recuperaste.`
    : `${adelanto} Te falta recuperar ${soles.format(porRecuperar)}.${nota}`
}

/** Si a la familia ya se le mandó su estado de cuenta, bajo su nombre. */
function EstadoDeEnvio({
  cuenta,
  className,
}: {
  cuenta: Parameters<typeof envioDe>[0]
  className?: string
}) {
  const envio = envioDe(cuenta)
  if (envio === "no-debe") return null
  return (
    <span
      className={cn(
        "block",
        className,
        envio === "cambio" && "text-amber-700 dark:text-amber-400"
      )}
    >
      {envio === "falta"
        ? "Sin enviar"
        : envio === "cambio"
          ? "Cambió después de enviarlo"
          : `Enviado el ${diaEnLima.format(cuenta.sentAt!)}`}
    </span>
  )
}

/** Por qué un mes cerrado no deja escribir, y qué hacer si hay que corregirlo. */
function AvisoCerrado({ mes }: { mes: string }) {
  return (
    <p className="flex gap-3 rounded-xl bg-muted/55 px-4 py-3 text-sm text-pretty text-muted-foreground">
      <IconoCandado className="mt-0.5 size-4 shrink-0" />
      <span>
        <span className="font-medium text-foreground">{mes} está cerrado.</span>{" "}
        Sus lecturas, fotos y cargos ya no cambian; los pagos se pueden seguir
        registrando. Si hay que corregir algo, reabre el período.
      </span>
    </p>
  )
}

/** Un dato del resumen compacto del celular. */
function ResumenDato({
  etiqueta,
  valor,
  nota,
}: {
  etiqueta: string
  valor: ReactNode
  nota?: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-4 py-3">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-1.5 text-base font-semibold tracking-[-0.02em] tabular-nums">
        {valor}
        {nota ? (
          <span className="text-xs font-medium tracking-normal text-emerald-700 dark:text-emerald-400">
            {nota}
          </span>
        ) : null}
      </dd>
    </div>
  )
}
