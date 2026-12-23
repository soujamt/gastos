import { adelantoDe } from "@/lib/adelanto"
import { leerCuentas, vistosDesdeHoy } from "@/lib/deudas"
import { type Columna, libroDeExcel } from "@/lib/excel"
import { chargeStatusLabels, paymentMethodLabels } from "@/lib/labels"
import { prisma } from "@/lib/prisma"

const MES: Columna = { titulo: "Mes", formato: "mes", ancho: 17 }
const FAMILIA: Columna = { titulo: "Familia", formato: "texto", ancho: 18 }
const soles = (titulo: string, ancho = 15): Columna => ({
  titulo,
  formato: "soles",
  ancho,
})
const entero = (titulo: string, ancho = 15): Columna => ({
  titulo,
  formato: "entero",
  ancho,
})
const dia = (titulo: string, ancho = 18): Columna => ({
  titulo,
  formato: "dia",
  ancho,
})

const EN_ORDEN = [{ year: "asc" }, { month: "asc" }] as const
const primerDia = ({ year, month }: { year: number; month: number }) =>
  new Date(Date.UTC(year, month - 1, 1))
const numero = (monto: unknown) => (monto === null ? null : Number(monto))

/** Todo lo registrado, en un Excel: por mes y familia, recibos, lecturas y pagos. */
export async function libroDeGastos(): Promise<Buffer> {
  const [periodos, servicios, cuentas] = await Promise.all([
    prisma.period.findMany({
      orderBy: [...EN_ORDEN],
      include: {
        statements: { include: { family: true } },
        charges: true,
        bills: { orderBy: { serviceId: "asc" } },
        readings: { include: { family: true } },
        payments: { include: { family: true }, orderBy: { paidAt: "asc" } },
      },
    }),
    prisma.service.findMany({ orderBy: { id: "asc" } }),
    leerCuentas(),
  ])
  const porFamilia = <T extends { family: { order: number; name: string } }>(
    filas: T[]
  ) =>
    [...filas].sort(
      (a, b) =>
        a.family.order - b.family.order ||
        a.family.name.localeCompare(b.family.name)
    )

  return libroDeExcel([
    {
      nombre: "Resumen",
      columnas: [
        MES,
        FAMILIA,
        entero("kWh", 9),
        ...servicios.map((s) => soles(s.name, 13)),
        soles("Cargos del mes", 17),
        soles("Deuda anterior", 17),
        soles("Pagado"),
        // Lo que cubrieron los pagos de los meses siguientes: con esto, el
        // saldo es lo que falta hoy y no cómo cerró el mes.
        soles("Pagado después", 17),
        soles("Saldo"),
        { titulo: "Estado", formato: "texto", ancho: 12 },
      ],
      filas: periodos.flatMap((p) =>
        porFamilia(vistosDesdeHoy(p.statements, cuentas)).map((s) => {
          const cargos = p.charges.filter((c) => c.familyId === s.familyId)
          return [
            primerDia(p),
            s.family.name,
            cargos.find((c) => c.kwh !== null)?.kwh ?? null,
            ...servicios.map((servicio) =>
              numero(
                cargos.find((c) => c.serviceId === servicio.id)?.amount ?? null
              )
            ),
            Number(s.chargesTotal),
            Number(s.carriedDebt),
            Number(s.paymentsTotal),
            s.pagadoDespues || null,
            s.balance,
            chargeStatusLabels[s.status],
          ]
        })
      ),
    },
    {
      nombre: "Recibos",
      columnas: [
        MES,
        soles("Recibo"),
        entero("kWh del recibo", 17),
        { titulo: "Precio por kWh", formato: "precio", ancho: 17 },
        entero("Medidor anterior", 19),
        entero("Medidor actual", 17),
        entero("kWh del medidor", 18),
        dia("Fecha del recibo"),
        dia("Fecha de lectura"),
        dia("Pagado a la empresa", 22),
        soles("Adelantado"),
      ],
      filas: periodos.flatMap((p, i) =>
        p.bills.map((r) => {
          const total = Number(r.totalAmount)
          return [
            primerDia(p),
            total,
            r.billedKwh,
            r.billedKwh ? total / r.billedKwh : null,
            r.meterPrev,
            r.meterCurr,
            r.totalKwh,
            r.issueDate,
            r.readingDate,
            r.paidAt,
            r.paidAt ? adelantoDe(r, periodos.slice(i)).adelantado : null,
          ]
        })
      ),
    },
    {
      nombre: "Lecturas",
      columnas: [
        MES,
        FAMILIA,
        entero("Lectura anterior", 18),
        entero("Lectura actual", 17),
        entero("kWh", 9),
      ],
      filas: periodos.flatMap((p) =>
        porFamilia(p.readings).map((l) => [
          primerDia(p),
          l.family.name,
          l.previous,
          l.current,
          l.kwh,
        ])
      ),
    },
    {
      nombre: "Pagos",
      columnas: [
        dia("Fecha", 12),
        FAMILIA,
        MES,
        soles("Monto"),
        { titulo: "Método", formato: "texto", ancho: 15 },
        { titulo: "Nota", formato: "texto", ancho: 34 },
      ],
      filas: periodos
        .flatMap((p) => p.payments.map((pago) => ({ p, pago })))
        .sort((a, b) => a.pago.paidAt.getTime() - b.pago.paidAt.getTime())
        .map(({ p, pago }) => [
          pago.paidAt,
          pago.family.name,
          primerDia(p),
          Number(pago.amount),
          paymentMethodLabels[pago.method],
          pago.note,
        ]),
    },
  ])
}
