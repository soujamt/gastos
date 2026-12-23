"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { useTheme } from "next-themes"

import {
  IconoApariencia,
  IconoCheck,
  IconoLuna,
  IconoSol,
} from "@workspace/ui/components/iconos"
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"

import { useFormulario } from "@/hooks/use-formulario"
import {
  COLORES,
  PATRON_HEX,
  coloresDeMiniatura,
  esColorLibre,
  estilosDe,
  paletaDe,
  type Paleta,
} from "@/lib/paletas"
import { TEMAS } from "@/lib/temas"

import { BarraGuardado } from "../_components/barra-guardado"
import { SeccionAjustes } from "../_components/seccion-ajustes"
import { guardarColorSistema } from "./actions"

/** El <style> del layout raíz: aquí se reescribe para previsualizar. */
const ID_ESTILOS = "estilos-apariencia"
/** El color con que arranca «Otro color» si no había uno. */
const COLOR_LIBRE_INICIAL = "#1d4ed8"
const ARCOIRIS =
  "conic-gradient(from 0deg, #ef4444, #f59e0b, #84cc16, #10b981, #0ea5e9, #6366f1, #d946ef, #ef4444)"

const borde =
  "border-[color-mix(in_oklab,var(--primary-text)_55%,var(--border))]"

// El tema solo se conoce en el cliente: hasta montar, nada aparece elegido.
const noopSubscribe = () => () => {}
function useMounted() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )
}

const MODOS = [
  {
    valor: "light",
    nombre: "Claro",
    descripcion: "Para el día",
    icono: IconoSol,
  },
  {
    valor: "dark",
    nombre: "Oscuro",
    descripcion: "Para la noche",
    icono: IconoLuna,
  },
] as const

/**
 * La app en miniatura, pintada con una paleta sin aplicarla: el fondo con sus
 * luces, la barra lateral de vidrio ahumado, la tarjeta principal y, abajo,
 * una de vidrio con su botón.
 */
function Miniatura({
  paleta,
  oscuro,
  className,
}: {
  paleta: Paleta
  oscuro: boolean
  className?: string
}) {
  const { primario, fondo, luces, tarjeta, barra, marca } = coloresDeMiniatura(
    paleta,
    oscuro ? "oscuro" : "claro"
  )

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-20 gap-1.5 overflow-hidden rounded-lg border p-1.5",
        className
      )}
      style={{
        backgroundColor: fondo,
        backgroundImage: `radial-gradient(90% 110% at 100% 0%, ${luces[0]}, transparent), radial-gradient(90% 90% at 40% 110%, ${luces[1]}, transparent)`,
      }}
    >
      <span
        className="flex w-1/4 flex-col gap-1 rounded-md p-1 ring-1 ring-white/10 ring-inset"
        style={{ backgroundColor: barra }}
      >
        <span className="h-1.5 w-3/4 rounded-full bg-white/20" />
        <span
          className="h-1.5 w-full rounded-full"
          style={{ backgroundColor: marca }}
        />
        <span className="h-1.5 w-2/3 rounded-full bg-white/20" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span
          className="flex flex-1 flex-col justify-center gap-1 rounded-md px-1.5"
          style={{ backgroundColor: tarjeta }}
        >
          <span className="h-1 w-1/4 rounded-full bg-white/40" />
          <span className="h-1.5 w-1/2 rounded-full bg-white/85" />
        </span>
        <span
          className={cn(
            "flex items-center justify-between rounded-md p-1.5 ring-1 ring-inset",
            oscuro
              ? "bg-white/[0.06] ring-white/10"
              : "bg-white/75 shadow-xs ring-white"
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1/3 rounded-full",
              oscuro ? "bg-white/20" : "bg-neutral-300"
            )}
          />
          <span
            className="h-3 w-1/3 rounded-sm"
            style={{ backgroundColor: primario }}
          />
        </span>
      </span>
    </span>
  )
}

/**
 * Una opción de un grupo de elección única: un radio nativo, oculto, y la
 * tarjeta como su etiqueta. Las flechas del teclado cambian de opción y el
 * lector de pantalla anuncia cuál está marcada.
 */
