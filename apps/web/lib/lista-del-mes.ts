import { deudasQueNoCuadran } from "@/lib/deudas"
import { type Envio, envioDe } from "@/lib/envios"
import { familiasDelMes } from "@/lib/familias-del-mes"
import { diasHasta, mesEnLima, ZONA_HORARIA } from "@/lib/fechas"
import { lugarDeFamilia } from "@/lib/fotos"
import { PeriodStatus, ServiceType } from "@/lib/generated/prisma/enums"
import { previousPeriodOf } from "@/lib/periods"
import { prisma } from "@/lib/prisma"
import { repartoPorMedidor } from "@/lib/prorrateo"
import { ultimoRespaldo } from "@/lib/respaldo"

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})
const enumerar = new Intl.ListFormat("es-PE", { type: "conjunction" })
const diaYMes = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})

// Un respaldo es un instante, no un día del calendario.
const diaDeLima = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  timeZone: ZONA_HORARIA,
})

export type Paso = {
  titulo: string
  href: string
  /** Qué falta para darlo por hecho; null si ya está. */
  falta: string | null
}

type Periodo = {
  id: number
  label: string
  year: number
  month: number
  status: PeriodStatus
  dueDate: Date | null
  createdAt: Date
}

/** Montos como números o como Decimal de Prisma. */
type Cuenta = {
  familyId: number
  carriedDebt: unknown
  chargesTotal: unknown
  balance: unknown
  sentAt: Date | null
  sentCharges: unknown
  family: { name: string }
}

/** Dos marcas del mismo guardado no salen en el mismo milisegundo. */
const MISMO_GUARDADO_MS = 2000
/** Abrir un mes copia los cargos del anterior en el mismo momento. */
const AL_ABRIR_EL_MES_MS = 60_000

/**
 * Lo que toca hacer en un mes, en orden, con lo que falta de cada cosa. Sale
 * de lo que hay guardado: nada se marca a mano.
 */
