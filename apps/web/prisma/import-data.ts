import "dotenv/config"

import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { prisma } from "../lib/prisma"

/**
 * Restaura un respaldo: el que se descarga desde la app, ya descomprimido, o el
 * que saca export-data.ts. Conserva ids y relaciones.
 *
 * Borra lo que haya en la base y pone lo del respaldo; si ya tiene datos, pide
 * confirmarlo con REEMPLAZAR=si. Es todo o nada: si algo falla, queda como
 * estaba.
 */
type Fila = Record<string, unknown>

/** No es el cifrado de ninguna clave: nadie entra hasta ponerle una nueva. */
const SIN_CLAVE = "sin-clave"

async function main() {
  const here = dirname(fileURLToPath(import.meta.url))
  const file =
    process.env.IMPORT_FILE ?? join(here, "data", "respaldo", "datos.json")
  const data = JSON.parse(readFileSync(file, "utf8")) as Record<
    string,
    Fila[] | undefined
  >
  if (!data.families || !data.periods) {
    throw new Error(`${file} no es un respaldo de GastosFam`)
  }

  const [meses, pagos] = await Promise.all([
    prisma.period.count(),
    prisma.payment.count(),
  ])
  if (meses > 0 && process.env.REEMPLAZAR !== "si") {
    const { host, pathname } = new URL(process.env.DATABASE_URL ?? "")
    console.error(
      `La base ${pathname.slice(1)} de ${host} ya tiene ${meses} meses y ${pagos} pagos, y restaurar los borra.\n` +
        "Si eso es lo que quieres, repite el comando con REEMPLAZAR=si delante."
    )
    await prisma.$disconnect()
    process.exit(1)
  }

  // Las fotos van en archivos aparte, junto al JSON.
  const fotos: Fila[] = []
  for (const { archivo, ...foto } of data.photos ?? []) {
    const ruta = join(dirname(file), String(archivo))
    if (existsSync(ruta)) fotos.push({ ...foto, data: readFileSync(ruta) })
    else console.warn(`Falta ${archivo}: esa foto no se restaura`)
  }
  const usuarios = (data.users ?? []).map((usuario) => ({
    passwordHash: SIN_CLAVE,
    ...usuario,
  }))

  await prisma.$transaction(
    async (tx) => {
      // Orden inverso a las dependencias para poder borrar sin romper claves.
      await tx.photo.deleteMany()
      await tx.statement.deleteMany()
      await tx.payment.deleteMany()
      await tx.charge.deleteMany()
      await tx.reading.deleteMany()
      await tx.bill.deleteMany()
      await tx.period.deleteMany()
      await tx.user.deleteMany()
      await tx.service.deleteMany()
      await tx.family.deleteMany()
      await tx.appSetting.deleteMany()
      await tx.backup.deleteMany()

      // Las fechas y los montos van como texto: Prisma los convierte.
      await tx.family.createMany({ data: data.families as never })
      await tx.service.createMany({ data: (data.services ?? []) as never })
      await tx.user.createMany({ data: usuarios as never })
      await tx.period.createMany({ data: data.periods as never })
      await tx.bill.createMany({ data: (data.bills ?? []) as never })
      await tx.reading.createMany({ data: (data.readings ?? []) as never })
      await tx.charge.createMany({ data: (data.charges ?? []) as never })
      await tx.payment.createMany({ data: (data.payments ?? []) as never })
      await tx.statement.createMany({ data: (data.statements ?? []) as never })
      await tx.appSetting.createMany({ data: (data.settings ?? []) as never })
      await tx.backup.createMany({ data: (data.backups ?? []) as never })
      for (const foto of fotos) await tx.photo.create({ data: foto as never })

      // Las secuencias quedan en 1 tras insertar ids explícitos: se reajustan
      // al máximo id de cada tabla para que los próximos inserts no fallen.
      for (const tabla of [
        "Family",
        "Service",
        "User",
        "Period",
        "Bill",
        "Reading",
        "Charge",
        "Payment",
        "Statement",
        "Photo",
        "Backup",
      ]) {
        await tx.$executeRawUnsafe(
          `SELECT setval(pg_get_serial_sequence('"${tabla}"', 'id'), GREATEST((SELECT MAX(id) FROM "${tabla}"), 1))`
        )
      }
    },
    { timeout: 300_000, maxWait: 10_000 }
  )

  console.log("Restaurado:")
  for (const [nombre, filas] of Object.entries({ ...data, photos: fotos })) {
    if (Array.isArray(filas)) console.log(`  ${nombre}: ${filas.length}`)
  }
  if (usuarios.some((u) => u.passwordHash === SIN_CLAVE)) {
    console.log(
      "El respaldo no trae contraseñas. Pon la tuya con: npm run db:seed\n" +
        "Las de las demás personas se cambian después, en Usuarios."
    )
  }

  await prisma.$disconnect()
}

main().catch(async (error) => {
  console.error(error)
  await prisma.$disconnect()
  process.exit(1)
})
