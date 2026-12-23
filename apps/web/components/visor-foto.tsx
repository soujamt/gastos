"use client"

import Image from "next/image"
import {
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useRef,
  useState,
} from "react"
import { flushSync } from "react-dom"

import {
  Dialog,
  DialogBackdrop,
  DialogBody,
  DialogCloseButton,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { cn } from "@workspace/ui/lib/utils"

import { type Foto, pesoLegible } from "@/lib/fotos"

const dia = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  year: "numeric",
  // El día de la cámara es un día del calendario (ver lib/fechas.ts).
  timeZone: "UTC",
})

/** La foto en grande. Al tocarla se amplía justo donde se tocó. */
export function VisorFoto({
  titulo,
  foto,
  open,
  onOpenChange,
  finalFocus,
  children,
}: {
  titulo: string
  foto: Foto
  open: boolean
  onOpenChange: (open: boolean) => void
  finalFocus?: RefObject<HTMLElement | null>
  /** Acciones al pie, si se puede cambiar o eliminar. */
  children?: ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup finalFocus={finalFocus} className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{titulo}</DialogTitle>
            <DialogDescription>
              {foto.fecha
                ? `Tomada el ${dia.format(new Date(foto.fecha))} · `
                : ""}
              {pesoLegible(foto.peso)}
            </DialogDescription>
            <DialogCloseButton />
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <FotoAmpliable titulo={titulo} foto={foto} />
            {children}
          </DialogBody>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}

function FotoAmpliable({ titulo, foto }: { titulo: string; foto: Foto }) {
  const marcoRef = useRef<HTMLDivElement>(null)
  const [ampliada, setAmpliada] = useState(false)

  function alternar(evento: MouseEvent<HTMLButtonElement>) {
    const marco = marcoRef.current
    if (ampliada || !marco) {
      setAmpliada(false)
      return
    }
    // Con el teclado no hay punto tocado: se amplía el centro.
    const caja = evento.currentTarget.getBoundingClientRect()
    const conPuntero = evento.detail > 0
    const x = conPuntero ? (evento.clientX - caja.left) / caja.width : 0.5
    const y = conPuntero ? (evento.clientY - caja.top) / caja.height : 0.5
    flushSync(() => setAmpliada(true))
    marco.scrollTo({
      left: x * marco.scrollWidth - marco.clientWidth / 2,
      top: y * marco.scrollHeight - marco.clientHeight / 2,
    })
  }

  return (
    <div
      ref={marcoRef}
      className="max-h-[58dvh] overflow-auto overscroll-contain rounded-xl bg-muted"
    >
      <button
        type="button"
        onClick={alternar}
        aria-label={ampliada ? "Ver la foto completa" : "Ampliar la foto"}
        className={cn(
          "block rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset",
          ampliada ? "w-max cursor-zoom-out" : "mx-auto cursor-zoom-in"
        )}
      >
        <Image
          src={foto.src}
          alt={titulo}
          width={foto.ancho}
          height={foto.alto}
          // Ya viene reducida, y el optimizador no tiene la sesión para pedirla.
          unoptimized
          className={cn(
            "rounded-xl",
            ampliada
              ? "h-auto max-w-none"
              : "h-auto max-h-[58dvh] w-auto max-w-full"
          )}
        />
      </button>
    </div>
  )
}

/** Un botón que abre la foto en grande. Lo que muestra lo pone quien lo usa. */
export function VerFoto({
  titulo,
  foto,
  className,
  children,
}: {
  titulo: string
  foto: Foto
  className?: string
  children: ReactNode
}) {
  const botonRef = useRef<HTMLButtonElement>(null)
  const [abierta, setAbierta] = useState(false)

  return (
    <>
      <button
        ref={botonRef}
        type="button"
        onClick={() => setAbierta(true)}
        aria-label={`Ver foto: ${titulo}`}
        title="Ver foto"
        className={className}
      >
        {children}
      </button>
      <VisorFoto
        titulo={titulo}
        foto={foto}
        open={abierta}
        onOpenChange={setAbierta}
        finalFocus={botonRef}
      />
    </>
  )
}