export async function pasosDelMes(
  periodo: Periodo,
  cuentas: Cuenta[]
): Promise<Paso[]> {
  const periodId = periodo.id
  const seccion = (nombre: string) => `/periodos/${periodId}?seccion=${nombre}`

  const [
    servicios,
    familias,
    fotos,
    recibo,
    lecturas,
    todosLosCargos,
    abiertos,
    previo,
    respaldo,
  ] = await Promise.all([
    prisma.service.findMany({
      where: { active: true },
      orderBy: { id: "asc" },
      select: { id: true, name: true, type: true },
    }),
    familiasDelMes(periodId),
    prisma.photo.findMany({ where: { periodId }, select: { slot: true } }),
    prisma.bill.findFirst({
      where: { periodId },
      select: {
        totalAmount: true,
        paidAt: true,
        service: { select: { name: true } },
      },
    }),
    prisma.reading.findMany({
      where: { periodId },
      select: { familyId: true },
    }),
    prisma.charge.findMany({
      where: { periodId },
      select: {
        createdAt: true,
        updatedAt: true,
        service: { select: { type: true } },
      },
    }),
    prisma.period.findMany({
      where: { status: PeriodStatus.OPEN, id: { not: periodId } },
      orderBy: [{ year: "asc" }, { month: "asc" }],
      select: { id: true, label: true },
    }),
    mesPrevio(periodo),
    ultimoRespaldo(),
  ])

  // Fotos, recibo y lecturas del servicio medido.
  const luz = servicios.find((s) => s.type === ServiceType.METERED)
  const medidas = luz
    ? repartoPorMedidor(familias, luz.id).conMedidor.filter((f) => !f.opcional)
    : []
  const subidas = new Set(fotos.map((f) => f.slot))
  const esperadas = [
    { slot: "principal", nombre: "el medidor principal" },
    ...medidas.map((f) => ({ slot: lugarDeFamilia(f.id), nombre: f.name })),
    { slot: "recibo", nombre: "el recibo" },
  ]
  const sinFoto = esperadas.filter((e) => !subidas.has(e.slot))
  const pasoFotos: Paso = {
    titulo: "Fotos de los medidores y el recibo",
    href: seccion("lecturas"),
    falta:
      sinFoto.length === 0
        ? null
        : sinFoto.length === esperadas.length
          ? "Todavía no hay ninguna"
          : sinFoto.length > 2
            ? `Faltan ${sinFoto.length} de ${esperadas.length}`
            : `Falta ${enumerar.format(sinFoto.map((e) => e.nombre))}`,
  }
  const leidas = new Set(lecturas.map((l) => l.familyId))
  const sinLectura = medidas.filter((f) => !leidas.has(f.id))
  const pasoLecturas: Paso = {
    titulo: "Recibo y lecturas",
    href: seccion("lecturas"),
    falta: !recibo
      ? "Falta anotarlos"
      : sinLectura.length > 0
        ? `Falta la lectura de ${quienes(sinLectura.map((f) => f.name))}`
        : null,
  }

  // Agua, internet y la deuda con la que empieza el mes.
  const otros = servicios.filter((s) => s.type !== ServiceType.METERED)
  const cargos = todosLosCargos.filter(
    (c) => c.service.type !== ServiceType.METERED
  )
  const descuadres = previo
    ? deudasQueNoCuadran(familias, cuentas, previo.cuentas)
    : []
  const pasoCargos: Paso = {
    titulo: enumerar.format(otros.map((s) => s.name)),
    href: seccion("cargos"),
    falta:
      previo && descuadres.length > 0
        ? `La deuda anterior de ${quienes(descuadres.map((d) => d.name))} no coincide con ${previo.label}`
        : cargos.length === 0
          ? "Falta anotar los montos"
          : previo && soloCopiados(cargos, periodo.createdAt)
            ? `Copiado de ${previo.label}: revisa los montos y guarda`
            : null,
  }

  const cerrado = periodo.status === PeriodStatus.CLOSED
  const delMes = [
    ...(luz ? [pasoFotos, pasoLecturas] : []),
    ...(otros.length > 0 ? [pasoCargos] : []),
  ]
  // Sin fotos se puede cobrar igual; sin recibo o sin cargos, no.
  const montosListos =
    cerrado || delMes.every((p) => p === pasoFotos || p.falta === null)
  const esperar = "Cuando el recibo y los cargos estén listos"

  const por = (envio: Envio) =>
    cuentas.filter((c) => envioDe(c) === envio).map((c) => c.family.name)
  const sinEnviar = por("falta")
  const cambiaron = por("cambio")
  const deben = cuentas.filter((c) => Number(c.balance) > 0)
  const deuda = deben.reduce((suma, c) => suma + Number(c.balance), 0)

  // El respaldo sirve si trae los montos de este mes tal como están.
  const ultimoCambio = Math.max(
    periodo.createdAt.getTime(),
    ...todosLosCargos.map((c) => c.updatedAt.getTime())
  )
  const respaldado = respaldo !== null && respaldo.getTime() > ultimoCambio

  return [
    // Un mes anterior sin cerrar todavía puede cambiar la deuda de este.
    ...abiertos.map((p) => ({
      titulo: `Cerrar ${p.label}`,
      href: `/periodos/${p.id}`,
      falta: "Sigue abierto",
    })),
    // Un mes cerrado ya no cambia: lo que no se anotó dejó de estar pendiente.
    ...delMes.filter((p) => !cerrado || p.falta === null),
    {
      titulo: "Enviar los estados de cuenta",
      href: seccion("estado"),
      falta: !montosListos
        ? esperar
        : sinEnviar.length > 0
          ? `Falta enviarlo a ${quienes(sinEnviar)}`
          : cambiaron.length > 0
            ? `Vuelve a enviarlo a ${quienes(cambiaron)}: sus cargos cambiaron`
            : null,
    },
    {
      titulo: "Descargar un respaldo",
      href: "/respaldo",
      falta: respaldado
        ? null
        : !montosListos
          ? esperar
          : respaldo
            ? `El último es del ${diaDeLima.format(respaldo)}`
            : "Todavía no hay ninguno",
    },
    // Va antes de cobrar: el recibo vence y las familias pagan a su ritmo.
    ...(recibo
      ? [
          {
            titulo: `Pagar el recibo de ${recibo.service.name.toLowerCase()}`,
            href: seccion("pagos"),
            falta: recibo.paidAt
              ? null
              : `Son ${soles.format(Number(recibo.totalAmount))}`,
          },
        ]
      : []),
    {
      titulo: "Cobrar",
      href: seccion("pagos"),
      falta:
        deuda > 0
          ? `Falta ${soles.format(deuda)} de ${quienes(deben.map((c) => c.family.name))}${plazo(periodo.dueDate)}`
          : montosListos
            ? null
            : esperar,
    },
    {
      titulo: `Cerrar ${periodo.label}`,
      href: `/periodos/${periodId}`,
      falta: cerrado
        ? null
        : montosListos
          ? "Fija sus lecturas, fotos y cargos; los pagos siguen abiertos"
          : esperar,
    },
  ]
}

/** El mes anterior con sus saldos, para comparar la deuda que pasó a este. */
async function mesPrevio({ year, month }: Periodo) {
  const previo = await previousPeriodOf(year, month)
  if (!previo) return null
  const cuentas = await prisma.statement.findMany({
    where: { periodId: previo.id },
    select: { familyId: true, balance: true },
  })
  return { label: previo.label, cuentas }
}

/**
 * Al abrir un mes se copian los cargos del anterior, y el agua cambia cada mes:
 * mientras nadie los guarde, siguen siendo los del mes pasado.
 */
function soloCopiados(
  cargos: { createdAt: Date; updatedAt: Date }[],
  apertura: Date
) {
  return cargos.every(
    ({ createdAt, updatedAt }) =>
      createdAt.getTime() - apertura.getTime() < AL_ABRIR_EL_MES_MS &&
      updatedAt.getTime() - createdAt.getTime() < MISMO_GUARDADO_MS
  )
}

/** Uno o dos se nombran; más, se cuentan. */
function quienes(nombres: string[]) {
  return nombres.length > 2
    ? `${nombres.length} familias`
    : enumerar.format(nombres)
}

function plazo(limite: Date | null) {
  if (!limite) return ""
  const vencio = diasHasta(limite) < 0
  return `, ${vencio ? "venció" : "vence"} el ${diaYMes.format(limite)}`
}

/** Si ya empezó un mes posterior al último período: toca abrirlo. */
export function tocaAbrirOtroMes(ultimo: { year: number; month: number }) {
  const hoy = mesEnLima()
  return hoy.year * 12 + hoy.month > ultimo.year * 12 + ultimo.month
}
