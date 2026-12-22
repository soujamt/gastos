"use client"

import * as React from "react"

import type { Icono } from "@workspace/ui/components/iconos"
import { IconoOjo, IconoOjoTachado } from "@workspace/ui/components/iconos"
import { Select, type SelectProps } from "@workspace/ui/components/select"
import { cn } from "@workspace/ui/lib/utils"

/**
 * Campos con etiqueta flotante (el patrón de oti-app): la etiqueta ocupa el
 * lugar del texto mientras el campo está vacío y sube, más pequeña, al
 * enfocarlo o escribir. Es CSS (peer + :placeholder-shown), sin estado: se ve
 * igual antes de hidratar. La caja mide 56px y el texto va a 16px en el
 * celular, para que Safari de iOS no amplíe la página al enfocar.
 */

const caja =
  "relative w-full rounded-lg border border-input bg-field shadow-xs transition-[border-color,box-shadow] duration-150 ease-out focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25 has-[:disabled]:opacity-50 has-[input:read-only]:border-dashed has-[input:read-only]:bg-transparent has-[input:read-only]:shadow-none dark:bg-input/30 dark:has-[input:read-only]:bg-transparent"

const cajaConError =
  "border-destructive/70 focus-within:border-destructive focus-within:ring-destructive/20"

/** Etiqueta arriba: enfocado, con valor o fija. */
const etiquetaArriba = "top-4 text-xs font-medium"

/** Error bajo el campo; su id lo une al campo con aria-describedby. */
function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null
  return (
    <p
      id={`${id}-error`}
      className="mt-1.5 px-1 text-xs leading-5 text-destructive"
    >
      {error}
    </p>
  )
}

type FloatingInputProps = Omit<React.ComponentProps<"input">, "placeholder"> & {
  id: string
  label: string
  /** Icono a la izquierda del texto. */
  icon?: Icono
  /** Ayuda dentro del campo: solo aparece con el campo enfocado y vacío. */
  hint?: string
  /** Algo a la derecha, por ejemplo un botón. */
  end?: React.ReactNode
  /** Etiqueta siempre arriba: para campos que nunca se ven vacíos (fecha). */
  fixedLabel?: boolean
  error?: string
  boxClassName?: string
}

function FloatingInput({
  id,
  label,
  icon: Icon,
  hint,
  end,
  fixedLabel = false,
  error,
  boxClassName,
  className,
  ...props
}: FloatingInputProps) {
  return (
    <div className={boxClassName}>
      <div className={cn(caja, "h-14", error && cajaConError)}>
        {Icon ? (
          <Icon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
        ) : null}

        <input
          id={id}
          placeholder={hint ?? " "}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "peer size-full rounded-lg bg-transparent pt-5 pb-1.5 text-base text-foreground outline-none sm:text-sm",
            "placeholder:text-transparent focus:placeholder:text-muted-foreground",
            "[&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-60",
            Icon ? "pl-11" : "pl-3.5",
            end ? "pr-12" : "pr-3.5",
            className
          )}
          {...props}
        />

        <label
          htmlFor={id}
          className={cn(
            "pointer-events-none absolute -translate-y-1/2 truncate transition-[top,font-size,color] duration-150 ease-out motion-reduce:transition-colors",
            error
              ? "text-destructive"
              : "text-muted-foreground peer-focus:text-foreground",
            Icon ? "left-11" : "left-3.5",
            end ? "right-12" : "right-3.5",
            fixedLabel
              ? etiquetaArriba
              : cn(
                  "top-1/2 text-sm",
                  "peer-focus:top-4 peer-focus:text-xs peer-focus:font-medium",
                  "peer-[:not(:placeholder-shown)]:top-4 peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:font-medium"
                )
          )}
        >
          {label}
        </label>

        {end ? (
          <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center">
            {end}
          </div>
        ) : null}
      </div>
      <FieldError id={id} error={error} />
    </div>
  )
}

/**
 * Contraseña con el ojo para verla y el aviso de Bloq Mayús. El botón es un
 * interruptor (aria-pressed) con un nombre fijo; el aviso vive en una región
 * polite que existe desde el inicio, para que el lector lo anuncie al cambiar.
 */
function FloatingPasswordInput({
  boxClassName,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: Omit<FloatingInputProps, "type" | "end">) {
  const [visible, setVisible] = React.useState(false)
  const [capsLock, setCapsLock] = React.useState(false)

  function readCapsLock(event: React.KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState("CapsLock"))
  }

  return (
    <div className={boxClassName}>
      <FloatingInput
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onKeyDown={(event) => {
          readCapsLock(event)
          onKeyDown?.(event)
        }}
        onKeyUp={(event) => {
          readCapsLock(event)
          onKeyUp?.(event)
        }}
        onBlur={(event) => {
          setCapsLock(false)
          onBlur?.(event)
        }}
        end={
          <button
            type="button"
            aria-label="Mostrar contraseña"
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
            className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {visible ? (
              <IconoOjoTachado className="size-5" />
            ) : (
              <IconoOjo className="size-5" />
            )}
          </button>
        }
        {...props}
      />
      <p
        role="status"
        className={cn(
          "px-1 text-xs leading-5 text-amber-700 dark:text-amber-400",
          capsLock ? "mt-1.5" : "sr-only"
        )}
      >
        {capsLock ? "Bloq Mayús está activado." : ""}
      </p>
    </div>
  )
}

type FloatingSelectProps = SelectProps & {
  id: string
  label: string
  icon?: Icono
  error?: string
  boxClassName?: string
}

/**
 * Select con etiqueta flotante. Un select siempre muestra una opción, así que
 * su etiqueta va siempre arriba y el valor baja a su lugar.
 */
function FloatingSelect({
  id,
  label,
  icon: Icon,
  error,
  boxClassName,
  className,
  ...props
}: FloatingSelectProps) {
  return (
    <div className={boxClassName}>
      <div className="group/select relative">
        {Icon ? (
          <Icon className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-5 -translate-y-1/2 text-muted-foreground" />
        ) : null}
        <Select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "h-14 text-base sm:text-sm",
            Icon ? "pl-11" : "pl-3.5",
            error && "border-destructive/70",
            className
          )}
          valueClassName="mt-4"
          {...props}
        />
        <label
          htmlFor={id}
          className={cn(
            "pointer-events-none absolute right-10 -translate-y-1/2 truncate",
            error
              ? "text-destructive"
              : "text-muted-foreground group-focus-within/select:text-foreground",
            etiquetaArriba,
            Icon ? "left-11" : "left-3.5"
          )}
        >
          {label}
        </label>
      </div>
      <FieldError id={id} error={error} />
    </div>
  )
}

export { FieldError, FloatingInput, FloatingPasswordInput, FloatingSelect }
