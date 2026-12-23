import { TEMAS } from "./temas"

/**
 * Color del sistema: las paletas elegibles en Apariencia y el color libre.
 * Es un módulo puro (sin servidor): lo usan el layout raíz, que pinta el color
 * guardado, y la página de Apariencia, que lo previsualiza antes de guardar.
 *
 * Cada paleta da cuatro colores por modo, los que usan los componentes:
 * --primary (relleno de botones), --primary-foreground (su texto),
 * --ring (anillo de foco) y --primary-text (el color como texto o icono).
 * Las cerradas vienen de oti-app con el contraste resuelto (texto del botón
 * 4.5:1, anillo 3:1); Lima es el #89F051 de GastosFam.
 *
 * Un tema combinado (lib/temas.ts) cambia además el fondo, sus luces, la
 * tarjeta principal y el rojo de alerta. Con los colores solos, eso es lo de
 * globals.css.
 */

export type ColoresPaleta = {
  primario: string
  texto: string
  anillo: string
  acento: string
}

/** Lo que un tema combinado cambia además del color, en un modo. */
export type Ambiente = {
  /** --background, en hex: también pinta la barra del navegador. */
  fondo: string
  /**
   * --ambient-1 a 3: las luces quietas detrás del vidrio, arriba a la
   * izquierda, arriba a la derecha y abajo.
   */
  luces: [string, string, string]
  /** --orb-1 a 3: los orbes del ingreso. */
  orbes: [string, string, string]
  /** --destructive: deudas y errores, lejos del color si se le parece. */
  alerta: string
}

export type Tema = {
  claro: Ambiente
  oscuro: Ambiente
  /** --hero: la tarjeta principal del dashboard. Si falta, sale del color. */
  tarjeta?: string
  /** --glass-tint: croma y tono de los vidrios oscuros. Si falta, el de siempre. */
  vidrio?: string
}

export type Paleta = {
  /** La clave de la paleta, o el color #rrggbb si es libre. */
  valor: string
  nombre: string
  claro: ColoresPaleta
  oscuro: ColoresPaleta
  /** Color libre al que se le movió la luminosidad para que su texto se lea. */
  ajustado?: boolean
  /** Solo un tema combinado. */
  tema?: Tema
  /** Una línea bajo el nombre en Apariencia. */
  nota?: string
}

export const COLOR_PREDETERMINADO = "lima"
export const PATRON_HEX = /^#[0-9a-f]{6}$/

const blanco = "oklch(1 0 0)"
const tinta = "oklch(0.145 0 0)"

/**
 * Paleta de un tono medio: blanco encima, acento más claro en oscuro. La
 * luminosidad del botón y del acento es la que pide el contraste ya pintado
 * (ver PEDIDO, más abajo).
 */
function media(
  primario: string,
  acentoClaro: string,
  anilloOscuro: string,
  acentoOscuro: string
): Pick<Paleta, "claro" | "oscuro"> {
  return {
    claro: { primario, texto: blanco, anillo: primario, acento: acentoClaro },
    oscuro: {
      primario,
      texto: blanco,
      anillo: anilloOscuro,
      acento: acentoOscuro,
    },
  }
}

