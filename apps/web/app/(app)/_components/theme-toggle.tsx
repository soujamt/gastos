"use client"

import { IconoLuna, IconoSol } from "@workspace/ui/components/iconos"
import { useTheme } from "next-themes"

import { Button } from "@workspace/ui/components/button"

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label="Cambiar tema"
      className="rounded-full"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <IconoSol className="hidden dark:block" />
      <IconoLuna className="block dark:hidden" />
    </Button>
  )
}
