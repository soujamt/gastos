import Link from "next/link"

import { buttonVariants } from "@workspace/ui/components/button"

import { PantallaAviso } from "@/components/pantalla-aviso"

/**
 * Cualquier dirección que no existe. Va sin la barra lateral porque no se
 * sabe si hay sesión: "Ir al inicio" lleva al panel o, sin sesión, al login.
 */
export default function NoEncontrada() {
  return (
    <PantallaAviso
      etiqueta="Error 404"
      titulo="No encontramos esta página"
      acciones={
        <Link href="/" className={buttonVariants()}>
          Ir al inicio
        </Link>
      }
    >
      Puede que el enlace esté mal escrito o que la página ya no exista.
    </PantallaAviso>
  )
}
