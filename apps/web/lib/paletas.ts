/**
 * Color del sistema: las paletas elegibles en Apariencia y el color libre.
 * Es un módulo puro (sin servidor): lo usan el layout raíz, que pinta el color
 * guardado, y la página de Apariencia, que lo previsualiza antes de guardar.
 *
 * Cada paleta da cuatro colores por tema, los que usan los componentes:
 * --primary (relleno de botones), --primary-foreground (su texto),
 * --ring (anillo de foco) y --primary-text (el color como texto o icono).
 * Las cerradas vienen de oti-app con el contraste resuelto (texto del botón
 * 4.5:1, anillo 3:1); Lima es el #89F051 de GastosFam.
 *
 * Un tema completo (Coral) trae además su ambiente: el fondo, sus luces y el
 * rojo de alerta. Con los demás, el fondo es el de globals.css.
 */

export type ColoresPaleta = {
  primario: string
  texto: string
  anillo: string
  acento: string
}

/** Lo que un tema completo cambia además del color, en un modo. */
export type Ambiente = {
  /** --background, en hex: también pinta la barra del navegador. */
  fondo: string
  /** --ambient-2 y --ambient-3: las luces quietas detrás del vidrio. */
  luces: [string, string]
  /** --orb-2 y --orb-3: los orbes del ingreso. */
  orbes: [string, string]
  /** --destructive: deudas y errores, lejos del color si se le parece. */
  alerta: string
}

export type Paleta = {
  /** La clave de la paleta, o el color #rrggbb si es libre. */
  valor: string
  nombre: string
  claro: ColoresPaleta
  oscuro: ColoresPaleta
  /** Color libre al que se le movió la luminosidad para que su texto se lea. */
  ajustado?: boolean
  /** Solo un tema completo. */
  ambiente?: { claro: Ambiente; oscuro: Ambiente }
  /** El círculo de Apariencia, si debe mostrar más que el color. */
  muestra?: string
  /** Una línea bajo el nombre en Apariencia. */
  nota?: string
}

export const COLOR_PREDETERMINADO = "lima"
export const PATRON_HEX = /^#[0-9a-f]{6}$/

const blanco = "oklch(1 0 0)"
const tinta = "oklch(0.145 0 0)"

/** Paleta de un tono medio: blanco encima, acento más claro en oscuro. */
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

