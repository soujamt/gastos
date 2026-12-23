"use client"

import type * as React from "react"
import type { IconComponent, IconProps } from "reicon-react/createIcon"
import { Activity } from "reicon-react/icons/Activity"
import { AlertCircle } from "reicon-react/icons/AlertCircle"
import { AlertTriangle } from "reicon-react/icons/AlertTriangle"
import { ArrowDown } from "reicon-react/icons/ArrowDown"
import { ArrowLeft } from "reicon-react/icons/ArrowLeft"
import { ArrowRight } from "reicon-react/icons/ArrowRight"
import { ArrowUp } from "reicon-react/icons/ArrowUp"
import { BillList } from "reicon-react/icons/BillList"
import { Bolt } from "reicon-react/icons/Bolt"
import { Calendar } from "reicon-react/icons/Calendar"
import { Card } from "reicon-react/icons/Card"
import { Category } from "reicon-react/icons/Category"
import { Chart2 } from "reicon-react/icons/Chart2"
import { ChatRoundMoney } from "reicon-react/icons/ChatRoundMoney"
import { Check } from "reicon-react/icons/Check"
import { CheckCircle } from "reicon-react/icons/CheckCircle"
import { ChevronDown } from "reicon-react/icons/ChevronDown"
import { ChevronExpandY } from "reicon-react/icons/ChevronExpandY"
import { ChevronRight } from "reicon-react/icons/ChevronRight"
import { ChevronUp } from "reicon-react/icons/ChevronUp"
import { Clock } from "reicon-react/icons/Clock"
import { Copy } from "reicon-react/icons/Copy"
import { Database } from "reicon-react/icons/Database"
import { DollarCircle } from "reicon-react/icons/DollarCircle"
import { Download } from "reicon-react/icons/Download"
import { Envelope } from "reicon-react/icons/Envelope"
import { Eye } from "reicon-react/icons/Eye"
import { EyeSlash } from "reicon-react/icons/EyeSlash"
import { Image as Imagen } from "reicon-react/icons/Image"
import { ImageUp } from "reicon-react/icons/ImageUp"
import { InfoCircle } from "reicon-react/icons/InfoCircle"
import { Invoice } from "reicon-react/icons/Invoice"
import { Loader } from "reicon-react/icons/Loader"
import { LockKeyhole } from "reicon-react/icons/LockKeyhole"
import { LockKeyholeOpen } from "reicon-react/icons/LockKeyholeOpen"
import { Logout2 } from "reicon-react/icons/Logout2"
import { Magnifier } from "reicon-react/icons/Magnifier"
import { Menu2 } from "reicon-react/icons/Menu2"
import { Moon } from "reicon-react/icons/Moon"
import { More } from "reicon-react/icons/More"
import { Palette } from "reicon-react/icons/Palette"
import { Pen } from "reicon-react/icons/Pen"
import { People } from "reicon-react/icons/People"
import { Pie } from "reicon-react/icons/Pie"
import { Plus } from "reicon-react/icons/Plus"
import { Printer } from "reicon-react/icons/Printer"
import { Refresh } from "reicon-react/icons/Refresh"
import { ShieldUser } from "reicon-react/icons/ShieldUser"
import { SidebarLeft } from "reicon-react/icons/SidebarLeft"
import { Speedometer } from "reicon-react/icons/Speedometer"
import { Sun } from "reicon-react/icons/Sun"
import { Trash2 } from "reicon-react/icons/Trash2"
import { Wallet2 } from "reicon-react/icons/Wallet2"
import { X } from "reicon-react/icons/X"

import { cn } from "@workspace/ui/lib/utils"

/**
 * Iconos del sistema (Reicon, peso relleno), con nombres por lo que
 * significan. Es el único lugar que conoce la librería: cambiar un icono o la
 * librería entera es tocar este archivo.
 *
 * Cada uno se importa desde su propio archivo para no cargar los 2.700 del
 * índice. Son decorativos por defecto (aria-hidden): el nombre accesible lo
 * lleva el botón o el texto de al lado. El tamaño va por clase (size-4…).
 */
export type Icono = React.ComponentType<IconProps>

function relleno(IconoBase: IconComponent, nombre: string): Icono {
  function IconoRelleno(props: IconProps) {
    return (
      <IconoBase
        weight="Filled"
        aria-hidden="true"
        focusable="false"
        {...props}
      />
    )
  }
  IconoRelleno.displayName = `Icono${nombre}`
  return IconoRelleno
}

