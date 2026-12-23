/**
 * A dónde pagan las familias. Lo escribe administración en Pagos y sale en los
 * mensajes y en el estado de cuenta (ver lib/como-pagar.ts).
 */
export type ComoPagar = {
  /** Los 9 dígitos del celular, o vacío si no se usa. */
  yape: string
  plin: string
  /** El nombre que aparece al pagar, para confirmar que es la persona. */
  titular: string
}

/** Los 9 dígitos de un celular peruano, se escriba como se escriba. */
export function leerCelular(texto: string): string | null {
  const digitos = texto.replace(/\D/g, "").replace(/^51(?=\d{9}$)/, "")
  return /^9\d{8}$/.test(digitos) ? digitos : null
}

/** "987 654 321" */
export function celularLegible(numero: string): string {
  return numero.replace(/(\d{3})(?=\d)/g, "$1 ")
}

/** Cada medio con su número, o uno solo si Yape y Plin comparten celular. */
export function mediosDePago({
  yape,
  plin,
}: ComoPagar): { nombre: string; numero: string }[] {
  if (yape && yape === plin) return [{ nombre: "Yape o Plin", numero: yape }]
  return [
    { nombre: "Yape", numero: yape },
    { nombre: "Plin", numero: plin },
  ].filter((medio) => medio.numero)
}
