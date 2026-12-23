"use client"

import * as React from "react"
import { Menu } from "@base-ui/react/menu"

import { cn } from "@workspace/ui/lib/utils"

const DropdownMenu = Menu.Root
const DropdownMenuTrigger = Menu.Trigger

/**
 * Menú desplegable (Base UI): sale del disparador y escala desde él. El foco,
 * las flechas, Escape y el cierre al elegir los maneja Base UI. Si no cabe, como
 * con el celular echado, se desplaza por dentro.
 */
function DropdownMenuContent({
  className,
  side = "bottom",
  align = "start",
  sideOffset = 6,
  children,
  ...props
}: Menu.Popup.Props & {
  side?: Menu.Positioner.Props["side"]
  align?: Menu.Positioner.Props["align"]
  sideOffset?: number
}) {
  return (
    <Menu.Portal>
      <Menu.Positioner
        side={side}
        align={align}
        sideOffset={sideOffset}
        className="z-[90] outline-none"
      >
        <Menu.Popup
          className={cn(
            "max-h-[var(--available-height)] min-w-48 origin-[var(--transform-origin)] overflow-y-auto overscroll-contain rounded-xl border border-transparent glass-overlay p-1.5 text-popover-foreground outline-none",
            "transition-opacity duration-150 ease-out data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:opacity-0",
            "motion-safe:transition-[opacity,scale] motion-safe:data-ending-style:scale-[0.98] motion-safe:data-starting-style:scale-[0.98]",
            className
          )}
          {...props}
        >
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  )
}

const itemBase =
  "flex h-9 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none data-disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0"

const itemVariants = {
  default:
    "data-highlighted:bg-accent data-highlighted:text-accent-foreground [&_svg]:text-muted-foreground",
  destructive:
    "text-destructive data-highlighted:bg-destructive/10 [&_svg]:text-destructive",
}

function DropdownMenuItem({
  className,
  variant = "default",
  ...props
}: Menu.Item.Props & { variant?: keyof typeof itemVariants }) {
  return (
    <Menu.Item
      className={cn(itemBase, itemVariants[variant], className)}
      {...props}
    />
  )
}

function DropdownMenuLinkItem({ className, ...props }: Menu.LinkItem.Props) {
  return (
    <Menu.LinkItem
      className={cn(itemBase, itemVariants.default, className)}
      {...props}
    />
  )
}

function DropdownMenuLabel({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("px-2.5 py-2 text-xs text-muted-foreground", className)}
      {...props}
    />
  )
}

function DropdownMenuSeparator({ className, ...props }: Menu.Separator.Props) {
  return (
    <Menu.Separator
      className={cn("mx-1 my-1.5 h-px bg-border", className)}
      {...props}
    />
  )
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
}