/** Solo el color; el primero es el predeterminado. */
export const COLORES: Paleta[] = [
  {
    valor: COLOR_PREDETERMINADO,
    nombre: "Lima",
    nota: "Original",
    claro: {
      primario: "oklch(0.861 0.216 136.5)",
      texto: "oklch(0.2 0.03 140)",
      anillo: "oklch(0.58 0.16 140)",
      acento: "oklch(0.485 0.15 140)",
    },
    oscuro: {
      primario: "oklch(0.861 0.216 136.5)",
      texto: "oklch(0.2 0.03 140)",
      anillo: "oklch(0.861 0.216 136.5)",
      acento: "oklch(0.861 0.216 136.5)",
    },
  },
  {
    valor: "verde",
    nombre: "Verde",
    ...media(
      "oklch(48.5% 0.135 148)",
      "oklch(44.5% 0.129 148)",
      "oklch(80% 0.149 148)",
      "oklch(88.5% 0.122 148)"
    ),
  },
  {
    valor: "esmeralda",
    nombre: "Esmeralda",
    ...media(
      "oklch(48.7% 0.11 160)",
      "oklch(44.5% 0.101 160)",
      "oklch(80% 0.14 163)",
      "oklch(88.5% 0.115 163)"
    ),
  },
  {
    valor: "turquesa",
    nombre: "Turquesa",
    ...media(
      "oklch(49% 0.088 181)",
      "oklch(44.5% 0.08 181)",
      "oklch(80% 0.132 184)",
      "oklch(88.5% 0.108 184)"
    ),
  },
  {
    valor: "celeste",
    nombre: "Celeste",
    ...media(
      "oklch(50% 0.111 238)",
      "oklch(45.5% 0.101 238)",
      "oklch(80% 0.14 232)",
      "oklch(88.5% 0.115 232)"
    ),
  },
  {
    valor: "azul",
    nombre: "Azul",
    ...media(
      "oklch(51% 0.175 258)",
      "oklch(46% 0.15 258)",
      "oklch(80% 0.165 258)",
      "oklch(88.5% 0.135 258)"
    ),
  },
  {
    valor: "indigo",
    nombre: "Índigo",
    ...media(
      "oklch(51% 0.175 272)",
      "oklch(46.5% 0.15 272)",
      "oklch(80% 0.165 272)",
      "oklch(88.5% 0.135 272)"
    ),
  },
  {
    valor: "violeta",
    nombre: "Violeta",
    ...media(
      "oklch(51.5% 0.184 290)",
      "oklch(47% 0.158 290)",
      "oklch(80% 0.173 290)",
      "oklch(88.5% 0.142 290)"
    ),
  },
  {
    valor: "fucsia",
    nombre: "Fucsia",
    ...media(
      "oklch(53% 0.184 325)",
      "oklch(47.5% 0.158 325)",
      "oklch(80% 0.173 325)",
      "oklch(88.5% 0.142 325)"
    ),
  },
  {
    valor: "rojo",
    nombre: "Rojo",
    ...media(
      "oklch(53.5% 0.184 25)",
      "oklch(47% 0.158 25)",
      "oklch(80% 0.173 25)",
      "oklch(88.5% 0.142 25)"
    ),
  },
  {
    valor: "naranja",
    nombre: "Naranja",
    ...media(
      "oklch(51.6% 0.14 48.5)",
      "oklch(46.5% 0.126 48.5)",
      "oklch(82% 0.165 55)",
      "oklch(88.5% 0.135 55)"
    ),
  },
  {
    valor: "amarillo",
    nombre: "Amarillo",
    claro: {
      primario: "oklch(90% 0.157 95)",
      texto: tinta,
      anillo: "oklch(57% 0.142 95)",
      acento: "oklch(48% 0.114 95)",
    },
    oscuro: {
      primario: "oklch(90% 0.157 95)",
      texto: tinta,
      anillo: "oklch(90% 0.157 95)",
      acento: "oklch(90% 0.157 95)",
    },
  },
]

const PALETAS = [...COLORES, ...TEMAS]

/** El fondo y las luces de globals.css, para lo que se pinta fuera de él. */
const AMBIENTE_BASE = {
  claro: {
    fondo: "#f3f6fa",
    luces: ["oklch(0.82 0.1 245 / 0.4)", "oklch(0.85 0.09 330 / 0.32)"],
  },
  oscuro: {
    fondo: "#0a0c11",
    luces: ["oklch(0.45 0.14 260 / 0.4)", "oklch(0.42 0.14 320 / 0.3)"],
  },
}

// ─────────────── Color libre (#rrggbb) ───────────────

type Oklch = [number, number, number]

