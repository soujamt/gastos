import { headers } from "next/headers"

/**
 * Origen (protocolo y dominio) con el que se abrió la página, para armar
 * enlaces absolutos que se comparten fuera de la app. En Vercel es el dominio
 * por el que entró quien administra; en local, localhost con su puerto.
 */
export async function origenDeLaPeticion(): Promise<string> {
  const cabeceras = await headers()
  const host = cabeceras.get("x-forwarded-host") ?? cabeceras.get("host")
  if (!host) return ""
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
  const protocolo =
    cabeceras.get("x-forwarded-proto")?.split(",")[0]?.trim() ??
    (local ? "http" : "https")
  return `${protocolo}://${host}`
}
