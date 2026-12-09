"use client"

import type { ReactNode } from "react"
import { useRef } from "react"
import Link from "next/link"

import { Avatar } from "@workspace/ui/components/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  IconoApariencia,
  IconoExpandir,
  IconoSalir,
} from "@workspace/ui/components/iconos"

import { logout } from "@/app/(auth)/actions"
import { BrandLogo } from "@/components/brand-logo"

import { SidebarNav } from "./sidebar-nav"

export type Cuenta = { nombre: string; correo: string; rol: string }

/**
 * Tarjeta de la cuenta al pie de la barra: quién es y su menú (Apariencia,
 * Cerrar sesión). Cerrar sesión envía el formulario oculto de logout.
 */
function CuentaLateral({
  cuenta,
  isAdmin,
}: {
  cuenta: Cuenta
  isAdmin: boolean
}) {
  const salir = useRef<HTMLFormElement>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="group/cuenta flex w-full min-w-0 items-center gap-2.5 rounded-xl p-2 text-left ring-1 ring-white/[0.06] transition-[background-color] duration-150 ease-out outline-none ring-inset hover:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-primary/70 data-popup-open:bg-white/[0.06]">
          <Avatar
            name={cuenta.nombre}
            className="bg-neutral-800 text-neutral-100 ring-1 ring-white/15"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-neutral-100">
              {cuenta.nombre}
            </span>
            <span className="block truncate text-xs text-neutral-400">
              {cuenta.correo}
            </span>
          </span>
          <IconoExpandir className="size-4 shrink-0 text-neutral-400 transition-colors group-hover/cuenta:text-neutral-300" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          sideOffset={8}
          className="w-[var(--anchor-width)]"
        >
          <DropdownMenuLabel>{cuenta.rol}</DropdownMenuLabel>
          {isAdmin ? (
            <DropdownMenuLinkItem render={<Link href="/configuracion" />}>
              <IconoApariencia />
              Apariencia
            </DropdownMenuLinkItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => salir.current?.requestSubmit()}
          >
            <IconoSalir />
            Cerrar sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <form ref={salir} action={logout} className="hidden" />
    </>
  )
}

/**
 * Barra lateral al estilo de oti-app, en una sola columna: sobre la carcasa
 * oscura (igual en ambos temas), una superficie un escalón más clara con la
 * marca, el menú y la cuenta al pie. Va en el ámbito .dark para que los
 * colores de marca usen su versión para fondo oscuro.
 */
export function BarraLateral({
  isAdmin,
  counts,
  cuenta,
  accion,
}: {
  isAdmin: boolean
  counts?: Record<string, number>
  cuenta: Cuenta
  /** Algo junto a la marca: el botón de cerrar en el cajón del celular. */
  accion?: ReactNode
}) {
  return (
    <div className="dark flex h-full w-[16.5rem] shrink-0 p-2">
      <div className="flex h-full w-full flex-col rounded-2xl bg-white/[0.035] p-2 shadow-[inset_0_0_0_1px_oklch(1_0_0/0.05),inset_0_1px_0_oklch(1_0_0/0.04)]">
        <div className="flex h-12 shrink-0 items-center gap-2 pl-1">
          <Link
            href="/"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
          >
            <BrandLogo size={36} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] leading-5 font-semibold tracking-tight text-white">
                GastosFam
              </span>
              <span className="block truncate text-xs text-neutral-400">
                Finanzas compartidas
              </span>
            </span>
          </Link>
          {accion}
        </div>

        <div className="mt-4 flex min-h-0 flex-1 flex-col">
          <SidebarNav isAdmin={isAdmin} counts={counts} />
        </div>

        <div className="mt-2 shrink-0">
          <CuentaLateral cuenta={cuenta} isAdmin={isAdmin} />
        </div>
      </div>
    </div>
  )
}
