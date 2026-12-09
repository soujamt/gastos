"use client"

import { usePathname } from "next/navigation"

import { isActiveHref, navGroups } from "./sidebar-nav"

/** Migas «Grupo / Módulo»: la última es la página y no lleva enlace. */
export function CurrentSection() {
  const pathname = usePathname()
  const group = navGroups.find((candidate) =>
    candidate.items.some((item) => isActiveHref(pathname, item.href))
  )
  const item = group?.items.find((candidate) =>
    isActiveHref(pathname, candidate.href)
  )

  if (!group || !item) {
    return null
  }

  return (
    <nav aria-label="Ubicación" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-[15px]">
        <li className="hidden truncate text-muted-foreground sm:block">
          {group.label}
        </li>
        <li
          aria-hidden="true"
          className="hidden text-muted-foreground/60 sm:block"
        >
          /
        </li>
        <li className="min-w-0 truncate">
          <span aria-current="page" className="font-semibold text-foreground">
            {item.label}
          </span>
        </li>
      </ol>
    </nav>
  )
}
