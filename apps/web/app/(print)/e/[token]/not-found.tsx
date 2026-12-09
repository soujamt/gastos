import { PantallaAviso } from "@/components/pantalla-aviso"

/**
 * Enlace de estado de cuenta con la firma alterada o incompleta (o de antes
 * de cambiar AUTH_SECRET). Quien lo abre no tiene cuenta: no se le ofrece el
 * login, solo qué hacer.
 */
export default function EnlaceNoValido() {
  return (
    <PantallaAviso
      etiqueta="Enlace no válido"
      titulo="Este enlace no funciona"
      className="min-h-[70svh]"
    >
      Puede estar incompleto o ya no ser válido. Pide a quien te envió el estado
      de cuenta que te mande un enlace nuevo.
    </PantallaAviso>
  )
}
