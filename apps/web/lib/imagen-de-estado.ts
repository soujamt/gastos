import type { ResumenDeEstado } from "@/lib/resumen-de-estado"

/**
 * Dibuja el estado de cuenta resumido como una imagen para mandarla por
 * WhatsApp. Se dibuja en el navegador, que ya tiene cargada la letra de la app,
 * y siempre en claro: se ve igual sea cual sea el tema de quien la manda.
 *
 * Las medidas van en puntos de un celular de 360 de ancho. Dentro del chat se
 * ve a unas tres cuartas partes, así que la letra no baja de 12 y el alto se
 * cuida: WhatsApp recorta las imágenes muy largas.
 *
 * Solo para el navegador: usa canvas.
 */

const ANCHO = 360
/** Píxeles por punto: sale de 1080 de ancho, nítida también al ampliarla. */
const ESCALA = 3
const MARGEN = 22
const DERECHA = ANCHO - MARGEN
const UTIL = ANCHO - MARGEN * 2

const TINTA = "#171717"
const GRIS = "#5c5f66"
const LINEA = "#e9eaec"
const SUAVE = "#f3f4f6"
const LINEA_EN_SUAVE = "#dddfe4"
/**
 * El azul y el verde del logo, oscuros para que el blanco se lea encima. Van
 * planos: con un degradado la imagen pesa más del doble.
 */
const DEBE = "#0b3480"
const AL_DIA = "#13664e"

type Peso = 400 | 500 | 600

type Estilo = {
  tamano: number
  peso?: Peso
  color?: string
  alinear?: "left" | "right"
  /** Hasta dónde puede llegar. Si no entra se achica, y al final se corta. */
  ancho?: number
}

/** Una franja de la imagen: cuánto ocupa y cómo se pinta desde su borde. */
type Pieza = { alto: number; pintar: (pincel: Pincel, y: number) => void }

export async function imagenDeEstado(resumen: ResumenDeEstado): Promise<File> {
  const letra = getComputedStyle(document.body).fontFamily
  const escrito = JSON.stringify(resumen)
  const [logo] = await Promise.all([
    cargarImagen("/brand/logo.png"),
    // Si la letra no ha llegado, canvas usa otra sin avisar.
    ...([400, 500, 600] satisfies Peso[]).map((peso) =>
      document.fonts.load(`${peso} 16px ${letra}`, escrito)
    ),
  ])

  const piezas = [
    cabecera(resumen, logo),
    espacio(16),
    saldo(resumen),
    espacio(8),
    ...detalle(resumen),
    ...comoPagar(resumen),
    espacio(14),
    pie(resumen),
  ]
  const alto = piezas.reduce((suma, p) => suma + p.alto, 0) + MARGEN * 2

  const lienzo = document.createElement("canvas")
  lienzo.width = ANCHO * ESCALA
  lienzo.height = Math.round(alto * ESCALA)
  const pincel = new Pincel(lienzo, letra)
  pincel.caja(0, 0, ANCHO, alto, 0, "#ffffff")
  let y = MARGEN
  for (const pieza of piezas) {
    pieza.pintar(pincel, y)
    y += pieza.alto
  }

  const imagen = await new Promise<Blob>((listo, fallo) =>
    lienzo.toBlob(
      (blob) => (blob ? listo(blob) : fallo(new Error("Imagen vacía"))),
      "image/png"
    )
  )
  return new File([imagen], nombreDeArchivo(resumen), { type: imagen.type })
}

function cabecera(resumen: ResumenDeEstado, logo: HTMLImageElement): Pieza {
  const lado = 42
  const x = MARGEN + lado + 12
  const ancho = DERECHA - x
  return {
    alto: lado,
    pintar(pincel, y) {
      pincel.imagen(logo, MARGEN, y, lado, 10)
      pincel.escribir(resumen.familia, x, y + 18, {
        tamano: 20,
        peso: 600,
        ancho,
      })
      pincel.escribir(`Estado de cuenta · ${resumen.mes}`, x, y + 37, {
        tamano: 13.5,
        color: GRIS,
        ancho,
      })
    },
  }
}

/** El bloque de color: lo que se lee sin abrir la imagen. */
function saldo({ debe, titulo, monto, nota }: ResumenDeEstado): Pieza {
  const x = MARGEN + 18
  const ancho = UTIL - 36
  const alto = (monto ? 82 : 52) + (nota ? 25 : 0) + 6
  return {
    alto,
    pintar(pincel, y) {
      pincel.caja(MARGEN, y, UTIL, alto, 16, debe ? DEBE : AL_DIA)
      const color = "#ffffff"
      let linea = y + 28
      if (monto) {
        pincel.escribir(titulo, x, linea, { tamano: 15, color, ancho })
        linea += 45
        pincel.escribir(monto, x, linea, {
          tamano: 46,
          peso: 600,
          color,
          ancho,
        })
      } else {
        linea += 11
        pincel.escribir(titulo, x, linea, {
          tamano: 32,
          peso: 600,
          color,
          ancho,
        })
      }
      if (nota) {
        pincel.escribir(nota, x, linea + 27, {
          tamano: 15,
          peso: 500,
          color,
          ancho,
        })
      }
    },
  }
}

