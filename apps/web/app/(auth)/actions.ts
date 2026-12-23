"use server"

import { AuthError } from "next-auth"

import { signIn, signOut } from "@/auth"

type LoginState = { error?: string } | undefined

export async function login(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/",
    })
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Correo o contraseña incorrectos" }
    }
    throw error
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" })
}
