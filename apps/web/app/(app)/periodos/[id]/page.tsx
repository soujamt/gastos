import Link from "next/link"
import { notFound } from "next/navigation"
import {
  IconoCheckCirculo,
  IconoEstadoCuenta,
  IconoReloj,
  IconoServicios,
  IconoTarjeta,
} from "@workspace/ui/components/iconos"

import { Avatar } from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Stat } from "@workspace/ui/components/stat"
import { cn } from "@workspace/ui/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { ChargeStatus, ServiceType } from "@/lib/generated/prisma/enums"
import { chargeStatusLabels, paymentMethodLabels } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { roundToStep } from "@/lib/statements"
import { requireAdminPage } from "@/lib/viewer"

import { ChargeStatusDot } from "../../_components/charge-status"
import { DeleteButton } from "../../_components/delete-button"
import { FormDialog } from "../../_components/form-dialog"
import { MobileList, MobileListItem } from "../../_components/mobile-list"
import {
  addPayment,
  carryForwardDebt,
  deletePayment,
  saveElectricity,
  saveOtherCharges,
  togglePeriodStatus,
  updatePeriod,
} from "../actions"
import { PeriodForm } from "../period-form"
import { ElectricityForm, type ElectricityInitial } from "./electricity-form"
import {
  OtherChargesForm,
  type OtherChargesInitial,
} from "./other-charges-form"
import { PaymentForm } from "./payment-form"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})
const shortDate = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "short",
})

