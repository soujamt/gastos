import { createHash } from "node:crypto"
import { cache } from "react"
import bcrypt from "bcryptjs"
import NextAuth, { type NextAuthResult, type Session } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { z } from "zod"

import { prisma } from "@/lib/prisma"

/** Fallos seguidos que bloquean el correo, y por cuánto tiempo. */
const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_MINUTES = 15

/** Debe coincidir con el coste usado al crear usuarios. */
const BCRYPT_ROUNDS = 12

/**
 * Hash señuelo usado cuando el correo no existe, para que comparar tarde lo
 * mismo que con un usuario real y no se pueda enumerar quién está registrado.
 */
const DUMMY_PASSWORD_HASH =
  "$2b$12$p0zaa2XbImQRO3rDLrMB9uMwUEb2jJdz7rSV1NkpAu66r0VW4CBqG"

const credentialsSchema = z.object({
  // Los correos se guardan en minúsculas al crear el usuario, así que el login
  // debe normalizar igual. Sin esto el acceso depende de que el motor compare
  // texto sin distinguir mayúsculas (MySQL sí, PostgreSQL no).
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
})

/**
 * De qué contraseña es una sesión, sin guardar la contraseña ni su hash. Al
 * cambiarla deja de coincidir, y así se cierran las que se abrieron con la
 * anterior.
 */
function huellaDe(passwordHash: string) {
  return createHash("sha256").update(passwordHash).digest("base64url")
}

const nextAuth = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Correo", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      authorize: async (credentials) => {
        const parsed = credentialsSchema.safeParse(credentials)
        if (!parsed.success) return null
        const { email, password } = parsed.data

        // 1) Freno de fuerza bruta: tras varios fallos seguidos, el correo
        // queda bloqueado durante la ventana, aunque la clave sea correcta.
        const since = new Date(Date.now() - LOCKOUT_MINUTES * 60_000)
        const recentFailures = await prisma.loginAttempt.count({
          where: { email, success: false, createdAt: { gte: since } },
        })
        if (recentFailures >= MAX_FAILED_ATTEMPTS) return null

        const user = await prisma.user.findUnique({ where: { email } })

        // 2) Tiempo constante: si el correo no existe se compara igual contra
        // un hash señuelo, para que la respuesta tarde lo mismo y no se pueda
        // deducir qué correos están registrados.
        const passwordMatches = await bcrypt.compare(
          password,
          user?.passwordHash ?? DUMMY_PASSWORD_HASH
        )
        const valid = passwordMatches && !!user && user.active

        await prisma.loginAttempt.create({ data: { email, success: valid } })

        if (!valid || !user) return null

        // Al entrar bien se limpia el historial de fallos del correo.
        await prisma.loginAttempt.deleteMany({
          where: { email, success: false },
        })

        // 3) Re-hash progresivo: si la clave quedó guardada con un coste menor
        // al actual, se regenera aprovechando que aquí sí tenemos el texto
        // plano. Así los hashes antiguos se endurecen solos y, de paso, el
        // tiempo de comparación iguala al del hash señuelo.
        let { passwordHash } = user
        if (bcrypt.getRounds(passwordHash) < BCRYPT_ROUNDS) {
          passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
          await prisma.user.update({
            where: { id: user.id },
            data: { passwordHash },
          })
        }

        return { id: String(user.id), huella: huellaDe(passwordHash) }
      },
    }),
  ],
  // La sesión solo dice de quién es y con qué contraseña se abrió. Lo demás lo
  // lee `auth` de la cuenta, en cada petición.
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) token.huella = user.huella
      // La manda `conservarSesion`. Desde el navegador también se podría, pero
      // no abre nada: tiene que ser la de la contraseña actual, y esa solo la
      // conoce una sesión que ya está abierta con ella.
      if (trigger === "update" && session?.huella) {
        token.huella = session.huella
      }
      token.desde ??= token.iat
      return token
    },
    session({ session, token }) {
      session.user.id = token.sub ?? ""
      session.huella = token.huella as string | undefined
      session.desde = token.desde as number | undefined
      return session
    },
  },
})

/**
 * Quién hace la petición, o null si no hay sesión. Un ingreso dura hasta 30
 * días en el navegador y en ese tiempo pueden haber desactivado la cuenta,
 * cambiado su rol o su contraseña: por eso se contrasta con la base cada vez.
 *
 * Es la única entrada: toda página, acción o ruta pregunta aquí. Con `cache`,
 * la cuenta se lee una sola vez por pantalla.
 */
export const auth = cache(async () => {
  const sesion = await nextAuth.auth()
  const id = Number(sesion?.user?.id)
  if (!sesion || !id) return null

  const cuenta = await prisma.user.findUnique({ where: { id } })
  if (!cuenta?.active || !esDeSuClaveActual(sesion, cuenta)) return null

  const { email, name, role, familyId } = cuenta
  return { user: { id: String(id), email, name, role, familyId } }
})

function esDeSuClaveActual(
  sesion: Session,
  cuenta: { passwordHash: string; updatedAt: Date }
) {
  if (sesion.huella) return sesion.huella === huellaDe(cuenta.passwordHash)
  // Las que ya estaban abiertas cuando se agregó la huella (diciembre de 2026)
  // no la traen: las cierra cualquier cambio en la cuenta. Como duran 30 días,
  // esto se puede quitar en febrero de 2027. `desde` viene en segundos enteros.
  return cuenta.updatedAt.getTime() < ((sesion.desde ?? 0) + 1) * 1000
}

/**
 * Tras cambiar la propia cuenta: la sesión desde la que se hizo sigue abierta.
 * Las demás, si cambió la contraseña, se cierran.
 */
export function conservarSesion({ passwordHash }: { passwordHash: string }) {
  return nextAuth.unstable_update({ huella: huellaDe(passwordHash) })
}

export const handlers = nextAuth.handlers
export const signIn: NextAuthResult["signIn"] = nextAuth.signIn
export const signOut: NextAuthResult["signOut"] = nextAuth.signOut
