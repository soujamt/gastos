/**
 * Fotos que respaldan lo anotado en un mes: los medidores y el recibo. Llegan
 * ya reducidas desde el navegador (lib/reducir-foto.ts). Aquí está lo que
 * comparten el navegador y el servidor.
 */

/** Qué muestra: el medidor que comparten todos, el recibo o el de una familia. */
export type LugarDeFoto = "principal" | "recibo" | `familia-${number}`

export function lugarDeFamilia(familyId: number): LugarDeFoto {
  return `familia-${familyId}`
}

/**
 * La foto que respalda el consumo de una familia, la única que ella ve: la de
 * su medidor o, si no tiene, la del principal, que es de donde sale el suyo.
 */
export function lugarDeSuMedicion(familia: {
  id: number
  hasSubmeter: boolean
}): LugarDeFoto {
  return familia.hasSubmeter ? lugarDeFamilia(familia.id) : "principal"
}

/** Valida un lugar y saca su familia, que solo tienen los sub-medidores. */
export function leerLugar(
  valor: string
): { lugar: LugarDeFoto; familyId: number | null } | null {
  if (valor === "principal" || valor === "recibo") {
    return { lugar: valor, familyId: null }
  }
  const id = Number(/^familia-([1-9]\d{0,8})$/.exec(valor)?.[1])
  return id ? { lugar: lugarDeFamilia(id), familyId: id } : null
}

/** Hasta cuánto mide (lado mayor, en píxeles) y pesa una foto ya reducida. */
export type Medida = { lado: number; peso: number }

const MEDIDOR: Medida = { lado: 1280, peso: 120 * 1024 }
// La letra chica de un recibo entero necesita más que los dígitos de un medidor.
const RECIBO: Medida = { lado: 1600, peso: 240 * 1024 }

export function medidaDe(lugar: LugarDeFoto): Medida {
  return lugar === "recibo" ? RECIBO : MEDIDOR
}

/** Tope del servidor: con holgura, por si una foto difícil no baja tanto. */
export const PESO_MAXIMO = 500 * 1024

/** Dónde se piden con sesión. El enlace público tiene su propia ruta. */
const RUTA_CON_SESION = "/api/fotos"

/** Una foto guardada, lista para mostrarla. */
export type Foto = {
  id: number
  src: string
  ancho: number
  alto: number
  /** En bytes. */
  peso: number
  /** El día que dice la cámara ("AAAA-MM-DD"), si la foto lo trae. */
  fecha: string | null
}

/** Los campos de `Photo` que forman una `Foto`: nunca la imagen, que pesa. */
export const CAMPOS_DE_FOTO = {
  id: true,
  slot: true,
  familyId: true,
  width: true,
  height: true,
  size: true,
  takenAt: true,
} as const

export function aFoto(
  fila: {
    id: number
    width: number
    height: number
    size: number
    takenAt: Date | null
  },
  ruta = RUTA_CON_SESION
): Foto {
  return {
    id: fila.id,
    src: `${ruta}/${fila.id}`,
    ancho: fila.width,
    alto: fila.height,
    peso: fila.size,
    fecha: fila.takenAt?.toISOString().slice(0, 10) ?? null,
  }
}

export type TipoDeFoto = "image/jpeg" | "image/webp"

/** El tipo real según sus primeros bytes, no el que diga quien la envía. */
export function tipoDeFoto(bytes: Uint8Array): TipoDeFoto | null {
  const son = (desde: number, ...valores: number[]) =>
    valores.every((v, i) => bytes[desde + i] === v)
  if (son(0, 0xff, 0xd8, 0xff)) return "image/jpeg"
  // "RIFF", cuatro bytes de tamaño y "WEBP".
  if (son(0, 0x52, 0x49, 0x46, 0x46) && son(8, 0x57, 0x45, 0x42, 0x50)) {
    return "image/webp"
  }
  return null
}

/**
 * "96 KB" o "3.4 MB", con un espacio que no se parte al bajar de línea. De a
 * mil, como los muestran una Mac y un iPhone: así coincide con el archivo.
 */
export function pesoLegible(bytes: number): string {
  const kb = Math.max(1, Math.round(bytes / 1000))
  return kb < 1000 ? `${kb}\u00a0KB` : `${(bytes / 1e6).toFixed(1)}\u00a0MB`
}
