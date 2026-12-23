import "next-auth"

// Lo que lleva la sesión del navegador. De dónde sale y para qué, en auth.ts.
declare module "next-auth" {
  interface Session {
    huella?: string
    /** Cuándo se abrió, en segundos. */
    desde?: number
  }

  interface User {
    huella: string
  }
}