function Opcion({
  name,
  value,
  checked,
  disabled,
  onSelect,
  className,
  children,
}: {
  name: string
  value: string
  checked: boolean
  disabled?: boolean
  onSelect: () => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <label
      className={cn(
        "cursor-pointer rounded-xl border has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-not-allowed",
        className
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="sr-only"
      />
      {children}
    </label>
  )
}

/** Claro u oscuro: de cada persona y se aplica al momento. */
function ModoDeColor({ paleta }: { paleta: Paleta }) {
  const { resolvedTheme, setTheme } = useTheme()
  const actual = useMounted() ? resolvedTheme : undefined

  return (
    <SeccionAjustes
      id="apariencia-modo"
      icono={IconoSol}
      titulo="Modo de color"
      descripcion="Solo para ti y en este navegador. Se aplica al momento."
    >
      <div
        role="radiogroup"
        aria-labelledby="apariencia-modo-titulo"
        className="grid gap-3 sm:grid-cols-2"
      >
        {MODOS.map(({ valor, nombre, descripcion, icono: IconoModo }) => {
          const elegido = actual === valor
          return (
            <Opcion
              key={valor}
              name="modo-de-color"
              value={valor}
              checked={elegido}
              onSelect={() => setTheme(valor)}
              className={cn(
                "flex flex-col gap-3 p-2.5 transition-[border-color,box-shadow] duration-150",
                elegido
                  ? cn(borde, "shadow-[0_0_0_1px_var(--primary-text)]")
                  : "hover:border-foreground/20"
              )}
            >
              <Miniatura paleta={paleta} oscuro={valor === "dark"} />
              <span className="flex items-center gap-2 px-0.5">
                <IconoModo className="size-4 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{nombre}</span>
                  <span className="block text-xs text-muted-foreground">
                    {descripcion}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-5 items-center justify-center rounded-full border transition-colors",
                    elegido
                      ? "border-transparent bg-primary text-primary-foreground"
                      : "bg-field"
                  )}
                >
                  {elegido ? <IconoCheck className="size-3.5" /> : null}
                </span>
              </span>
            </Opcion>
          )
        })}
      </div>
    </SeccionAjustes>
  )
}

/**
 * El círculo de una paleta. La elegida lleva la palomita adentro, en el color
 * del texto de su botón: así se lee sobre cualquier color y no le quita ancho
 * al nombre ni a su nota.
 */
function Muestra({
  paleta,
  elegido,
  className,
}: {
  paleta: Paleta
  elegido?: boolean
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full ring-1 ring-black/10 ring-inset dark:ring-white/15",
        className
      )}
      style={{
        background: paleta.claro.primario,
        color: paleta.claro.texto,
      }}
    >
      {elegido ? <IconoCheck className="size-3.5" /> : null}
    </span>
  )
}

/**
 * Un tema combinado: la app en miniatura, en el modo de la página, y su
 * nombre. Van las dos miniaturas y el CSS elige: el modo solo se conoce en el
 * cliente y así no cambia de golpe al cargar.
 */
function OpcionTema({
  paleta,
  elegido,
  disabled,
  onSelect,
}: {
  paleta: Paleta
  elegido: boolean
  disabled: boolean
  onSelect: () => void
}) {
  return (
    <Opcion
      name="color"
      value={paleta.valor}
      checked={elegido}
      disabled={disabled}
      onSelect={onSelect}
      className={cn(
        "relative flex flex-col gap-2 p-2 transition-[border-color,box-shadow] duration-150",
        elegido
          ? cn(borde, "shadow-[0_0_0_1px_var(--primary-text)]")
          : disabled
            ? "opacity-60"
            : "hover:border-foreground/20"
      )}
    >
      <Miniatura paleta={paleta} oscuro={false} className="dark:hidden" />
      <Miniatura paleta={paleta} oscuro className="hidden dark:flex" />
      {elegido ? (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-background"
        >
          <IconoCheck className="size-3.5" />
        </span>
      ) : null}
      <span className="min-w-0 px-0.5 pb-0.5">
        <span className="block truncate text-sm font-medium">
          {paleta.nombre}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {paleta.nota}
        </span>
      </span>
    </Opcion>
  )
}

/** Un grupo de opciones con su título, dentro de la misma elección. */
function GrupoOpciones({
  titulo,
  ayuda,
  children,
}: {
  titulo: string
  ayuda: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-medium">{titulo}</h3>
        <p className="mt-0.5 text-xs text-pretty text-muted-foreground">
          {ayuda}
        </p>
      </div>
      {children}
    </div>
  )
}

