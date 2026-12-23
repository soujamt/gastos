import { descarga } from "@/lib/descarga"
import { libroDeGastos } from "@/lib/libro-de-gastos"
import { nombreConFecha } from "@/lib/respaldo"
import { requireAdminPage } from "@/lib/viewer"

/** Todo lo registrado, en Excel. Solo administración. */
export async function GET() {
  await requireAdminPage()
  return descarga(
    libro(),
    `${nombreConFecha("gastos")}.xlsx`,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  )
}

async function* libro() {
  yield new Uint8Array(await libroDeGastos())
}
