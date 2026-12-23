/**
 * Las tablas de captura del período (lecturas, otros cargos) se vuelven una
 * tarjeta por familia cuando no caben en su recuadro (`@2xl`), para anotar desde
 * el celular o una tablet sin desplazarse de lado. Son las mismas filas y los
 * mismos campos: solo cambia el `display`, así el formulario envía una sola vez
 * cada valor.
 */

/** La fila pasa a grilla de dos columnas; la cabecera de la tabla se oculta. */
export const filaTarjeta =
  "@max-2xl:grid @max-2xl:grid-cols-2 @max-2xl:items-start @max-2xl:gap-x-3 @max-2xl:gap-y-3 @max-2xl:px-4 @max-2xl:py-4"

/** Etiqueta de un campo: visible en la tarjeta; en la tabla la da la cabecera. */
export const etiquetaCampo =
  "mb-1.5 block text-xs font-medium text-muted-foreground @2xl:sr-only"

/** Campos más altos en la tarjeta: mejor blanco para el dedo. */
export const campoTabla = "h-9 @max-2xl:h-11"

/** Sin las flechas del campo numérico: su lugar lo ocupa el candado. */
export const sinFlechas =
  "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"

/** Un campo que no se escribe se ve como los demás de solo lectura. */
export const soloLectura =
  "read-only:border-dashed read-only:bg-transparent read-only:shadow-none dark:read-only:bg-transparent"
