import type { Medida } from "@/lib/fotos"

/**
 * Reduce una foto en el navegador, antes de subirla: una del celular pesa de 2
 * a 5 MB y para leer un medidor sobra con unos 100 KB. Así sube rápido con
 * datos móviles y casi no ocupa en la base. De paso, al volver a dibujarla se
 * pierden sus datos ocultos, entre ellos la ubicación.
 *
 * Solo para el navegador: usa canvas.
 */

export type FotoReducida = {
  archivo: Blob
  ancho: number
  alto: number
  /** El día que dice la cámara ("AAAA-MM-DD"), si la foto lo trae. */
  fecha: string | null
}

/** Se prueba de la mejor a la más liviana hasta que quepa. */
const CALIDADES = [0.75, 0.65, 0.55, 0.45]
/** Si ni así cabe, se achica y se vuelve a probar, a lo más estas veces. */
const VUELTAS = 3

export async function reducirFoto(
  original: Blob,
  medida: Medida
): Promise<FotoReducida> {
  const url = URL.createObjectURL(original)
  try {
    const imagen = new Image()
    imagen.src = url
    const [fecha] = await Promise.all([
      diaDeLaCamara(original),
      imagen.decode(),
    ])

    // El navegador ya la entrega derecha aunque se tomara con el celular de lado.
    const { naturalWidth, naturalHeight } = imagen
    let escala = Math.min(
      1,
      medida.lado / Math.max(naturalWidth, naturalHeight)
    )
    let mejor: FotoReducida | null = null
    for (let vuelta = 0; vuelta < VUELTAS; vuelta++) {
      const ancho = Math.max(1, Math.round(naturalWidth * escala))
      const alto = Math.max(1, Math.round(naturalHeight * escala))
      const lienzo = achicar(imagen, ancho, alto)
      for (const calidad of CALIDADES) {
        const archivo = await codificar(lienzo, calidad)
        mejor = { archivo, ancho, alto, fecha }
        if (archivo.size <= medida.peso) return mejor
      }
      escala *= 0.8
    }
    return mejor!
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Achica de mitad en mitad: de un solo salto, los dígitos quedan dentados. */
function achicar(imagen: HTMLImageElement, ancho: number, alto: number) {
  let fuente: HTMLImageElement | HTMLCanvasElement = imagen
  let w = imagen.naturalWidth
  let h = imagen.naturalHeight
  while (w / 2 >= ancho && h / 2 >= alto) {
    w = Math.round(w / 2)
    h = Math.round(h / 2)
    fuente = pintar(fuente, w, h)
  }
  return pintar(fuente, ancho, alto)
}

function pintar(
  fuente: HTMLImageElement | HTMLCanvasElement,
  ancho: number,
  alto: number
) {
  const lienzo = document.createElement("canvas")
  lienzo.width = ancho
  lienzo.height = alto
  const pincel = lienzo.getContext("2d")
  if (!pincel) throw new Error("El navegador no puede procesar imágenes")
  // Lo transparente de una captura saldría negro en JPEG.
  pincel.fillStyle = "#fff"
  pincel.fillRect(0, 0, ancho, alto)
  pincel.imageSmoothingEnabled = true
  pincel.imageSmoothingQuality = "high"
  pincel.drawImage(fuente, 0, 0, ancho, alto)
  return lienzo
}

/** WebP pesa menos, pero Safari no lo escribe (devuelve PNG): ahí va JPEG. */
let tipo = "image/webp"

async function codificar(
  lienzo: HTMLCanvasElement,
  calidad: number
): Promise<Blob> {
  const pedido = tipo
  const archivo = await new Promise<Blob | null>((listo) =>
    lienzo.toBlob(listo, pedido, calidad)
  )
  if (archivo?.type === pedido) return archivo
  if (pedido === "image/jpeg") throw new Error("No se pudo comprimir la foto")
  tipo = "image/jpeg"
  return codificar(lienzo, calidad)
}

/**
 * El día en que se tomó, según los datos EXIF que pone la cámara. Null si no
 * los trae: WhatsApp, por ejemplo, los borra.
 */
async function diaDeLaCamara(archivo: Blob): Promise<string | null> {
  try {
    const datos = new DataView(await archivo.slice(0, 512 * 1024).arrayBuffer())
    const inicio = buscarExif(datos)
    if (inicio === null) return null

    // Cabecera TIFF: "II" o "MM" dice el orden de los bytes.
    const alReves = datos.getUint16(inicio) === 0x4949
    const corto = (en: number) => datos.getUint16(inicio + en, alReves)
    const largo = (en: number) => datos.getUint32(inicio + en, alReves)
    /** Dónde está el valor de una etiqueta dentro de un directorio. */
    const buscar = (directorio: number, etiqueta: number) => {
      const cuantas = corto(directorio)
      for (let i = 0; i < cuantas; i++) {
        const entrada = directorio + 2 + i * 12
        if (corto(entrada) === etiqueta) return largo(entrada + 8)
      }
      return null
    }

    const exif = buscar(largo(4), 0x8769)
    const cuando = exif === null ? null : buscar(exif, 0x9003)
    if (cuando === null) return null
    let texto = ""
    for (let i = 0; i < 10; i++) {
      texto += String.fromCharCode(datos.getUint8(inicio + cuando + i))
    }
    // "2026:12:22 18:05:11"
    const partes = /^(\d{4}):(\d{2}):(\d{2})$/.exec(texto)
    return partes ? `${partes[1]}-${partes[2]}-${partes[3]}` : null
  } catch {
    // Un archivo cortado o raro no impide subir la foto.
    return null
  }
}

/** Busca "Exif\0\0" seguido de una cabecera TIFF; sirve en JPEG y en HEIC. */
function buscarExif(datos: DataView): number | null {
  for (let i = 0; i + 14 <= datos.byteLength; i++) {
    if (datos.getUint32(i) !== 0x45786966 || datos.getUint16(i + 4) !== 0) {
      continue
    }
    const orden = datos.getUint16(i + 6)
    if (orden === 0x4949 || orden === 0x4d4d) return i + 6
  }
  return null
}
