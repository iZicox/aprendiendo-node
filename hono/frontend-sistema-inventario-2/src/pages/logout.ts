import type { APIContext, APIRoute } from "astro"
import { getApiBaseUrl } from "../lib/api-url"

export const prerender = false

async function logout({ cookies, redirect }: APIContext) {
  const refreshToken = cookies.get("refreshToken")?.value

  if (refreshToken) {
    try {
      await fetch(`${getApiBaseUrl()}/api/auth/logout`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Cookie: `refreshToken=${refreshToken}`,
        },
        signal: AbortSignal.timeout(3000),
      })
    } catch (error) {
      // Aunque el backend no responda, cerramos la sesión local.
      console.error("[logout] No se pudo avisar al backend:", error)
    }
  }

  // AstroCookies usa un Map por nombre, así que no puede emitir dos
  // Set-Cookie para refreshToken con paths distintos. Lo hacemos a mano
  // para limpiar tanto la cookie nueva (/) como la antigua (/api/auth).
  cookies.delete("accessToken", { path: "/" })

  const response = redirect("/login")
  response.headers.append(
    "set-cookie",
    "refreshToken=deleted; Path=/; Max-Age=0; HttpOnly; SameSite=Strict",
  )
  response.headers.append(
    "set-cookie",
    "refreshToken=deleted; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Strict",
  )
  return response
}

export const GET: APIRoute = (context) => logout(context)
export const POST: APIRoute = (context) => logout(context)
