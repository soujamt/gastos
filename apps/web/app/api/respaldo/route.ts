import { descarga } from "@/lib/descarga"
import {
  anotarRespaldo,
  archivosDelRespaldo,
  type DatosDelRespaldo,
  datosDelRespaldo,
  nombreDelRespaldo,
} from "@/lib/respaldo"
import { requireAdminPage } from "@/lib/viewer"
import { zip } from "@/lib/zip"

/** Todo el sistema en un .zip. Solo administración. */
export async function GET() {
  await requireAdminPage()
  const datos = await datosDelRespaldo()
  return descarga(respaldo(datos), nombreDelRespaldo(datos), "application/zip")
}

/**
 * El archivo no se guarda en el sistema: solo queda anotado, y recién cuando ya
 * se envió entero. Una descarga cancelada no cuenta.
 */
async function* respaldo(datos: DatosDelRespaldo) {
  let peso = 0
  for await (const parte of zip(archivosDelRespaldo(datos))) {
    peso += parte.length
    yield parte
  }
  await anotarRespaldo(datos, peso)
}
