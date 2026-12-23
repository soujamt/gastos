/**
 * Las tablas de captura del período (lecturas, otros cargos) se vuelven una
 * tarjeta por familia debajo de `sm`, para anotar desde el celular sin
 * desplazarse de lado. Son las mismas filas y los mismos campos: solo cambia
 * el `display`, así el formulario envía una sola vez cada valor.
 */

/** La fila pasa a grilla de dos columnas; la cabecera de la tabla se oculta. */
export const filaTarjeta =
  "max-sm:grid max-sm:grid-cols-2 max-sm:items-start max-sm:gap-x-3 max-sm:gap-y-3 max-sm:px-4 max-sm:py-4"

/** Etiqueta de un campo: visible en el celular; en la tabla la da la cabecera. */
export const etiquetaCampo =
  "mb-1.5 block text-xs font-medium text-muted-foreground sm:sr-only"

/** Campos más altos en el celular: mejor blanco para el dedo. */
export const campoTabla = "h-9 max-sm:h-11"

/** Sin las flechas del campo numérico: su lugar lo ocupa el candado. */
export const sinFlechas =
  "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"

/** Un campo que no se escribe se ve como los demás de solo lectura. */
export const soloLectura =
  "read-only:border-dashed read-only:bg-transparent read-only:shadow-none dark:read-only:bg-transparent"