/** Un botón y una etiqueta pintados con la paleta: así se verá. */
function Previsualizacion({ paleta }: { paleta: Paleta }) {
  const { resolvedTheme } = useTheme()
  const colores = resolvedTheme === "dark" ? paleta.oscuro : paleta.claro

  return (
    <span aria-hidden="true" className="flex items-center gap-2">
      <span
        className="rounded-md px-2.5 py-1 text-xs font-medium shadow-xs"
        style={{ background: colores.primario, color: colores.texto }}
      >
        Botón
      </span>
      <span
        className="rounded-md px-2 py-1 text-xs font-medium"
        style={{
          background: `color-mix(in oklab, ${colores.acento} 14%, transparent)`,
          color: colores.acento,
        }}
      >
        Etiqueta
      </span>
    </span>
  )
}

/**
 * Color libre: la muestra abre el selector del sistema y el campo acepta el
 * código #RRGGBB. Cambia en vivo mientras se elige.
 */
function SelectorColorLibre({
  valor,
  disabled,
  onCambiar,
}: {
  valor: string
  disabled: boolean
  onCambiar: (valor: string) => void
}) {
  const [texto, setTexto] = useState(valor.toUpperCase())
  // Si el color cambia desde fuera (Descartar, el selector), el campo lo sigue.
  const [valorPrevio, setValorPrevio] = useState(valor)
  if (valor !== valorPrevio) {
    setValorPrevio(valor)
    setTexto(valor.toUpperCase())
  }

  return (
    <div className="flex items-center gap-2">
      <label
        className={cn(
          "relative block size-9 shrink-0 cursor-pointer overflow-hidden rounded-lg ring-1 ring-black/10 ring-inset focus-within:ring-2 focus-within:ring-ring dark:ring-white/15",
          disabled && "cursor-not-allowed opacity-60"
        )}
        style={{ background: valor }}
      >
        <input
          type="color"
          value={valor}
          disabled={disabled}
          aria-label="Color personalizado del sistema"
          onChange={(evento) => {
            const elegido = evento.target.value.toLowerCase()
            setTexto(elegido.toUpperCase())
            onCambiar(elegido)
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
      </label>
      <Input
        value={texto}
        disabled={disabled}
        maxLength={7}
        spellCheck={false}
        autoComplete="off"
        aria-label="Código hexadecimal del color"
        onChange={(evento) => {
          const escrito = evento.target.value.trim()
          const conAlmohadilla = escrito.startsWith("#")
            ? escrito
            : `#${escrito}`
          setTexto(conAlmohadilla.toUpperCase())
          if (PATRON_HEX.test(conAlmohadilla.toLowerCase())) {
            onCambiar(conAlmohadilla.toLowerCase())
          }
        }}
        onBlur={() => setTexto(valor.toUpperCase())}
        className="h-9 w-28 font-mono uppercase"
      />
    </div>
  )
}

/**
 * Apariencia: el modo de color de cada persona y, para un administrador, el
 * tema o el color del sistema (para todos). Lo elegido se ve aplicado en la
 * página antes de guardar; si se sale sin guardar, vuelve lo guardado.
 */
export function AparienciaForm({
  colorGuardado,
  puedeEditar,
}: {
  colorGuardado: string
  puedeEditar: boolean
}) {
  const [borrador, setBorrador] = useState(colorGuardado)
  // El último color libre, para volver a él al elegir otra vez «Otro color».
  const [ultimoLibre, setUltimoLibre] = useState(
    esColorLibre(colorGuardado) ? colorGuardado : COLOR_LIBRE_INICIAL
  )
  const [state, formulario, enviando] = useFormulario(
    guardarColorSistema,
    undefined
  )

  // Previsualización en vivo; al salir de la página, vuelve lo guardado.
  useEffect(() => {
    const estilos = document.getElementById(ID_ESTILOS)
    if (estilos) estilos.textContent = estilosDe(borrador)
  }, [borrador])

  useEffect(
    () => () => {
      const estilos = document.getElementById(ID_ESTILOS)
      if (estilos) estilos.textContent = estilosDe(colorGuardado)
    },
    [colorGuardado]
  )

  const hayCambios = borrador !== colorGuardado
  const libre = esColorLibre(borrador)
  const paleta = paletaDe(borrador)
  const queEs = paleta.tema ? "tema" : "color"

  return (
    <form {...formulario} className="flex flex-col">
      <div className="flex flex-col divide-y [&>*]:py-8 [&>*:first-child]:pt-0">
        <ModoDeColor paleta={paleta} />

        {puedeEditar ? (
          <SeccionAjustes
            id="apariencia-color"
            icono={IconoApariencia}
            titulo="Tema y color"
            descripcion="Para todos: el fondo, los botones, los avisos y el ingreso. Al elegir uno lo ves aplicado aquí antes de guardar."
          >
            {/* Las columnas siguen al ancho del panel, no al de la pantalla:
                junto al título, en una laptop, el panel es angosto. */}
            <div
              role="radiogroup"
              aria-labelledby="apariencia-color-titulo"
              className="@container flex flex-col gap-7"
            >
              <GrupoOpciones
                titulo="Temas combinados"
                ayuda="Cambian también el fondo, las luces y la tarjeta principal."
              >
                <div className="grid grid-cols-1 gap-2.5 @3xs:grid-cols-2 @md:grid-cols-3">
                  {TEMAS.map((tema) => (
                    <OpcionTema
                      key={tema.valor}
                      paleta={tema}
                      elegido={borrador === tema.valor}
                      disabled={enviando}
                      onSelect={() => setBorrador(tema.valor)}
                    />
                  ))}
                </div>
              </GrupoOpciones>

              <GrupoOpciones
                titulo="Solo el color"
                ayuda="Con el fondo y las luces de siempre."
              >
                <div className="grid grid-cols-1 gap-2 @3xs:grid-cols-2 @lg:grid-cols-3 @2xl:grid-cols-4">
                  {COLORES.map((color) => {
                    const elegido = borrador === color.valor
                    return (
                      <Opcion
                        key={color.valor}
                        name="color"
                        value={color.valor}
                        checked={elegido}
                        disabled={enviando}
                        onSelect={() => setBorrador(color.valor)}
                        className={cn(
                          "flex items-center gap-2 px-3 py-2.5 transition-[border-color,background-color] duration-150",
                          elegido
                            ? cn(borde, "bg-primary/10")
                            : enviando
                              ? "opacity-60"
                              : "hover:bg-muted/60"
                        )}
                      >
                        <Muestra
                          paleta={color}
                          elegido={elegido}
                          className="size-6"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {color.nombre}
                          </span>
                          {color.nota ? (
                            <span className="block truncate text-xs text-muted-foreground">
                              {color.nota}
                            </span>
                          ) : null}
                        </span>
                      </Opcion>
                    )
                  })}
                  <Opcion
                    name="color"
                    value={libre ? borrador : ultimoLibre}
                    checked={libre}
                    disabled={enviando}
                    onSelect={() => setBorrador(ultimoLibre)}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2.5 transition-[border-color,background-color] duration-150",
                      libre
                        ? cn(borde, "bg-primary/10")
                        : cn(
                            "border-dashed",
                            enviando ? "opacity-60" : "hover:bg-muted/60"
                          )
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-6 shrink-0 items-center justify-center rounded-full ring-1 ring-black/10 ring-inset dark:ring-white/15"
                      style={{
                        background: libre ? borrador : ARCOIRIS,
                        color: libre ? paleta.claro.texto : undefined,
                      }}
                    >
                      {libre ? <IconoCheck className="size-3.5" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        Otro color
                      </span>
                      <span
                        className={cn(
                          "block truncate text-xs text-muted-foreground",
                          libre && "font-mono"
                        )}
                      >
                        {libre ? borrador.toUpperCase() : "A tu gusto"}
                      </span>
                    </span>
                  </Opcion>
                </div>
              </GrupoOpciones>
            </div>

            {libre ? (
              <div className="mt-4 flex flex-col gap-3 rounded-xl border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium">Color personalizado</p>
                  <p className="text-xs text-pretty text-muted-foreground">
                    El foco, los textos de acento y el modo oscuro se calculan a
                    partir de él.
                  </p>
                  {paleta.ajustado ? (
                    <p className="mt-1 text-xs text-pretty text-muted-foreground">
                      Se ajustó su luminosidad para que el texto del botón se
                      lea bien (contraste AA).
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <Previsualizacion paleta={paleta} />
                  <SelectorColorLibre
                    valor={borrador}
                    disabled={enviando}
                    onCambiar={(valor) => {
                      setUltimoLibre(valor)
                      setBorrador(valor)
                    }}
                  />
                </div>
              </div>
            ) : null}
          </SeccionAjustes>
        ) : null}
      </div>

      {state?.error ? (
        <p
          role="alert"
          className="mb-3 rounded-xl bg-destructive/8 px-3.5 py-3 text-sm text-destructive"
        >
          {state.error}
        </p>
      ) : null}

      {puedeEditar ? (
        <BarraGuardado
          hayCambios={hayCambios}
          enviando={enviando}
          onDescartar={() => setBorrador(colorGuardado)}
          pendiente={`Hay un ${queEs} sin guardar: se ve solo en esta página`}
          etiqueta={`Guardar ${queEs}`}
        />
      ) : null}
    </form>
  )
}
