import "dotenv/config"

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { prisma } from "../lib/prisma"
import { archivosDelRespaldo, datosDelRespaldo } from "../lib/respaldo"

/**
 * Saca toda la base a una carpeta, con lo mismo que trae el respaldo que se
 * descarga desde la app más las contraseñas cifradas, para mudarla a otra base
 * sin perder nada. Contraparte: import-data.ts
 */
async function main() {
  const here = dirname(fileURLToPath(import.meta.url))
  const carpeta = process.env.EXPORT_DIR ?? join(here, "data", "respaldo")

  let archivos = 0
  for await (const { nombre, datos } of archivosDelRespaldo(
    await datosDelRespaldo({ conContrasenas: true })
  )) {
    const destino = join(carpeta, nombre)
    mkdirSync(dirname(destino), { recursive: true })
    writeFileSync(destino, datos)
    archivos++
  }
  console.log(`${archivos} archivos en ${carpeta}`)

  await prisma.$disconnect()
}

main().catch(async (error) => {
  console.error(error)
  await prisma.$disconnect()
  process.exit(1)
})
