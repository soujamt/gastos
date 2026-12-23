"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import type { Icono } from "@workspace/ui/components/iconos"
import {
  IconoApariencia,
  IconoCalendario,
  IconoDashboard,
  IconoFamilias,
  IconoLecturas,
  IconoPagos,
  IconoReportes,
  IconoRespaldo,
  IconoServicios,
  IconoUsuarios,
} from "@workspace/ui/components/iconos"
import { cn } from "@workspace/ui/lib/utils"

type NavItem = {
  href: string
  label: string
  icon: Icono
  adminOnly?: boolean
}

export const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: "Control",
    items: [
      { href: "/", label: "Dashboard", icon: IconoDashboard },
      {
        href: "/periodos",
        label: "Períodos",
        icon: IconoCalendario,
        adminOnly: true,
      },
      {
        href: "/familias",
        label: "Familias",
        icon: IconoFamilias,
        adminOnly: true,
      },
      {
        href: "/servicios",
        label: "Servicios",
        icon: IconoServicios,
        adminOnly: true,
      },
      {
        href: "/lecturas",
        label: "Lecturas",
        icon: IconoLecturas,
        adminOnly: true,
      },
      { href: "/pagos", label: "Pagos", icon: IconoPagos },
      { href: "/reportes", label: "Reportes", icon: IconoReportes },
    ],
  },
  {
    label: "Sistema",
    items: [
      {
        href: "/usuarios",
        label: "Usuarios",
        icon: IconoUsuarios,
        adminOnly: true,
      },
      {
        href: "/respaldo",
        label: "Respaldo",
        icon: IconoRespaldo,
        adminOnly: true,
      },
      // De todos: el modo de color es de cada persona; el color del
      // sistema, dentro de la página, solo lo cambia un administrador.
      { href: "/apariencia", label: "Apariencia", icon: IconoApariencia },
    ],
  },
]

/** Nav visible según el rol: sin admin, los módulos de gestión desaparecen. */
export function visibleNavGroups(isAdmin: boolean) {
  if (isAdmin) return navGroups
  return navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.adminOnly),
    }))
    .filter((group) => group.items.length > 0)
}

export function isActiveHref(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href)
}

const claseItem =
  "group/item flex h-9 w-full min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none transition-[background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-sidebar-ring/70"

function claseEstado(activo: boolean) {
  return activo
    ? "bg-white/[0.08] font-medium text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.05),0_1px_2px_oklch(0_0_0/0.3)]"
    : "text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-100"
}

/**
 * Menú de la barra lateral: grupos con su rótulo y, por módulo, icono y
 * nombre. El actual va en una pastilla clara con su icono en el color
 * principal. Sin animación al cambiar: se usa decenas de veces al día.
 */
export function SidebarNav({
  isAdmin = true,
  counts = {},
}: {
  isAdmin?: boolean
  /** Cifras junto a un módulo, por ruta (p. ej. períodos abiertos). */
  counts?: Record<string, number>
}) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Principal"
      className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain"
    >
      {visibleNavGroups(isAdmin).map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-2.5 text-[11px] font-medium tracking-[0.08em] text-neutral-400 uppercase">
            {group.label}
          </p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = isActiveHref(pathname, item.href)
              const Icon = item.icon
              const count = counts[item.href]
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(claseItem, claseEstado(active))}
                  >
                    <Icon
                      className={cn(
                        "size-[18px] shrink-0 transition-colors duration-150",
                        active
                          ? "text-primary-text"
                          : "text-neutral-400 group-hover/item:text-neutral-300"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                    {count ? (
                      <span
                        className={cn(
                          "ml-auto text-[11px] tabular-nums",
                          active ? "text-neutral-300" : "text-neutral-400"
                        )}
                      >
                        {count}
                      </span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
