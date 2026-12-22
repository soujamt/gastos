"use client"

import { useEffect, useReducer } from "react"

// Un segundo da tiempo a que un celular lento termine de dibujar entre uno y
// otro; con menos, cada empujón podría reiniciar un dibujo a medias.
const CADA_MS = 1_000
const DURANTE_MS = 20_000

/**
 * Red de seguridad para un error del React que trae Next 16.2: si un dato llega
 * justo mientras se dibuja la pantalla nueva, React pierde el aviso y se queda
 * esperando. El pago ya está guardado, pero el diálogo sigue en "Guardando…" y
 * dan ganas de registrarlo otra vez. Solo pasa con el build de producción.
 *
 * Cualquier cambio de estado lo destraba, así que después de cada clic o envío
 * se provoca uno por segundo durante un rato.
 *
 * Next 16.3 ya trae el arreglo (`pingSuspendedRoot`, en react-dom): al
 * actualizar, borrar este archivo y su uso en el layout raíz.
 */
export function DestrabarEsperas() {
  const [, empujar] = useReducer((n: number) => n + 1, 0)

  useEffect(() => {
    let hasta = 0
    let reloj: ReturnType<typeof setInterval> | undefined

    function detener() {
      clearInterval(reloj)
      reloj = undefined
    }

    function vigilar() {
      hasta = Date.now() + DURANTE_MS
      reloj ??= setInterval(() => {
        empujar()
        if (Date.now() >= hasta) detener()
      }, CADA_MS)
    }

    // En captura: un componente puede frenar el evento antes de que suba.
    window.addEventListener("click", vigilar, true)
    window.addEventListener("submit", vigilar, true)
    return () => {
      detener()
      window.removeEventListener("click", vigilar, true)
      window.removeEventListener("submit", vigilar, true)
    }
  }, [])

  return null
}
