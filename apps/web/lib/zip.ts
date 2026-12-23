import { crc32, deflateRawSync } from "node:zlib"

import { hoyEnLima } from "@/lib/fechas"

export type Archivo = {
  /** Con su carpeta: "fotos/2026-12/Recibo.webp". */
  nombre: string
  datos: Uint8Array
  /** Ya viene comprimido, como una foto: se guarda tal cual. */
  comprimido?: boolean
}

const UTF8 = 0x0800
const SIN_COMPRIMIR = 0
const DEFLATE = 8

/** Hoy en Lima, como guarda las fechas un .zip: años desde 1980, mes y día. */
function fechaDeZip() {
  const [anio = 1980, mes = 1, dia = 1] = hoyEnLima().split("-").map(Number)
  return ((anio - 1980) << 9) | (mes << 5) | dia
}

/**
 * Un .zip por partes, un archivo a la vez: así se puede ir enviando sin tener
 * todas las fotos en memoria.
 */
export async function* zip(
  archivos: Iterable<Archivo> | AsyncIterable<Archivo>
): AsyncGenerator<Uint8Array<ArrayBuffer>> {
  const fecha = fechaDeZip()
  const indice: Buffer<ArrayBuffer>[] = []
  let posicion = 0

  for await (const { nombre, datos, comprimido } of archivos) {
    const ruta = Buffer.from(nombre)
    const contenido = Buffer.from(comprimido ? datos : deflateRawSync(datos))

    // Lo que repiten la cabecera del archivo y su entrada en el índice.
    const comun = Buffer.alloc(26)
    comun.writeUInt16LE(20, 0) // versión que hace falta para abrirlo
    comun.writeUInt16LE(UTF8, 2)
    comun.writeUInt16LE(comprimido ? SIN_COMPRIMIR : DEFLATE, 4)
    comun.writeUInt16LE(fecha, 8)
    comun.writeUInt32LE(crc32(datos), 10)
    comun.writeUInt32LE(contenido.length, 14)
    comun.writeUInt32LE(datos.length, 18)
    comun.writeUInt16LE(ruta.length, 22)

    const cabecera = Buffer.concat([Buffer.from("PK\x03\x04"), comun, ruta])
    yield cabecera
    yield contenido

    const alFinal = Buffer.alloc(14)
    alFinal.writeUInt32LE(posicion, 10)
    indice.push(
      Buffer.concat([
        Buffer.from("PK\x01\x02"),
        Buffer.from([20, 0]), // versión con la que se hizo
        comun,
        alFinal,
        ruta,
      ])
    )
    posicion += cabecera.length + contenido.length
  }

  const todo = Buffer.concat(indice)
  const cierre = Buffer.alloc(22)
  cierre.write("PK\x05\x06", "latin1")
  cierre.writeUInt16LE(indice.length, 8)
  cierre.writeUInt16LE(indice.length, 10)
  cierre.writeUInt32LE(todo.length, 12)
  cierre.writeUInt32LE(posicion, 16)
  yield todo
  yield cierre
}
