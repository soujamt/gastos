import { hoyEnLima } from "@/lib/fechas"
import type {
  Family,
  Period,
  Photo,
  Service,
} from "@/lib/generated/prisma/client"
import { libroDeGastos } from "@/lib/libro-de-gastos"
import { prisma } from "@/lib/prisma"
import type { Archivo } from "@/lib/zip"

const CLAVE_ULTIMO_RESPALDO = "ultimo-respaldo"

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

/**
 * Los archivos de un respaldo, uno por uno. El que se descarga va sin las
 * contraseñas de los usuarios (ni cifradas): el archivo puede acabar en un
 * correo o en una nube. Lo restaura prisma/import-data.ts.
 */
export async function* archivosDelRespaldo({
  conContrasenas = false,
} = {}): AsyncGenerator<Archivo> {
  const enOrden = { orderBy: { id: "asc" } } as const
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
      prisma.appSetting.findMany({
        where: { key: { not: CLAVE_ULTIMO_RESPALDO } },
        orderBy: { key: "asc" },
      }),
      prisma.photo.findMany({ ...enOrden, omit: { data: true } }),
    ],
    { isolationLevel: "RepeatableRead" }
  )
  const photos = fotos.map((foto) => ({
    ...foto,
    archivo: rutaDeFoto(foto, { periods, services, families }),
  }))
  const datos = {
    exportedAt: new Date(),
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
    photos,
  }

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
  for (const { id, archivo } of photos) {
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

export async function anotarRespaldo(fecha: Date) {
  const value = fecha.toISOString()
  await prisma.appSetting.upsert({
    where: { key: CLAVE_ULTIMO_RESPALDO },
    update: { value },
    create: { key: CLAVE_ULTIMO_RESPALDO, value },
  })
}

/** Cuándo se descargó el último respaldo completo; null si nunca. */
export async function ultimoRespaldo(): Promise<Date | null> {
  const ajuste = await prisma.appSetting.findUnique({
    where: { key: CLAVE_ULTIMO_RESPALDO },
  })
  return ajuste ? new Date(ajuste.value) : null
}
