import Link from "next/link"

import { buttonVariants } from "@workspace/ui/components/button"
import { EmptyState } from "@workspace/ui/components/empty-state"
import { IconoBuscar } from "@workspace/ui/components/iconos"

/** Un registro que no existe (p. ej. un período borrado), dentro del panel. */
export default function NoEncontradaEnElPanel() {
  return (
    <EmptyState
      icon={IconoBuscar}
      title="No encontramos esta página"
      description="Puede que el enlace esté mal escrito o que el registro se haya eliminado."
      action={
        <Link href="/" className={buttonVariants({ size: "sm" })}>
          Ir al inicio
        </Link>
      }
    />
  )
}
