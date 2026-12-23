import { startTransition, type SubmitEvent, useActionState } from "react"

/**
 * Un formulario que conserva lo escrito cuando la acción devuelve un error.
 *
 * Con `action`, React devuelve los campos a su valor inicial al terminar, haya
 * guardado o no: tras un aviso habría que escribir todo otra vez, y una fecha
 * cambiada volvería a la de antes sin que se note. Enviado desde `onSubmit` no
 * lo hace. `action` queda para quien envía antes de que cargue la página.
 *
 * Devuelve el estado de la acción, lo que va en el <form> y si se está enviando.
 */
export function useFormulario<Estado>(
  accion: (
    previo: Awaited<Estado>,
    datos: FormData
  ) => Estado | Promise<Estado>,
  inicial: Awaited<Estado>
) {
  const [estado, enviar, enviando] = useActionState(accion, inicial)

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

  return [estado, { action: enviar, onSubmit }, enviando] as const
}
