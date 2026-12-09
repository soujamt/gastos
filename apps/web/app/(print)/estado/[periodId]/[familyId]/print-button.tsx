"use client"

import {
  IconoImprimir,
} from "@workspace/ui/components/iconos"

import { Button } from "@workspace/ui/components/button"

export function PrintButton() {
  return (
    <Button type="button" size="sm" onClick={() => window.print()}>
      <IconoImprimir className="size-4" />
      Imprimir o guardar PDF
    </Button>
  )
}
