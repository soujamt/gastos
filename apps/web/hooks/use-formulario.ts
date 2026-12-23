import {
  startTransition,
  type SubmitEvent,
  useActionState,
  useRef,
} from "react"
import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
} from "next/navigation"

import { marcarReintento } from "@/lib/reintento"

/** Lo que devuelve una acción; `error` si no se pudo guardar, y por qué. */
type ConAviso = { error?: string } | undefined

/**
 * Un formulario que conserva lo escrito cuando no se pudo guardar, sea porque
 * la acción devuelve un error o porque se cortó la conexión.
 *
 * Con `action`, React devuelve los campos a su valor inicial al terminar, haya
 * guardado o no: tras un aviso habría que escribir todo otra vez, y una fecha
 * cambiada volvería a la de antes sin que se note. Enviado desde `onSubmit` no
 * lo hace. `action` queda para quien envía antes de que cargue la página.
 *
 * Devuelve el estado de la acción, lo que va en el <form> y si se está enviando.
 */
export function useFormulario<Estado extends ConAviso>(
  accion: (previo: Awaited<Estado>, datos: FormData) => Promise<Estado>,
  inicial: Awaited<Estado>,
  /** Cambia lo que se dice si no hubo respuesta. */
  para: "guardar" | "ingresar" = "guardar"
) {
  // Cuándo se envió lo que se quedó sin respuesta: puede que sí se guardara.
  const sinRespuesta = useRef<number | null>(null)
  // Tiene que ser la acción tal cual: con una función del navegador no se
  // podría enviar sin JavaScript. Su respuesta llega con la página.
  const [alCargar, action] = useActionState(accion, inicial)
  const [estado, enviar, enviando] = useActionState(intentar, alCargar)

  async function intentar(
    previo: Awaited<Estado>,
    datos: FormData
  ): Promise<Estado> {
    const inicio = Date.now()
    if (sinRespuesta.current !== null) {
      marcarReintento(datos, sinRespuesta.current)
    }
    try {
      const respuesta = await accion(previo, datos)
      sinRespuesta.current = null
      return respuesta
    } catch (error) {
      // Una acción que redirige también llega por aquí.
      unstable_rethrow(error)
      sinRespuesta.current ??= inicio
      return { error: avisos[para][motivoDe(error)] } as Estado
    }
  }

  function onSubmit(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos = new FormData(evento.currentTarget)
    // El botón con el que se envía también cuenta, si tiene nombre.
    const boton = evento.nativeEvent.submitter
    if (boton instanceof HTMLButtonElement && boton.name) {
      datos.append(boton.name, boton.value)
    }
    startTransition(() => enviar(datos))
  }

  return [estado, { action, onSubmit }, enviando] as const
}

/** Por qué la acción no llegó a responder. */
function motivoDe(error: unknown) {
  if (unstable_isUnrecognizedActionError(error)) return "otraVersion"
  // fetch rechaza con TypeError cuando no hay red o se corta.
  if (!navigator.onLine || error instanceof TypeError) return "sinConexion"
  return "fallo"
}

/**
 * Qué decir en cada caso. Sin estos avisos, la pantalla entera se cambiaría
 * por la de error y se perdería lo escrito.
 */
const avisos: Record<
  "guardar" | "ingresar",
  Record<ReturnType<typeof motivoDe>, string>
> = {
  guardar: {
    otraVersion:
      "La app se actualizó mientras tenías esta pantalla abierta y no se guardó. Copia lo que escribiste y recarga la página.",
    sinConexion:
      "Se cortó la conexión. Lo que escribiste sigue aquí: vuelve a intentarlo cuando tengas señal. No se guardará dos veces.",
    fallo:
      "Algo falló al guardar. Lo que escribiste sigue aquí: vuelve a intentarlo en un momento. No se guardará dos veces. Si sigue igual, copia lo que escribiste y recarga la página.",
  },
  ingresar: {
    otraVersion:
      "La app se actualizó mientras tenías esta pantalla abierta. Recarga la página e ingresa de nuevo.",
    sinConexion:
      "Se cortó la conexión. Vuelve a intentarlo cuando tengas señal.",
    fallo:
      "No se pudo ingresar. Vuelve a intentarlo en un momento. Si sigue igual, recarga la página.",
  },
}
