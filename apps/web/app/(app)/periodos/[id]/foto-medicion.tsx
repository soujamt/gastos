"use client"

import Image from "next/image"
import { type ChangeEvent, useRef, useState, useTransition } from "react"

import { Button } from "@workspace/ui/components/button"
import {
  IconoCargando,
  IconoEliminar,
  IconoSubirFoto,
} from "@workspace/ui/components/iconos"
import { toast } from "@workspace/ui/components/sonner"
import { cn } from "@workspace/ui/lib/utils"
import { VisorFoto } from "@/components/visor-foto"
import { hoyEnLima } from "@/lib/fechas"
import { type Foto, type LugarDeFoto, medidaDe, pesoLegible } from "@/lib/fotos"
import { type FotoReducida, reducirFoto } from "@/lib/reducir-foto"

import { ConfirmDelete } from "../../_components/delete-button"
import { eliminarFoto, subirFoto } from "../fotos"

/**
 * La foto que respalda una lectura o el recibo: subirla, verla, cambiarla o
 * eliminarla. Se guarda en el momento, aparte del formulario que la rodea, y
 * no borra lo que esté escrito en él.
 */
export function FotoMedicion({
  periodId,
  serviceId,
  lugar,
  titulo,
  foto = null,
  onFecha,
  enTabla = false,
  soloVer = false,
}: {
  periodId: number
  serviceId: number
  lugar: LugarDeFoto
  /** De qué es la foto: "Medidor de Fam. X". */
  titulo: string
  foto?: Foto | null
  /** Recibe el día de la foto: el de la cámara o, si no lo trae, hoy. */
  onFecha?: (fecha: string) => void
  /** En la tabla de lecturas queda en un cuadro; en el celular, una fila. */
  enTabla?: boolean
  /** Mes cerrado: la foto se ve, pero no se sube, cambia ni elimina. */
  soloVer?: boolean
}) {
  const botonRef = useRef<HTMLButtonElement>(null)
  const archivoRef = useRef<HTMLInputElement>(null)
  const [ocupada, iniciar] = useTransition()
  const [abierta, setAbierta] = useState(false)
  const [confirmando, setConfirmando] = useState(false)

  function elegir() {
    setAbierta(false)
    archivoRef.current?.click()
  }

  function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const original = evento.target.files?.[0]
    // Vacío, se puede volver a elegir el mismo archivo si algo falla.
    evento.target.value = ""
    if (original) iniciar(() => subir(original))
  }

  async function subir(original: File) {
    let reducida: FotoReducida
    try {
      reducida = await reducirFoto(original, medidaDe(lugar))
    } catch {
      toast.error("No se pudo leer esa imagen", {
        description: "Prueba con una foto en JPG, PNG o WebP.",
      })
      return
    }

    const datos = new FormData()
    datos.set("periodId", String(periodId))
    datos.set("serviceId", String(serviceId))
    datos.set("lugar", lugar)
    datos.set("ancho", String(reducida.ancho))
    datos.set("alto", String(reducida.alto))
    datos.set("fecha", reducida.fecha ?? "")
    datos.set("foto", reducida.archivo)

    if (!(await guardar(() => subirFoto(datos), "No se pudo subir la foto"))) {
      return
    }
    onFecha?.(reducida.fecha ?? hoyEnLima())
    toast.success("Foto guardada", {
      description: `${titulo}. Pesaba ${pesoLegible(original.size)} y quedó en ${pesoLegible(reducida.archivo.size)}.`,
    })
  }

  function eliminar(id: number) {
    setAbierta(false)
    iniciar(async () => {
      if (
        await guardar(() => eliminarFoto(id), "No se pudo eliminar la foto")
      ) {
        toast.success("Foto eliminada", { description: titulo })
      }
    })
  }

  if (soloVer && !foto) return null

  const texto = ocupada ? "Guardando…" : foto ? "Ver foto" : "Subir foto"

  return (
    <>
      <button
        ref={botonRef}
        type="button"
        disabled={ocupada}
        aria-label={`${texto}: ${titulo}`}
        title={enTabla ? texto : undefined}
        onClick={() => (foto ? setAbierta(true) : elegir())}
        className={cn(
          "inline-flex shrink-0 items-center gap-2 rounded-lg border text-xs font-semibold text-muted-foreground transition-[background-color,border-color,color] duration-150 ease-out outline-none hover:bg-muted/60 hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:pointer-events-none",
          foto && !ocupada
            ? "border-transparent"
            : "border-dashed border-input hover:border-ring/50",
          enTabla
            ? "h-11 w-full px-2 @2xl:size-9 @2xl:justify-center @2xl:p-0"
            : "h-9 px-2.5",
          foto && (enTabla ? "@max-2xl:border-border @max-2xl:pl-1" : "pl-0.5")
        )}
      >
        {ocupada ? (
          <IconoCargando className="size-4 motion-safe:animate-spin" />
        ) : foto ? (
          <Image
            key={foto.id}
            src={foto.src}
            alt=""
            width={36}
            height={36}
            unoptimized
            className="size-8 rounded-md object-cover ring-1 ring-foreground/10"
          />
        ) : (
          <IconoSubirFoto className="size-4" />
        )}
        <span className={cn(enTabla && "@2xl:hidden")}>{texto}</span>
      </button>

      <input
        ref={archivoRef}
        type="file"
        accept="image/*"
        onChange={alElegir}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />

      {foto ? (
        <>
          <VisorFoto
            titulo={titulo}
            foto={foto}
            open={abierta}
            onOpenChange={setAbierta}
            finalFocus={botonRef}
          >
            {soloVer ? null : (
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setConfirmando(true)}
                  className="mr-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <IconoEliminar />
                  Eliminar
                </Button>
                <Button type="button" variant="outline" onClick={elegir}>
                  <IconoSubirFoto />
                  Cambiar foto
                </Button>
              </div>
            )}
          </VisorFoto>
          <ConfirmDelete
            title="¿Eliminar la foto?"
            confirmText={
              lugar === "recibo"
                ? "Se quitará de este mes. Los datos del recibo no cambian."
                : "Se quitará de este mes y del estado de cuenta que ve la familia. La lectura no cambia."
            }
            open={confirmando}
            onOpenChange={setConfirmando}
            onConfirm={() => eliminar(foto.id)}
            finalFocus={botonRef}
          />
        </>
      ) : null}
    </>
  )
}

/** Ejecuta la acción y avisa si no se pudo. Devuelve si salió bien. */
async function guardar(
  accion: () => ReturnType<typeof subirFoto>,
  fallo: string
) {
  try {
    const resultado = await accion()
    if ("ok" in resultado) return true
    toast.error(fallo, { description: resultado.error })
  } catch {
    toast.error(fallo, {
      description: "Revisa tu conexión e inténtalo otra vez.",
    })
  }
  return false
}