export default async function PeriodoWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireAdminPage()

  const { id } = await params
  const periodId = Number(id)
  if (!Number.isInteger(periodId)) notFound()

  const period = await prisma.period.findUnique({ where: { id: periodId } })
  if (!period) notFound()

  const [service, otherServices, families, statements, payments] =
    await Promise.all([
      prisma.service.findFirst({
        where: { type: ServiceType.METERED, active: true },
        orderBy: { id: "asc" },
      }),
      prisma.service.findMany({
        where: { active: true, type: { not: ServiceType.METERED } },
        orderBy: { name: "asc" },
        select: { id: true, name: true, type: true },
      }),
      prisma.family.findMany({
        where: { active: true },
        orderBy: [{ order: "asc" }, { name: "asc" }],
        select: { id: true, name: true, hasSubmeter: true },
      }),
      prisma.statement.findMany({
        where: { periodId },
        include: { family: { select: { name: true, order: true } } },
      }),
      prisma.payment.findMany({
        where: { periodId },
        include: { family: { select: { name: true } } },
        orderBy: { paidAt: "desc" },
      }),
    ])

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

  const bill = service
    ? await prisma.bill.findUnique({
        where: { periodId_serviceId: { periodId, serviceId: service.id } },
      })
    : null

  const readings = service
    ? await prisma.reading.findMany({
        where: { periodId, serviceId: service.id },
      })
    : []

  const readingsInitial: ElectricityInitial["readings"] = {}
  for (const r of readings) {
    readingsInitial[r.familyId] = {
      previous: String(r.previous),
      current: String(r.current),
    }
  }

  const initial: ElectricityInitial = {
    totalAmount: bill ? bill.totalAmount.toString() : "",
    totalMeterKwh: bill?.totalKwh != null ? String(bill.totalKwh) : "",
    meterPrev: bill?.meterPrev != null ? String(bill.meterPrev) : "",
    meterCurr: bill?.meterCurr != null ? String(bill.meterCurr) : "",
    issueDate: bill?.issueDate ? bill.issueDate.toISOString().slice(0, 10) : "",
    readings: readingsInitial,
  }

  // Lo que se cobra por familia se redondea a soles enteros (igual que el
  // saldo), para que los KPIs cuadren: Total a cobrar = Pagado + Pendiente.
  const totals = statements.reduce(
    (acc, s) => {
      acc.porCobrar += roundToStep(
        Number(s.carriedDebt) + Number(s.chargesTotal)
      )
      acc.pagado += Number(s.paymentsTotal)
      acc.pendiente += Number(s.balance)
      return acc
    },
    { porCobrar: 0, pagado: 0, pendiente: 0 }
  )

  const isOpen = period.status === "OPEN"

  return (
    <div className="flex flex-col gap-7">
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
            Consumo de {period.days} días · prorrateo de luz
          </p>
        </div>
        <div className="flex items-center gap-2">
          <form action={togglePeriodStatus.bind(null, periodId)}>
            <Button type="submit" variant="outline" size="sm">
              {isOpen ? "Cerrar período" : "Reabrir período"}
            </Button>
          </form>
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
              }}
            />
          </FormDialog>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
            totals.porCobrar > 0
              ? {
                  value: `${Math.min(100, Math.round((totals.pagado / totals.porCobrar) * 100))}%`,
                  direction: "up",
                  tone: "positive",
                }
              : undefined
          }
        />
        <Stat
          label="Pendiente"
          value={soles.format(totals.pendiente)}
          icon={IconoReloj}
          hint={totals.pendiente > 0 ? "Por conciliar" : "Todo conciliado"}
        />
        <Stat
          label="Total kWh"
          value={bill?.totalKwh ?? "—"}
          icon={IconoServicios}
          hint={`Consumo de ${period.days} días`}
        />
      </div>

      {!service ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No hay un servicio medido activo. Crea uno de tipo “Medido (por
          consumo)” en{" "}
          <Link href="/servicios" className="text-primary-text underline">
            Servicios
          </Link>
          .
        </div>
      ) : families.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No hay familias activas. Agrégalas en{" "}
          <Link href="/familias" className="text-primary-text underline">
            Familias
          </Link>
          .
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">Prorrateo de {service.name}</h2>
          <ElectricityForm
            action={saveElectricity.bind(null, periodId)}
            serviceId={service.id}
            families={families}
            initial={initial}
          />
        </div>
      )}

      {families.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">Otros cargos y deuda anterior</h2>
          {otherServices.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
              No hay servicios de monto fijo. Crea uno (por ejemplo, Agua) en{" "}
              <Link href="/servicios" className="text-primary-text underline">
                Servicios
              </Link>{" "}
              para poder cobrarlo aquí.
            </div>
          ) : (
            <OtherChargesForm
              action={saveOtherCharges.bind(null, periodId)}
              families={families}
              services={otherServices}
              initial={otherInitial}
            />
          )}
        </div>
      ) : null}

      {statements.length > 0 ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Estado de cuenta</h2>
            <form action={carryForwardDebt.bind(null, periodId)}>
              <Button type="submit" variant="outline" size="sm">
                Arrastrar saldo al siguiente mes
              </Button>
            </form>
          </div>
          <div className="overflow-hidden rounded-2xl border border-transparent bg-card shadow-surface">
            <MobileList>
              {statements.map((s) => {
                const total = Number(s.chargesTotal) + Number(s.carriedDebt)
                return (
                  <MobileListItem
                    key={s.id}
                    leading={<Avatar name={s.family.name} size="sm" />}
                    title={s.family.name}
                    meta={`Pagó ${soles.format(Number(s.paymentsTotal))} de ${soles.format(total)}`}
                    value={soles.format(Number(s.balance))}
                    valueMeta={
                      <ChargeStatusDot status={s.status} className="text-xs" />
                    }
                    action={
                      <Link
                        href={`/estado/${periodId}/${s.familyId}`}
                        aria-label={`Estado de cuenta de ${s.family.name}`}
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "icon-sm" }),
                          "text-muted-foreground"
                        )}
                      >
                        <IconoEstadoCuenta />
                      </Link>
                    }
                  />
                )
              })}
            </MobileList>
            <div className="hidden sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Familia</TableHead>
                  <TableHead className="text-right">Cargos</TableHead>
                  <TableHead className="text-right">Deuda ant.</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Pagado</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="w-12" />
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
                        {soles.format(Number(s.paymentsTotal))}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {soles.format(Number(s.balance))}
                      </TableCell>
                      <TableCell><ChargeStatusDot status={s.status} /></TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/estado/${periodId}/${s.familyId}`}
                          aria-label={`Estado de cuenta de ${s.family.name}`}
                          title="Ver estado de cuenta imprimible"
                          className={cn(
                            buttonVariants({
                              variant: "ghost",
                              size: "icon-sm",
                            }),
                            "text-muted-foreground"
                          )}
                        >
                          <IconoEstadoCuenta />
                        </Link>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            El saldo se cobra redondeado a soles enteros; puede diferir unos
            céntimos del total exacto por el redondeo.
          </p>
        </div>
      ) : null}

      {families.length > 0 ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-transparent bg-card p-5 shadow-surface sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="font-semibold">¿Recibiste un abono?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Regístralo sin salir de este período y actualizaremos el saldo.
            </p>
          </div>
          <FormDialog
            title="Registrar pago"
            description={`Agrega un abono al período ${period.label}.`}
            label="Registrar pago"
          >
            <PaymentForm
              action={addPayment.bind(null, periodId)}
              families={families}
              modal
            />
          </FormDialog>
        </div>
      ) : null}

      {payments.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">Pagos del período</h2>
          <div className="overflow-hidden rounded-2xl border border-transparent bg-card shadow-surface">
            <MobileList>
              {payments.map((p) => (
                <MobileListItem
                  key={p.id}
                  leading={<Avatar name={p.family.name} size="sm" />}
                  title={p.family.name}
                  meta={`${shortDate.format(p.paidAt)} · ${paymentMethodLabels[p.method]}`}
                  value={soles.format(Number(p.amount))}
                  action={
                    <form action={deletePayment}>
                      <input type="hidden" name="id" value={p.id} />
                      <DeleteButton confirmText="El pago se quitará del historial y el saldo de la familia se recalculará." />
                    </form>
                  }
                />
              ))}
            </MobileList>
            <div className="hidden sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Fecha</TableHead>
                  <TableHead>Familia</TableHead>
                  <TableHead>Método</TableHead>
                  <TableHead>Nota</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead className="w-12" />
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
                      <form action={deletePayment}>
                        <input type="hidden" name="id" value={p.id} />
                        <DeleteButton confirmText="El pago se quitará del historial y el saldo de la familia se recalculará." />
                      </form>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