function detalle({ filas }: ResumenDeEstado): Pieza[] {
  const alto = 35
  return filas.map(({ nombre, nota, monto }, i) => ({
    alto,
    pintar(pincel, y) {
      if (i > 0) pincel.caja(MARGEN, y, UTIL, 1, 0, LINEA)
      const linea = y + 23
      const libre =
        UTIL -
        pincel.escribir(monto, DERECHA, linea, {
          tamano: 16.5,
          peso: 600,
          alinear: "right",
        }) -
        14
      const usado = pincel.escribir(nombre, MARGEN, linea, {
        tamano: 16.5,
        ancho: nota ? libre * 0.68 : libre,
      })
      if (nota) {
        pincel.escribir(nota, MARGEN + usado + 8, linea, {
          tamano: 13.5,
          color: GRIS,
          ancho: libre - usado - 8,
        })
      }
    },
  }))
}

function comoPagar({ medios, titular, efectivo }: ResumenDeEstado): Pieza[] {
  if (medios.length === 0 && !efectivo) return []
  const altoMedios =
    medios.length > 0 ? 22 + medios.length * 27 + (titular ? 21 : 0) : 0
  const alto = altoMedios + (efectivo ? 38 : 0)
  const izquierda = MARGEN + 16
  const derecha = DERECHA - 16
  return [
    espacio(8),
    {
      alto,
      pintar(pincel, y) {
        pincel.caja(MARGEN, y, UTIL, alto, 14, SUAVE)
        medios.forEach(({ nombre, numero }, i) => {
          const linea = y + 31 + i * 27
          const usado = pincel.escribir(numero, derecha, linea, {
            tamano: 20,
            peso: 600,
            alinear: "right",
          })
          pincel.escribir(nombre, izquierda, linea, {
            tamano: 15.5,
            peso: 500,
            ancho: derecha - izquierda - usado - 12,
          })
        })
        if (titular) {
          pincel.escribir(
            `A nombre de ${titular}`,
            izquierda,
            y + altoMedios - 14,
            { tamano: 13.5, color: GRIS, ancho: derecha - izquierda }
          )
        }
        if (efectivo) {
          const borde = y + altoMedios
          if (altoMedios > 0) {
            pincel.caja(MARGEN, borde, UTIL, 1, 0, LINEA_EN_SUAVE)
          }
          pincel.escribir(efectivo, izquierda, borde + 24, {
            tamano: 15,
            peso: 500,
            ancho: derecha - izquierda,
          })
        }
      },
    },
  ]
}

function pie({ emitido }: ResumenDeEstado): Pieza {
  return {
    alto: 9,
    pintar(pincel, y) {
      pincel.escribir(`GastosFam · Emitido el ${emitido}`, MARGEN, y + 9, {
        tamano: 12,
        color: GRIS,
        ancho: UTIL,
      })
    },
  }
}

function espacio(alto: number): Pieza {
  return { alto, pintar() {} }
}

class Pincel {
  private readonly p: CanvasRenderingContext2D

  constructor(
    lienzo: HTMLCanvasElement,
    private readonly letra: string
  ) {
    const p = lienzo.getContext("2d")
    if (!p) throw new Error("El navegador no puede dibujar la imagen")
    p.scale(ESCALA, ESCALA)
    p.imageSmoothingQuality = "high"
    this.p = p
  }

  /** Escribe en una sola línea y devuelve cuánto ocupó. */
  escribir(texto: string, x: number, y: number, estilo: Estilo): number {
    const { peso = 400, color = TINTA, alinear = "left" } = estilo
    const { ancho = Infinity } = estilo
    let { tamano } = estilo
    const minimo = Math.max(12, tamano * 0.7)
    let usado = this.medir(texto, tamano, peso)
    while (usado > ancho && tamano > minimo) {
      tamano = Math.max(minimo, tamano - 0.5)
      usado = this.medir(texto, tamano, peso)
    }
    let entra = texto
    while (usado > ancho && entra.length > 1) {
      entra = entra.replace(/\s*.…?$/u, "…")
      usado = this.medir(entra, tamano, peso)
    }
    this.p.fillStyle = color
    this.p.textAlign = alinear
    this.p.fillText(entra, x, y)
    return usado
  }

  private medir(texto: string, tamano: number, peso: Peso): number {
    this.p.font = `${peso} ${tamano}px ${this.letra}`
    // Solo la letra grande pide menos aire: apretado, un celular se lee mal.
    // Donde no se pueda, sale con el normal.
    this.p.letterSpacing = tamano >= 24 ? `${tamano * -0.025}px` : "0px"
    return this.p.measureText(texto).width
  }

  caja(
    x: number,
    y: number,
    ancho: number,
    alto: number,
    radio: number,
    color: string
  ) {
    this.p.fillStyle = color
    this.p.beginPath()
    this.p.roundRect(x, y, ancho, alto, radio)
    this.p.fill()
  }

  /** Una imagen cuadrada, con las esquinas redondeadas y un borde fino. */
  imagen(
    imagen: HTMLImageElement,
    x: number,
    y: number,
    lado: number,
    radio: number
  ) {
    this.p.save()
    this.p.beginPath()
    this.p.roundRect(x, y, lado, lado, radio)
    this.p.clip()
    this.p.drawImage(imagen, x, y, lado, lado)
    this.p.restore()
    this.p.strokeStyle = LINEA
    this.p.lineWidth = 1
    this.p.beginPath()
    this.p.roundRect(x, y, lado, lado, radio)
    this.p.stroke()
  }
}

async function cargarImagen(src: string): Promise<HTMLImageElement> {
  const imagen = new Image()
  imagen.src = src
  await imagen.decode()
  return imagen
}

/** "estado-diciembre-2026-fam-julon.png" */
function nombreDeArchivo({ mes, familia }: ResumenDeEstado): string {
  const limpio = `${mes} ${familia}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
  return `estado-${limpio}.png`
}
