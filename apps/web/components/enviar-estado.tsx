"use client"

import { type ComponentProps, useEffect, useRef, useState } from "react"
import {
  IconoCheck,
  IconoCopiar,
  IconoMensajeCobro,
} from "@workspace/ui/components/iconos"

import { Button, buttonVariants } from "@workspace/ui/components/button"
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
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import { cn } from "@workspace/ui/lib/utils"

import { marcarEnvio } from "@/app/(app)/periodos/envios"
import { EnlaceDeEnvio } from "@/components/enlace-de-envio"
import { imagenDeEstado } from "@/lib/imagen-de-estado"
import type { ResumenDeEstado } from "@/lib/resumen-de-estado"

type Imagen = {
  archivo: File
  url: string
  /** Lo mismo que se ve, para quien usa lector de pantalla. */
  dice: string
}

/**
 * El botón de enviar el estado de cuenta de una familia y lo que abre: la
 * imagen resumida, que se lee en el chat sin abrir nada, o el mensaje con el
 * enlace al detalle.
 *
 * La imagen va sola. En el iPhone, si se comparte junto con un texto, WhatsApp
 * recibe una de las dos cosas y no la otra.
 */
export function EnviarEstado({
  periodId,
  familyId,
  familia,
  mensajeHref,
  esRecordatorio = false,
  ...boton
}: {
  periodId: number
  familyId: number
  familia: string
  /** El enlace a WhatsApp con el mensaje escrito. */
  mensajeHref: string
  /** El mensaje recuerda una deuda: mandarlo no anota el estado de cuenta. */
  esRecordatorio?: boolean
} & ComponentProps<typeof DialogTrigger>) {
  const [abierto, setAbierto] = useState(false)
  const [imagen, setImagen] = useState<Imagen | null>(null)
  const [fallo, setFallo] = useState(false)
  // Un celular se la pasa a WhatsApp; en la computadora se copia y se pega.
  const [seComparte, setSeComparte] = useState(false)
  const [copiada, setCopiada] = useState(false)
  const pedido = useRef(0)

  const url = imagen?.url
  useEffect(() => {
    if (url) return () => URL.revokeObjectURL(url)
  }, [url])

  async function preparar() {
    const este = ++pedido.current
    setImagen(null)
    setFallo(false)
    setCopiada(false)
    setSeComparte(esCelular())
    try {
      const lista = await prepararImagen(periodId, familyId)
      if (este !== pedido.current) {
        URL.revokeObjectURL(lista.url)
        return
      }
      setImagen(lista)
      setSeComparte(
        esCelular() && !!navigator.canShare?.({ files: [lista.archivo] })
      )
    } catch {
      if (este === pedido.current) setFallo(true)
    }
  }

  function alCambiar(abrir: boolean) {
    setAbierto(abrir)
    if (abrir) void preparar()
  }

  // La marca ya quedó en el servidor aunque se corte la respuesta.
  const anotar = () => marcarEnvio(periodId, familyId, true).catch(() => {})

  async function compartir({ archivo }: Imagen) {
    try {
      await navigator.share({ files: [archivo] })
    } catch (error) {
      const seArrepintio =
        error instanceof DOMException && error.name === "AbortError"
      // Si el celular no la deja pasar, queda copiarla.
      if (!seArrepintio) setSeComparte(false)
      return
    }
    void anotar()
    setAbierto(false)
  }

  async function copiar({ archivo, url }: Imagen) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ [archivo.type]: archivo }),
      ])
      setCopiada(true)
    } catch {
      // Sin permiso para copiar: se descarga y se adjunta a mano.
      Object.assign(document.createElement("a"), {
        href: url,
        download: archivo.name,
      }).click()
    }
    void anotar()
  }

  const ayuda = fallo
    ? "Mientras tanto, puedes enviar el mensaje con el enlace."
    : !imagen
      ? "Preparando la imagen…"
      : seComparte
        ? "Elige WhatsApp y el chat de la familia."
        : copiada
          ? "Imagen copiada. Ahora pégala en su chat de WhatsApp."
          : "Cópiala y pégala en su chat de WhatsApp."

  return (
    <Dialog open={abierto} onOpenChange={alCambiar}>
      <DialogTrigger {...boton} />
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enviar a {familia}</DialogTitle>
            <DialogDescription>
              Se lee completa en el chat, sin abrir ningún enlace.
            </DialogDescription>
            <DialogCloseButton />
          </DialogHeader>
          <DialogBody className="flex flex-1 items-start justify-center">
            {fallo ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center text-sm">
                <p role="alert">No se pudo preparar la imagen.</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={preparar}
                >
                  Intentar otra vez
                </Button>
              </div>
            ) : imagen ? (
              // eslint-disable-next-line @next/next/no-img-element -- se acaba de dibujar aquí: no hay nada que optimizar
              <img
                src={imagen.url}
                alt={imagen.dice}
                className="h-auto max-h-[clamp(12rem,100dvh_-_25rem,52dvh)] w-auto max-w-full rounded-xl ring-1 ring-foreground/10"
              />
            ) : (
              <div className="aspect-3/4 h-[clamp(12rem,100dvh_-_25rem,52dvh)] max-w-full rounded-xl bg-muted motion-safe:animate-pulse" />
            )}
          </DialogBody>
          <div className="flex shrink-0 flex-col gap-3 border-t px-5 py-4 sm:px-6">
            <p
              role="status"
              className="text-xs text-pretty text-muted-foreground"
            >
              {ayuda}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Button
                type="button"
                disabled={!imagen}
                onClick={() =>
                  imagen && (seComparte ? compartir(imagen) : copiar(imagen))
                }
                className="max-sm:h-11 sm:flex-1"
              >
                {seComparte ? (
                  <IconoMensajeCobro />
                ) : copiada ? (
                  <IconoCheck />
                ) : (
                  <IconoCopiar />
                )}
                {seComparte
                  ? "Enviar imagen"
                  : copiada
                    ? "Imagen copiada"
                    : "Copiar imagen"}
              </Button>
              <EnlaceDeEnvio
                href={mensajeHref}
                alEnviar={async () => {
                  if (!esRecordatorio) await anotar()
                }}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "max-sm:h-11 sm:flex-1"
                )}
              >
                Mensaje con enlace
              </EnlaceDeEnvio>
            </div>
          </div>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}

async function prepararImagen(
  periodId: number,
  familyId: number
): Promise<Imagen> {
  const respuesta = await fetch(`/api/estado/${periodId}/${familyId}`)
  if (!respuesta.ok) throw new Error(`Respondió ${respuesta.status}`)
  const resumen: ResumenDeEstado = await respuesta.json()
  const archivo = await imagenDeEstado(resumen)
  return {
    archivo,
    url: URL.createObjectURL(archivo),
    dice: enPalabras(resumen),
  }
}

/** Se maneja con el dedo: también una tableta. */
const esCelular = () => window.matchMedia("(pointer: coarse)").matches

function enPalabras(r: ResumenDeEstado): string {
  return [
    `Estado de cuenta de ${r.familia}, ${r.mes}`,
    [r.titulo, r.monto].filter(Boolean).join(": "),
    r.nota,
    ...r.filas.map((f) =>
      [f.nombre, f.nota && `(${f.nota})`, f.monto].filter(Boolean).join(" ")
    ),
    ...r.medios.map((m) => `${m.nombre}: ${m.numero}`),
    r.titular && `A nombre de ${r.titular}`,
    r.efectivo,
  ]
    .filter(Boolean)
    .join(". ")
    .replace("!.", "!")
}
