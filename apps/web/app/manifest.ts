import type { MetadataRoute } from "next"

/**
 * Manifiesto de la app: con él se puede instalar en la pantalla de inicio del
 * celular y se abre como una app, sin la barra del navegador. Los íconos de
 * 512 salen del logo de 256 (no hay uno más grande); el "maskable" deja el
 * dibujo dentro de la zona segura para que Android lo recorte en círculo o
 * squircle sin cortar la casa.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "GastosFam",
    short_name: "GastosFam",
    description:
      "Control claro y compartido de servicios, consumos y pagos familiares.",
    lang: "es",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // El fondo claro de la app (--background); es lo que se ve al abrirla.
    background_color: "#f3f6fa",
    theme_color: "#f3f6fa",
    categories: ["finance", "utilities"],
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png", purpose: "any" },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}