// Módulos
export const IconoDashboard = relleno(Category, "Dashboard")
export const IconoCalendario = relleno(Calendar, "Calendario")
export const IconoFamilias = relleno(People, "Familias")
export const IconoServicios = relleno(Bolt, "Servicios")
export const IconoLecturas = relleno(Speedometer, "Lecturas")
export const IconoPagos = relleno(Wallet2, "Pagos")
export const IconoReportes = relleno(Chart2, "Reportes")
export const IconoUsuarios = relleno(ShieldUser, "Usuarios")
export const IconoApariencia = relleno(Palette, "Apariencia")
export const IconoRespaldo = relleno(Database, "Respaldo")

// Acciones
export const IconoAgregar = relleno(Plus, "Agregar")
export const IconoEditar = relleno(Pen, "Editar")
export const IconoEliminar = relleno(Trash2, "Eliminar")
export const IconoImprimir = relleno(Printer, "Imprimir")
export const IconoCerrar = relleno(X, "Cerrar")
export const IconoSalir = relleno(Logout2, "Salir")
export const IconoBuscar = relleno(Magnifier, "Buscar")
export const IconoActualizar = relleno(Refresh, "Actualizar")
export const IconoMenu = relleno(Menu2, "Menu")
export const IconoPlegarMenu = relleno(SidebarLeft, "PlegarMenu")
export const IconoExpandir = relleno(ChevronExpandY, "Expandir")
export const IconoCopiar = relleno(Copy, "Copiar")
export const IconoFoto = relleno(Imagen, "Foto")
export const IconoSubirFoto = relleno(ImageUp, "SubirFoto")
export const IconoDescargar = relleno(Download, "Descargar")
/**
 * Más opciones: tres puntos. El relleno de la librería los mete en un cuadro
 * oscuro, así que se rellenan los de línea.
 */
export function IconoOpciones({ className, ...props }: IconProps) {
  return (
    <More
      weight="Outline"
      aria-hidden="true"
      focusable="false"
      className={cn("[&_path]:fill-current [&_path]:stroke-none", className)}
      {...props}
    />
  )
}
/** Mensaje con el cobro: enviar el estado de cuenta o recordar una deuda por WhatsApp. */
export const IconoMensajeCobro = relleno(ChatRoundMoney, "MensajeCobro")

// Estados y datos
export const IconoCheck = relleno(Check, "Check")
export const IconoCheckCirculo = relleno(CheckCircle, "CheckCirculo")
export const IconoInfo = relleno(InfoCircle, "Info")
export const IconoAlerta = relleno(AlertTriangle, "Alerta")
export const IconoError = relleno(AlertCircle, "Error")
export const IconoReloj = relleno(Clock, "Reloj")
export const IconoCargando = relleno(Loader, "Cargando")
export const IconoDinero = relleno(DollarCircle, "Dinero")
export const IconoTarjeta = relleno(Card, "Tarjeta")
export const IconoTorta = relleno(Pie, "Torta")
export const IconoActividad = relleno(Activity, "Actividad")
export const IconoEstadoCuenta = relleno(Invoice, "EstadoCuenta")
export const IconoLista = relleno(BillList, "Lista")

// Cuenta y tema
export const IconoCorreo = relleno(Envelope, "Correo")
export const IconoCandado = relleno(LockKeyhole, "Candado")
export const IconoCandadoAbierto = relleno(LockKeyholeOpen, "CandadoAbierto")
export const IconoOjo = relleno(Eye, "Ojo")
export const IconoOjoTachado = relleno(EyeSlash, "OjoTachado")
export const IconoSol = relleno(Sun, "Sol")
export const IconoLuna = relleno(Moon, "Luna")

// Flechas
export const IconoFlechaDerecha = relleno(ArrowRight, "FlechaDerecha")
export const IconoFlechaIzquierda = relleno(ArrowLeft, "FlechaIzquierda")
export const IconoFlechaArriba = relleno(ArrowUp, "FlechaArriba")
export const IconoFlechaAbajo = relleno(ArrowDown, "FlechaAbajo")
export const IconoChevronAbajo = relleno(ChevronDown, "ChevronAbajo")
export const IconoChevronArriba = relleno(ChevronUp, "ChevronArriba")
export const IconoChevronDerecha = relleno(ChevronRight, "ChevronDerecha")
