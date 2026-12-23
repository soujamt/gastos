import { diaEnLima, hoyEnLima, ZONA_HORARIA } from "@/lib/fechas"
import type {
  Family,
  Period,
  Photo,
  Service,
} from "@/lib/generated/prisma/client"
import { libroDeGastos } from "@/lib/libro-de-gastos"
import { prisma } from "@/lib/prisma"
import type { Archivo } from "@/lib/zip"

// La marca del comienzo le dice a cualquier editor que el texto lleva tildes.
const LEEME = `\uFEFFRESPALDO DE GASTOSFAM

gastos.xlsx  Todo lo registrado, para verlo en Excel.
fotos/       Las fotos de los medidores y los recibos, por mes.
datos.json   Los datos completos, para restaurar el sistema.

Tiene los datos de las familias: guárdalo en un lugar privado.
No incluye contraseñas: al restaurar hay que ponerlas de nuevo.

CÓMO RESTAURAR
En la carpeta apps/web del proyecto, con la base nueva en DATABASE_URL:

  npm run db:deploy
      Crea las tablas.
  IMPORT_FILE=/ruta/a/datos.json npm run db:restore
      Pone los datos y las fotos. No muevas datos.json de esta carpeta.
  npm run db:seed
      Pone la contraseña del administrador (SEED_ADMIN_EMAIL y _PASSWORD).
`

/** Nombre de archivo válido en Windows, Mac y Linux. */
const limpiar = (nombre: string) => nombre.replace(/[\\/:*?"<>|]/g, "-").trim()

/** "fotos/2026-12/Luz - Fam. Silva.webp" */
function rutaDeFoto(
  { periodId, serviceId, familyId, slot, mimeType }: Omit<Photo, "data">,
  de: { periods: Period[]; services: Service[]; families: Family[] }
) {
  const periodo = de.periods.find((p) => p.id === periodId)
  const servicio = de.services.find((s) => s.id === serviceId)
  const familia = de.families.find((f) => f.id === familyId)
  const mes = `${periodo?.year}-${String(periodo?.month).padStart(2, "0")}`
  const quien =
    familia?.name ?? (slot === "recibo" ? "Recibo" : "Medidor principal")
  const extension = mimeType === "image/jpeg" ? "jpg" : mimeType.split("/")[1]
  return `fotos/${mes}/${limpiar(`${servicio?.name} - ${quien}`)}.${extension}`
}

export type DatosDelRespaldo = Awaited<ReturnType<typeof datosDelRespaldo>>

/**
 * Todo lo que lleva un respaldo, menos las imágenes. El que se descarga va sin
 * las contraseñas de los usuarios (ni cifradas): el archivo puede acabar en un
 * correo o en una nube. Lo restaura prisma/import-data.ts.
 */
export async function datosDelRespaldo({ conContrasenas = false } = {}) {
  const enOrden = { orderBy: { id: "asc" } } as const
  // Antes de leer: un cambio posterior a esta hora puede no ir adentro.
  const exportedAt = new Date()
  // Todo del mismo instante: lo que alguien guarde mientras se lee no puede
  // dejar, por ejemplo, un pago sin su familia.
  const [
    families,
    services,
    users,
    periods,
    bills,
    readings,
    charges,
    payments,
    statements,
    settings,
    backups,
    fotos,
  ] = await prisma.$transaction(
    [
      prisma.family.findMany(enOrden),
      prisma.service.findMany(enOrden),
      prisma.user.findMany({
        ...enOrden,
        omit: { passwordHash: !conContrasenas },
      }),
      prisma.period.findMany(enOrden),
      prisma.bill.findMany(enOrden),
      prisma.reading.findMany(enOrden),
      prisma.charge.findMany(enOrden),
      prisma.payment.findMany(enOrden),
      prisma.statement.findMany(enOrden),
      prisma.appSetting.findMany({ orderBy: { key: "asc" } }),
      prisma.backup.findMany(enOrden),
      prisma.photo.findMany({ ...enOrden, omit: { data: true } }),
    ],
    { isolationLevel: "RepeatableRead" }
  )
  const photos = fotos.map((foto) => ({
    ...foto,
    archivo: rutaDeFoto(foto, { periods, services, families }),
  }))
  return {
    exportedAt,
    families,
    services,
    users,
    periods,
    bills,
    readings,
    charges,
    payments,
    statements,
    settings,
    backups,
    photos,
  }
}

/** Los archivos de un respaldo, uno por uno. */
export async function* archivosDelRespaldo(
  datos: DatosDelRespaldo
): AsyncGenerator<Archivo> {
  yield { nombre: "LEEME.txt", datos: Buffer.from(LEEME) }
  yield {
    nombre: "gastos.xlsx",
    datos: await libroDeGastos(),
    comprimido: true,
  }
  yield {
    nombre: "datos.json",
    datos: Buffer.from(JSON.stringify(datos, null, 1)),
  }

  // Las imágenes se leen de una en una: juntas pesan más que todo lo demás.
  for (const { id, archivo } of datos.photos) {
    const foto = await prisma.photo.findUnique({
      where: { id },
      select: { data: true },
    })
    // Pudieron cambiarla mientras se armaba el respaldo.
    if (foto) yield { nombre: archivo, datos: foto.data, comprimido: true }
  }
}

/** "gastos-2026-12-22" */
export const nombreConFecha = (nombre: string) => `${nombre}-${hoyEnLima()}`

const hora = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: ZONA_HORARIA,
})

/**
 * "respaldo-gastos-2026-12-22-21h05.zip". Con la hora, dos del mismo día no se
 * confunden y cada archivo se reconoce en el registro.
 */
export const nombreDelRespaldo = ({ exportedAt }: DatosDelRespaldo) =>
  `respaldo-gastos-${diaEnLima(exportedAt)}-${hora.format(exportedAt).replace(":", "h")}.zip`

/** Anota un respaldo que ya se envió entero. */
export async function anotarRespaldo(datos: DatosDelRespaldo, size: number) {
  await prisma.backup.create({
    data: {
      fileName: nombreDelRespaldo(datos),
      size,
      periods: datos.periods.length,
      payments: datos.payments.length,
      photos: datos.photos.length,
      createdAt: datos.exportedAt,
    },
  })
}

/** Cuándo se descargó el último respaldo; null si nunca. */
export async function ultimoRespaldo(): Promise<Date | null> {
  const ultimo = await prisma.backup.findFirst({
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  })
  return ultimo?.createdAt ?? null
}
