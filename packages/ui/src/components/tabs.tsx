"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"

import { cn } from "@workspace/ui/lib/utils"

/**
 * Pestañas (Base UI): las flechas mueven el foco entre pestañas y Enter o
 * Espacio la abre (o el foco mismo, con `activateOnFocus` en la lista). La
 * lista es un control segmentado: en el celular ocupa todo el ancho y reparte
 * el espacio; desde sm se ajusta a su contenido.
 */
function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-5", className)}
      {...props}
    />
  )
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "flex w-full items-center gap-1 rounded-full glass-control p-1 sm:w-fit",
        className
      )}
      {...props}
    />
  )
}

function TabsTab({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-tab"
      className={cn(
        "inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-[color,background-color,box-shadow] duration-150 outline-none select-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:flex-none sm:px-3.5 data-active:bg-[var(--glass-lens)] data-active:text-foreground data-active:shadow-[inset_0_1px_0_var(--glass-highlight),0_1px_2px_oklch(0_0_0/0.08),0_3px_10px_-3px_oklch(0_0_0/0.14)]",
        className
      )}
      {...props}
    />
  )
}

function TabsPanel({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-panel"
      className={cn(
        "flex flex-col gap-4 rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTab, TabsPanel }