const TEXTO_OSCURO: Oklch = [0.145, 0, 0]
const BLANCO: Oklch = [1, 0, 0]
/** La tarjeta en el tema oscuro: ahí se mide el contraste en oscuro. */
const FONDO_OSCURO: Oklch = [0.215, 0, 0]

/**
 * Contraste que se le pide al color liso para que ya pintado llegue a AA (4.5:1
 * los textos, 3:1 el anillo): sobre el botón va un brillo blanco, y los textos
 * caen sobre las luces del fondo y sobre su propio tinte. Los valores salen de
 * probar 1675 colores contra el peor de esos fondos.
 */
const PEDIDO = {
  /** El brillo aclara el botón y le quita fuerza al texto blanco. */
  textoBlanco: 6.1,
  /** Con el mouse encima el botón se oscurece y se acerca al texto oscuro. */
  textoOscuro: 5.4,
  acentoClaro: 7.8,
  acentoOscuro: 7,
  anillo: 4,
}

const redondear = (valor: number, decimales: number) =>
  Number(valor.toFixed(decimales))

function oklchDeHex(hex: string): Oklch {
  const [r, g, b] = [1, 3, 5].map((inicio) => {
    const canal = parseInt(hex.slice(inicio, inicio + 2), 16) / 255
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const h = (Math.atan2(B, A) * 180) / Math.PI

  return [
    redondear(L, 3),
    redondear(Math.hypot(A, B), 3),
    redondear(h < 0 ? h + 360 : h, 1),
  ]
}

function luminancia([L, C, h]: Oklch): number {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const recortar = (canal: number) => Math.min(Math.max(canal, 0), 1)

  return (
    0.2126 * recortar(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    0.7152 * recortar(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    0.0722 * recortar(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  )
}

function contraste(uno: Oklch, otro: Oklch): number {
  const [a, b] = [luminancia(uno), luminancia(otro)]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** Mueve la luminosidad (solo en la dirección del paso) hasta llegar al contraste. */
function hastaContraste(
  color: Oklch,
  fondo: Oklch,
  minimo: number,
  paso: number
): Oklch {
  const actual: Oklch = [...color]
  while (
    contraste(actual, fondo) < minimo &&
    (paso > 0 ? actual[0] < 0.98 : actual[0] > 0.05)
  ) {
    actual[0] = redondear(actual[0] + paso, 3)
  }
  return actual
}

const css = ([L, C, h]: Oklch) =>
  `oklch(${redondear(L, 3)} ${redondear(C, 3)} ${redondear(h, 1)})`

/** Paleta a partir de un color libre: mismo matiz y la luminosidad que pida el contraste. */
export function paletaPersonalizada(hex: string): Paleta {
  const base = oklchDeHex(hex)
  const conBlanco = contraste(base, BLANCO) >= contraste(base, TEXTO_OSCURO)
  const texto = conBlanco ? BLANCO : TEXTO_OSCURO
  const primario = conBlanco
    ? hastaContraste(base, BLANCO, PEDIDO.textoBlanco, -0.01)
    : hastaContraste(base, TEXTO_OSCURO, PEDIDO.textoOscuro, 0.01)
  const acentoOscuro = css(
    hastaContraste(base, FONDO_OSCURO, PEDIDO.acentoOscuro, 0.01)
  )

  return {
    valor: hex,
    nombre: hex.toUpperCase(),
    claro: {
      primario: css(primario),
      texto: css(texto),
      anillo: css(hastaContraste(base, BLANCO, PEDIDO.anillo, -0.01)),
      acento: css(hastaContraste(base, BLANCO, PEDIDO.acentoClaro, -0.01)),
    },
    oscuro: {
      primario: css(primario),
      texto: css(texto),
      anillo: acentoOscuro,
      acento: acentoOscuro,
    },
    ajustado: primario[0] !== base[0],
  }
}

/** ¿Es un color libre #rrggbb (y no la clave de una paleta)? */
export const esColorLibre = (valor: string | null | undefined): boolean =>
  typeof valor === "string" && PATRON_HEX.test(valor)

export function esColorValido(valor: string) {
  return esColorLibre(valor) || PALETAS.some((p) => p.valor === valor)
}

/** La paleta de un valor guardado (clave o #rrggbb); lo desconocido vuelve a Lima. */
export function paletaDe(valor: string | null | undefined): Paleta {
  if (valor && esColorLibre(valor)) return paletaPersonalizada(valor)
  return (
    PALETAS.find((paleta) => paleta.valor === valor) ?? (PALETAS[0] as Paleta)
  )
}

const variables = (c: ColoresPaleta) =>
  `--primary:${c.primario};--primary-foreground:${c.texto};--ring:${c.anillo};--primary-text:${c.acento};--sidebar-primary:${c.acento};--sidebar-ring:${c.anillo};`

const variablesFondo = (a: Ambiente) =>
  `--background:${a.fondo};--destructive:${a.alerta};`

const variablesLuces = ({ luces, orbes }: Ambiente) =>
  luces.map((luz, i) => `--ambient-${i + 1}:${luz};`).join("") +
  orbes.map((orbe, i) => `--orb-${i + 1}:${orbe};`).join("")

/** Lo que no cambia con el modo. */
const variablesTema = ({ tarjeta, vidrio }: Tema) =>
  (tarjeta ? `--hero:${tarjeta};` : "") +
  (vidrio ? `--glass-tint:${vidrio};` : "")

/**
 * El CSS que pinta un color del sistema. Con el predeterminado no hace falta
 * nada: ya está en globals.css. Los selectores llevan `html` para ganarle a
 * los de globals.css sin depender del orden, y `.dark` cubre también la barra
 * lateral, que vive en su propio ámbito oscuro. Las luces de un tema combinado
 * siguen al modo de la página, no a ese ámbito: van en `html:root.dark`. Lo
 * oscuro es solo de pantalla, como en globals.css: se imprime en claro.
 */
export function estilosDe(valor: string | null | undefined): string {
  if (!valor || valor === COLOR_PREDETERMINADO) return ""
  const { claro, oscuro, tema } = paletaDe(valor)
  if (!tema) {
    return `html:root{${variables(claro)}}@media not print{html.dark,html .dark{${variables(oscuro)}}}`
  }
  return (
    `html:root{${variables(claro)}${variablesFondo(tema.claro)}${variablesLuces(tema.claro)}${variablesTema(tema)}}` +
    `@media not print{html.dark,html .dark{${variables(oscuro)}${variablesFondo(tema.oscuro)}}` +
    `html:root.dark{${variablesLuces(tema.oscuro)}}}`
  )
}

/** El color de la barra del navegador: el fondo de la app en cada modo. */
export function barraDelNavegador(valor: string | null | undefined) {
  const { tema } = paletaDe(valor)
  return {
    claro: (tema ?? AMBIENTE_BASE).claro.fondo,
    oscuro: (tema ?? AMBIENTE_BASE).oscuro.fondo,
  }
}

/**
 * Los colores de una miniatura de Apariencia: la app con esa paleta en un
 * modo, sin aplicarla. Las dos luces son las de la derecha: la otra queda
 * detrás de la barra lateral.
 */
export function coloresDeMiniatura(paleta: Paleta, modo: "claro" | "oscuro") {
  const { primario } = paleta[modo]
  const { fondo, luces } = (paleta.tema ?? AMBIENTE_BASE)[modo]
  return {
    primario,
    fondo,
    luces: luces.slice(-2),
    tarjeta:
      paleta.tema?.tarjeta ??
      `color-mix(in oklch, ${primario} 28%, oklch(0.18 0 0))`,
    barra: `oklch(${modo === "claro" ? 0.2 : 0.24} ${paleta.tema?.vidrio ?? "0.012 265"})`,
    marca: paleta.oscuro.primario,
  }
}
