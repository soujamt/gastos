import { descarga } from "@/lib/descarga"
import {
  anotarRespaldo,
  archivosDelRespaldo,
  nombreConFecha,
} from "@/lib/respaldo"
import { requireAdminPage } from "@/lib/viewer"
import { zip } from "@/lib/zip"

/** Todo el sistema en un .zip. Solo administración. */
export async function GET() {
  await requireAdminPage()
  return descarga(
    respaldo(),
    `${nombreConFecha("respaldo-gastos")}.zip`,
    "application/zip"
  )
}

/** Queda anotado cuando ya se envió entero. */
async function* respaldo() {
  yield* zip(archivosDelRespaldo())
  await anotarRespaldo()
}
