import type { Paleta } from "./paletas"

/**
 * Los temas combinados de Apariencia: dos colores que se acompañan y, con
 * ellos, el fondo, sus luces, la tarjeta principal, los orbes del ingreso y el
 * rojo de alerta. Solo datos; los pinta `estilosDe` en lib/paletas.ts.
 *
 * Para agregar uno, los colores se miden en claro y en oscuro contra el peor
 * fondo: el centro de cada luz, con y sin vidrio encima. Los textos (acento,
 * alerta y el del botón) piden 4.5:1, también sobre su propio tinte (el de
 * borrar llega al 15% en claro y al 20% en oscuro con el mouse); el anillo
 * de foco, 3:1. El brillo del botón lo aclara: si su texto es blanco, el color
 * sin brillo necesita 6:1. La alerta va a 15° o más del tono del botón, para
 * que una deuda no se confunda con «Guardar».
 */
export const TEMAS: Paleta[] = [
  {
    // Coral Velvet: crema #FFF3E6, durazno #FFC6A8, coral #FF7B6B y
    // terracota. El coral no deja leer texto blanco encima (2.5:1): el botón
    // lleva tinta café y, como texto en claro, el coral baja a terracota. El
    // rojo de siempre tiene casi su tono (27° y 29°): aquí las deudas y los
    // errores pasan a carmesí para no confundirse con «Guardar».
    valor: "coral",
    nombre: "Coral",
    nota: "Coral y durazno",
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
    tema: {
      claro: {
        fondo: "#fff3e6",
        luces: [
          "oklch(0.8665 0.082 28.7 / 0.4)",
          "oklch(0.87 0.077 49 / 0.5)",
          "oklch(0.733 0.164 28.7 / 0.24)",
        ],
        orbes: [
          "oklch(0.826 0.107 28.7)",
          "oklch(0.87 0.077 49)",
          "oklch(0.9 0.07 65)",
        ],
        alerta: "oklch(0.49 0.195 12)",
      },
      oscuro: {
        fondo: "#110b08",
        luces: [
          "oklch(0.403 0.09 28.7 / 0.32)",
          "oklch(0.42 0.11 35 / 0.32)",
          "oklch(0.38 0.11 20 / 0.28)",
        ],
        orbes: [
          "oklch(0.403 0.09 28.7)",
          "oklch(0.4 0.12 30)",
          "oklch(0.42 0.09 55)",
        ],
        alerta: "oklch(0.71 0.18 10)",
      },
    },
  },
  {
    // El cielo al ponerse el sol: el botón naranja y la tarjeta violeta. La
    // alerta va hacia el carmesí para no acercarse al naranja.
    valor: "atardecer",
    nombre: "Atardecer",
    nota: "Naranja y violeta",
    claro: {
      primario: "oklch(0.76 0.16 54)",
      texto: "oklch(0.21 0.04 50)",
      anillo: "oklch(0.615 0.15 48)",
      acento: "oklch(0.47 0.13 44)",
    },
    oscuro: {
      primario: "oklch(0.76 0.16 54)",
      texto: "oklch(0.21 0.04 50)",
      anillo: "oklch(0.76 0.16 54)",
      acento: "oklch(0.78 0.15 57)",
    },
    tema: {
      tarjeta: "oklch(0.31 0.105 308)",
      vidrio: "0.028 308",
      claro: {
        fondo: "#fbf3fb",
        luces: [
          "oklch(0.88 0.073 54 / 0.4)",
          "oklch(0.87 0.08 310 / 0.5)",
          "oklch(0.89 0.066 55 / 0.5)",
        ],
        orbes: [
          "oklch(0.844 0.098 54)",
          "oklch(0.8 0.12 310)",
          "oklch(0.86 0.083 50)",
        ],
        alerta: "oklch(0.49 0.195 12)",
      },
      oscuro: {
        fondo: "#0f0a14",
        luces: [
          "oklch(0.418 0.088 54 / 0.32)",
          "oklch(0.42 0.15 306 / 0.42)",
          "oklch(0.44 0.12 45 / 0.32)",
        ],
        orbes: [
          "oklch(0.418 0.088 54)",
          "oklch(0.42 0.15 306)",
          "oklch(0.42 0.115 40)",
        ],
        alerta: "oklch(0.745 0.157 12)",
      },
    },
  },
  {
    // Ámbar sobre crema, con la tarjeta canela.
    valor: "miel",
    nombre: "Miel",
    nota: "Ámbar y canela",
    claro: {
      primario: "oklch(0.83 0.165 83)",
      texto: "oklch(0.22 0.04 75)",
      anillo: "oklch(0.615 0.128 76)",
      acento: "oklch(0.475 0.1 70)",
    },
    oscuro: {
      primario: "oklch(0.83 0.165 83)",
      texto: "oklch(0.22 0.04 75)",
      anillo: "oklch(0.83 0.165 83)",
      acento: "oklch(0.83 0.15 83)",
    },
    tema: {
      tarjeta: "oklch(0.31 0.065 52)",
      vidrio: "0.018 68",
      claro: {
        fondo: "#fff8e8",
        luces: [
          "oklch(0.915 0.083 83 / 0.4)",
          "oklch(0.91 0.11 90 / 0.55)",
          "oklch(0.88 0.073 55 / 0.45)",
        ],
        orbes: [
          "oklch(0.889 0.107 83)",
          "oklch(0.9 0.12 90)",
          "oklch(0.84 0.09 55)",
        ],
        alerta: "oklch(0.49 0.198 25)",
      },
      oscuro: {
        fondo: "#100c06",
        luces: [
          "oklch(0.456 0.091 83 / 0.32)",
          "oklch(0.44 0.09 80 / 0.34)",
          "oklch(0.38 0.09 45 / 0.32)",
        ],
        orbes: [
          "oklch(0.456 0.091 83)",
          "oklch(0.44 0.09 80)",
          "oklch(0.4 0.1 45)",
        ],
        alerta: "oklch(0.75 0.149 22)",
      },
    },
  },
  {
    // Café con crema. El café no se vería en el modo oscuro: allí el botón es
    // la crema tostada.
    valor: "cafe",
    nombre: "Café",
    nota: "Café y crema",
    claro: {
      primario: "oklch(0.42 0.066 48)",
      texto: "oklch(0.98 0.012 80)",
      anillo: "oklch(0.6 0.08 52)",
      acento: "oklch(0.44 0.075 46)",
    },
    oscuro: {
      primario: "oklch(0.8 0.08 70)",
      texto: "oklch(0.22 0.03 55)",
      anillo: "oklch(0.8 0.08 70)",
      acento: "oklch(0.82 0.075 72)",
    },
    tema: {
      tarjeta: "oklch(0.28 0.04 48)",
      vidrio: "0.014 55",
      claro: {
        fondo: "#faf5ee",
        luces: [
          "oklch(0.88 0.05 70 / 0.4)",
          "oklch(0.87 0.065 65 / 0.5)",
          "oklch(0.91 0.06 95 / 0.5)",
        ],
        orbes: [
          "oklch(0.8 0.06 58)",
          "oklch(0.82 0.07 62)",
          "oklch(0.9 0.06 92)",
        ],
        alerta: "oklch(0.49 0.198 25)",
      },
      oscuro: {
        fondo: "#0f0c09",
        luces: [
          "oklch(0.44 0.044 70 / 0.32)",
          "oklch(0.4 0.065 55 / 0.42)",
          "oklch(0.36 0.05 90 / 0.34)",
        ],
        orbes: [
          "oklch(0.44 0.044 70)",
          "oklch(0.42 0.07 55)",
          "oklch(0.4 0.055 85)",
        ],
        alerta: "oklch(0.745 0.153 22)",
      },
    },
  },
  {
    // Verde hoja con luz de miel. En oscuro el verde se aclara para verse.
    valor: "selva",
    nombre: "Selva",
    nota: "Verde y miel",
    claro: {
      primario: "oklch(0.48 0.115 153)",
      texto: "oklch(1 0 0)",
      anillo: "oklch(0.6 0.13 152)",
      acento: "oklch(0.46 0.115 153)",
    },
    oscuro: {
      primario: "oklch(0.77 0.15 148)",
      texto: "oklch(0.2 0.04 150)",
      anillo: "oklch(0.77 0.15 148)",
      acento: "oklch(0.79 0.14 148)",
    },
    tema: {
      tarjeta: "oklch(0.3 0.062 157)",
      vidrio: "0.02 155",
      claro: {
        fondo: "#f4f9ee",
        luces: [
          "oklch(0.88 0.09 145 / 0.42)",
          "oklch(0.92 0.11 95 / 0.6)",
          "oklch(0.89 0.11 135 / 0.5)",
        ],
        orbes: [
          "oklch(0.82 0.11 150)",
          "oklch(0.86 0.12 135)",
          "oklch(0.9 0.11 92)",
        ],
        alerta: "oklch(0.49 0.198 25)",
      },
      oscuro: {
        fondo: "#070e09",
        luces: [
          "oklch(0.423 0.083 148 / 0.32)",
          "oklch(0.42 0.085 92 / 0.32)",
          "oklch(0.42 0.1 148 / 0.38)",
        ],
        orbes: [
          "oklch(0.423 0.083 148)",
          "oklch(0.42 0.1 145)",
          "oklch(0.44 0.089 92)",
        ],
        alerta: "oklch(0.74 0.157 22)",
      },
    },
  },
  {
    // Azul de mar con luz de arena. En oscuro el botón pasa a turquesa claro.
    valor: "oceano",
    nombre: "Océano",
    nota: "Azul y arena",
    claro: {
      primario: "oklch(0.5 0.107 236)",
      texto: "oklch(1 0 0)",
      anillo: "oklch(0.6 0.12 234)",
      acento: "oklch(0.465 0.099 236)",
    },
    oscuro: {
      primario: "oklch(0.78 0.115 215)",
      texto: "oklch(0.2 0.035 230)",
      anillo: "oklch(0.78 0.115 215)",
      acento: "oklch(0.8 0.105 215)",
    },
    tema: {
      tarjeta: "oklch(0.31 0.068 242)",
      vidrio: "0.028 242",
      claro: {
        fondo: "#f1f8fb",
        luces: [
          "oklch(0.88 0.075 225 / 0.5)",
          "oklch(0.92 0.075 82 / 0.6)",
          "oklch(0.88 0.09 205 / 0.5)",
        ],
        orbes: [
          "oklch(0.82 0.095 225)",
          "oklch(0.84 0.1 215)",
          "oklch(0.91 0.075 82)",
        ],
        alerta: "oklch(0.49 0.198 25)",
      },
      oscuro: {
        fondo: "#060c13",
        luces: [
          "oklch(0.429 0.063 215 / 0.32)",
          "oklch(0.43 0.07 72 / 0.32)",
          "oklch(0.42 0.096 240 / 0.45)",
        ],
        orbes: [
          "oklch(0.429 0.063 215)",
          "oklch(0.42 0.096 240)",
          "oklch(0.45 0.075 75)",
        ],
        alerta: "oklch(0.74 0.157 22)",
      },
    },
  },
  {
    // Azul marino con dorado. El dorado no se lee como texto sobre claro: allí
    // el acento es el azul y el botón sigue dorado, con tinta azul.
    valor: "zafiro",
    nombre: "Zafiro",
    nota: "Azul y dorado",
    claro: {
      primario: "oklch(0.81 0.145 84)",
      texto: "oklch(0.22 0.05 266)",
      anillo: "oklch(0.6 0.15 264)",
      acento: "oklch(0.44 0.13 265)",
    },
    oscuro: {
      primario: "oklch(0.82 0.14 84)",
      texto: "oklch(0.22 0.05 266)",
      anillo: "oklch(0.82 0.14 84)",
      acento: "oklch(0.83 0.13 84)",
    },
    tema: {
      tarjeta: "oklch(0.29 0.095 266)",
      vidrio: "0.03 266",
      claro: {
        fondo: "#f3f5fc",
        luces: [
          "oklch(0.905 0.073 84 / 0.4)",
          "oklch(0.875 0.059 268 / 0.55)",
          "oklch(0.92 0.09 88 / 0.55)",
        ],
        orbes: [
          "oklch(0.876 0.094 84)",
          "oklch(0.8 0.099 268)",
          "oklch(0.9 0.1 88)",
        ],
        alerta: "oklch(0.49 0.197 22)",
      },
      oscuro: {
        fondo: "#080b16",
        luces: [
          "oklch(0.451 0.077 84 / 0.32)",
          "oklch(0.42 0.14 266 / 0.46)",
          "oklch(0.42 0.075 78 / 0.28)",
        ],
        orbes: [
          "oklch(0.451 0.077 84)",
          "oklch(0.42 0.14 266)",
          "oklch(0.45 0.09 80)",
        ],
        alerta: "oklch(0.745 0.153 20)",
      },
    },
  },
  {
    // Lila con luz rosada. En oscuro el lila se aclara para verse.
    valor: "lavanda",
    nombre: "Lavanda",
    nota: "Lila y rosa",
    claro: {
      primario: "oklch(0.51 0.18 297)",
      texto: "oklch(1 0 0)",
      anillo: "oklch(0.62 0.17 297)",
      acento: "oklch(0.48 0.17 297)",
    },
    oscuro: {
      primario: "oklch(0.77 0.125 300)",
      texto: "oklch(0.2 0.05 300)",
      anillo: "oklch(0.77 0.125 300)",
      acento: "oklch(0.79 0.115 300)",
    },
    tema: {
      tarjeta: "oklch(0.32 0.105 294)",
      vidrio: "0.028 294",
      claro: {
        fondo: "#f9f5ff",
        luces: [
          "oklch(0.88 0.065 298 / 0.5)",
          "oklch(0.89 0.067 350 / 0.55)",
          "oklch(0.87 0.074 300 / 0.5)",
        ],
        orbes: [
          "oklch(0.79 0.11 298)",
          "oklch(0.82 0.105 300)",
          "oklch(0.87 0.081 350)",
        ],
        alerta: "oklch(0.49 0.197 22)",
      },
      oscuro: {
        fondo: "#0c0a14",
        luces: [
          "oklch(0.423 0.069 300 / 0.32)",
          "oklch(0.42 0.12 350 / 0.32)",
          "oklch(0.42 0.14 292 / 0.42)",
        ],
        orbes: [
          "oklch(0.423 0.069 300)",
          "oklch(0.42 0.14 292)",
          "oklch(0.44 0.12 350)",
        ],
        alerta: "oklch(0.745 0.153 20)",
      },
    },
  },
  {
    // Rosa con la tarjeta vino. La alerta va hacia el naranja: un rojo carmesí se
    // confundiría con el rosa.
    valor: "cerezo",
    nombre: "Cerezo",
    nota: "Rosa y vino",
    claro: {
      primario: "oklch(0.77 0.13 358)",
      texto: "oklch(0.21 0.045 0)",
      anillo: "oklch(0.62 0.17 358)",
      acento: "oklch(0.48 0.16 358)",
    },
    oscuro: {
      primario: "oklch(0.77 0.13 358)",
      texto: "oklch(0.21 0.045 0)",
      anillo: "oklch(0.77 0.13 358)",
      acento: "oklch(0.8 0.115 358)",
    },
    tema: {
      tarjeta: "oklch(0.32 0.095 2)",
      vidrio: "0.022 0",
      claro: {
        fondo: "#fff4f6",
        luces: [
          "oklch(0.885 0.065 358 / 0.4)",
          "oklch(0.88 0.066 4 / 0.55)",
          "oklch(0.89 0.06 320 / 0.45)",
        ],
        orbes: [
          "oklch(0.85 0.084 358)",
          "oklch(0.86 0.079 2)",
          "oklch(0.87 0.07 325)",
        ],
        alerta: "oklch(0.49 0.186 32)",
      },
      oscuro: {
        fondo: "#120a0d",
        luces: [
          "oklch(0.423 0.071 358 / 0.32)",
          "oklch(0.42 0.12 0 / 0.36)",
          "oklch(0.4 0.11 325 / 0.3)",
        ],
        orbes: [
          "oklch(0.423 0.071 358)",
          "oklch(0.42 0.12 0)",
          "oklch(0.42 0.11 325)",
        ],
        alerta: "oklch(0.74 0.159 34)",
      },
    },
  },
]