export const PALETAS: Paleta[] = [
  {
    valor: "lima",
    nombre: "Lima",
    claro: {
      primario: "oklch(0.861 0.216 136.5)",
      texto: "oklch(0.2 0.03 140)",
      anillo: "oklch(0.58 0.16 140)",
      acento: "oklch(0.5 0.15 140)",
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
      "oklch(49.5% 0.135 148)",
      "oklch(49.5% 0.135 148)",
      "oklch(80% 0.149 148)",
      "oklch(88.5% 0.122 148)"
    ),
  },
  {
    valor: "esmeralda",
    nombre: "Esmeralda",
    ...media(
      "oklch(49.5% 0.128 163)",
      "oklch(49.5% 0.128 163)",
      "oklch(80% 0.14 163)",
      "oklch(88.5% 0.115 163)"
    ),
  },
  {
    valor: "turquesa",
    nombre: "Turquesa",
    ...media(
      "oklch(49.5% 0.12 184)",
      "oklch(49.5% 0.12 184)",
      "oklch(80% 0.132 184)",
      "oklch(88.5% 0.108 184)"
    ),
  },
  {
    valor: "celeste",
    nombre: "Celeste",
    ...media(
      "oklch(49.5% 0.128 232)",
      "oklch(49.5% 0.128 232)",
      "oklch(80% 0.14 232)",
      "oklch(88.5% 0.115 232)"
    ),
  },
  {
    valor: "azul",
    nombre: "Azul",
    ...media(
      "oklch(56.5% 0.175 258)",
      "oklch(49.5% 0.15 258)",
      "oklch(80% 0.165 258)",
      "oklch(88.5% 0.135 258)"
    ),
  },
  {
    valor: "indigo",
    nombre: "Índigo",
    ...media(
      "oklch(56.5% 0.175 272)",
      "oklch(49.5% 0.15 272)",
      "oklch(80% 0.165 272)",
      "oklch(88.5% 0.135 272)"
    ),
  },
  {
    valor: "violeta",
    nombre: "Violeta",
    ...media(
      "oklch(56.5% 0.184 290)",
      "oklch(49.5% 0.158 290)",
      "oklch(80% 0.173 290)",
      "oklch(88.5% 0.142 290)"
    ),
  },
  {
    valor: "fucsia",
    nombre: "Fucsia",
    ...media(
      "oklch(56.5% 0.184 325)",
      "oklch(49.5% 0.158 325)",
      "oklch(80% 0.173 325)",
      "oklch(88.5% 0.142 325)"
    ),
  },
  {
    valor: "rojo",
    nombre: "Rojo",
    ...media(
      "oklch(56.5% 0.184 25)",
      "oklch(49.5% 0.158 25)",
      "oklch(80% 0.173 25)",
      "oklch(88.5% 0.142 25)"
    ),
  },
  {
    // Coral Velvet: crema #FFF3E6, durazno #FFC6A8, coral #FF7B6B y
    // terracota. El coral no deja leer texto blanco encima (2.5:1): el botón
    // lleva tinta café y, como texto en claro, el coral baja a terracota.
    valor: "coral",
    nombre: "Coral",
    nota: "Fondo cálido",
    muestra:
      "linear-gradient(135deg, oklch(0.733 0.164 28.7) 50%, oklch(0.87 0.077 49) 50%)",
    claro: {
      primario: "oklch(0.733 0.164 28.7)",
      texto: "oklch(0.2 0.04 30)",
      anillo: "oklch(0.6 0.16 30)",
      acento: "oklch(0.48 0.125 32)",
    },
    oscuro: {
      primario: "oklch(0.733 0.164 28.7)",
      texto: "oklch(0.2 0.04 30)",
      anillo: "oklch(0.733 0.164 28.7)",
      acento: "oklch(0.733 0.164 28.7)",
    },
    // El rojo de siempre tiene casi el tono del coral (27° y 29°): aquí las
    // deudas y los errores pasan a carmesí para no confundirse con «Guardar».
    ambiente: {
      claro: {
        fondo: "#fff3e6",
        luces: ["oklch(0.87 0.077 49 / 0.5)", "oklch(0.733 0.164 28.7 / 0.24)"],
        orbes: ["oklch(0.87 0.077 49)", "oklch(0.9 0.07 65)"],
        alerta: "oklch(0.5 0.2 12)",
      },
      oscuro: {
        fondo: "#110b08",
        luces: ["oklch(0.42 0.11 35 / 0.32)", "oklch(0.38 0.11 20 / 0.28)"],
        orbes: ["oklch(0.4 0.12 30)", "oklch(0.42 0.09 55)"],
        alerta: "oklch(0.71 0.18 10)",
      },
    },
  },
  {
    valor: "naranja",
    nombre: "Naranja",
    ...media(
      "oklch(52% 0.15 55)",
      "oklch(52% 0.15 55)",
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

// ─────────────── Color libre (#rrggbb) ───────────────

type Oklch = [number, number, number]

const TEXTO_OSCURO: Oklch = [0.145, 0, 0]
const BLANCO: Oklch = [1, 0, 0]
/** La tarjeta en el tema oscuro: ahí se mide el contraste en oscuro. */
const FONDO_OSCURO: Oklch = [0.215, 0, 0]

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
  const texto =
    contraste(base, BLANCO) >= contraste(base, TEXTO_OSCURO)
      ? BLANCO
      : TEXTO_OSCURO
  const primario = hastaContraste(
    base,
    texto,
    4.5,
    texto === BLANCO ? -0.01 : 0.01
  )
  const anilloOscuro = hastaContraste(base, FONDO_OSCURO, 3, 0.01)

  return {
    valor: hex,
    nombre: hex.toUpperCase(),
    claro: {
      primario: css(primario),
      texto: css(texto),
      anillo: css(hastaContraste(base, BLANCO, 3, -0.01)),
      // 5:1 sobre blanco: deja margen para cuando va sobre su propio tinte.
      acento: css(hastaContraste(base, BLANCO, 5, -0.01)),
    },
    oscuro: {
      primario: css(primario),
      texto: css(texto),
      anillo: css(anilloOscuro),
      acento: css(hastaContraste(base, FONDO_OSCURO, 4.5, 0.01)),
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

const variablesLuces = (a: Ambiente) =>
  `--ambient-2:${a.luces[0]};--ambient-3:${a.luces[1]};--orb-2:${a.orbes[0]};--orb-3:${a.orbes[1]};`

/**
 * El CSS que pinta un color del sistema. Con el predeterminado no hace falta
 * nada: ya está en globals.css. Los selectores llevan `html` para ganarle a
 * los de globals.css sin depender del orden, y `.dark` cubre también la barra
 * lateral, que vive en su propio ámbito oscuro. Las luces de un tema completo
 * siguen al modo de la página, no a ese ámbito: van en `html:root.dark`. Lo
 * oscuro es solo de pantalla, como en globals.css: se imprime en claro.
 */
export function estilosDe(valor: string | null | undefined): string {
  if (!valor || valor === COLOR_PREDETERMINADO) return ""
  const { claro, oscuro, ambiente } = paletaDe(valor)
  if (!ambiente) {
    return `html:root{${variables(claro)}}@media not print{html.dark,html .dark{${variables(oscuro)}}}`
  }
  return (
    `html:root{${variables(claro)}${variablesFondo(ambiente.claro)}${variablesLuces(ambiente.claro)}}` +
    `@media not print{html.dark,html .dark{${variables(oscuro)}${variablesFondo(ambiente.oscuro)}}` +
    `html:root.dark{${variablesLuces(ambiente.oscuro)}}}`
  )
}

/** El color de la barra del navegador: el fondo de la app en cada modo. */
export function barraDelNavegador(valor: string | null | undefined) {
  const ambiente = paletaDe(valor).ambiente
  return {
    claro: ambiente?.claro.fondo ?? "#f3f6fa",
    oscuro: ambiente?.oscuro.fondo ?? "#0a0c11",
  }
}
