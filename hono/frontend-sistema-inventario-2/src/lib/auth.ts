import type { User } from "./types"
import { getSetCookieValue, readSetCookies } from "./cookies"
import { getApiBaseUrl } from "./api-url"

export interface RefreshResult {
  ok: boolean
  user: User | null
  setCookies: string[]
}

async function parseUser(res: Response): Promise<User | null> {
  if (!res.ok) return null

  try {
    return (await res.json()) as User
  } catch {
    return null
  }
}

/** Pide /api/auth/me al backend reenviando la cookie del access token. */
export async function getUser(accessToken: string): Promise<User | null> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/auth/me`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Cookie: `accessToken=${accessToken}`,
      },
      signal: AbortSignal.timeout(5000),
    })

    return await parseUser(res)
  } catch (error) {
    console.error("[auth] No se pudo consultar /me:", error)
    return null
  }
}

/**
 * Rota la sesión usando la cookie refreshToken. Devuelve también los
 * Set-Cookie del backend para que el middleware los reenvíe al navegador.
 */
export async function refreshSession(
  refreshToken: string,
): Promise<RefreshResult> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/auth/refresh`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Cookie: `refreshToken=${refreshToken}`,
      },
      signal: AbortSignal.timeout(5000),
    })

    const setCookies = readSetCookies(res.headers)
    if (!res.ok) {
      return { ok: false, user: null, setCookies }
    }

    const accessToken = getSetCookieValue(setCookies, "accessToken")
    const user = accessToken ? await getUser(accessToken) : null

    return { ok: user !== null, user, setCookies }
  } catch (error) {
    console.error("[auth] No se pudo refrescar la sesión:", error)
    return { ok: false, user: null, setCookies: [] }
  }
}
