import { defineMiddleware } from "astro:middleware"
import { getUser, refreshSession } from "./lib/auth"

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/productos",
  "/stock",
  "/movimientos",
  "/almacenes",
  "/tipos-movimiento",
  "/admin",
]

const AUTH_PREFIXES = ["/login", "/register"]

function matchesPrefix(pathname: string, prefixes: string[]) {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

function isAssetPath(pathname: string) {
  return (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_") ||
    pathname === "/favicon.ico" ||
    pathname === "/favicon.svg" ||
    /\.[a-z0-9]+$/i.test(pathname)
  )
}

/**
 * El backend limita refreshToken a /api/auth. El middleware y el proxy lo
 * necesitan en navegaciones de página, así que lo ampliamos a "/".
 */
function normalizeSetCookies(header: string): string[] {
  if (!/^refreshToken=/i.test(header.trim())) return [header]

  let rewritten = header
  if (/;\s*path=/i.test(rewritten)) {
    rewritten = rewritten.replace(/;\s*path=[^;]*/i, "; Path=/")
  } else {
    rewritten += "; Path=/"
  }

  // Limpia la ruta antigua por si la cookie se creó antes de normalizarla.
  return [
    rewritten,
    "refreshToken=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Strict",
  ]
}

function clearCookieHeaders(): string[] {
  return [
    "accessToken=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict",
    "refreshToken=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict",
    "refreshToken=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Strict",
  ]
}

/** Añade solo las cabeceras de borrado que el backend no haya enviado ya. */
function ensureSessionCleared(setCookies: string[]): string[] {
  const hasAccessToken = setCookies.some((cookie) =>
    /^accessToken=/i.test(cookie.trim()),
  )
  const hasRefreshToken = setCookies.some((cookie) =>
    /^refreshToken=/i.test(cookie.trim()),
  )

  const result = [...setCookies]
  if (!hasAccessToken) {
    result.push(
      "accessToken=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict",
    )
  }
  if (!hasRefreshToken) {
    result.push(
      "refreshToken=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict",
      "refreshToken=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Strict",
    )
  }
  return result
}

function withCookies(response: Response, setCookies: string[]): Response {
  for (const cookie of setCookies) {
    response.headers.append("set-cookie", cookie)
  }
  return response
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname, search } = context.url

  if (isAssetPath(pathname)) {
    context.locals.user = null
    context.locals.isLoggedIn = false
    return next()
  }

  const needsSession =
    matchesPrefix(pathname, PROTECTED_PREFIXES) ||
    matchesPrefix(pathname, AUTH_PREFIXES)

  let user = null
  let setCookies: string[] = []

  if (needsSession) {
    const accessToken = context.cookies.get("accessToken")?.value
    if (accessToken) user = await getUser(accessToken)

    if (!user) {
      const refreshToken = context.cookies.get("refreshToken")?.value

      if (refreshToken) {
        const result = await refreshSession(refreshToken)
        setCookies = result.setCookies.flatMap(normalizeSetCookies)
        user = result.user

        if (!result.ok) setCookies = ensureSessionCleared(setCookies)
      } else if (
        context.cookies.has("accessToken") ||
        context.cookies.has("refreshToken")
      ) {
        setCookies = clearCookieHeaders()
      }
    }
  }

  context.locals.user = user
  context.locals.isLoggedIn = user !== null

  if (matchesPrefix(pathname, PROTECTED_PREFIXES) && !user) {
    const redirect = encodeURIComponent(pathname + search)
    return withCookies(context.redirect(`/login?redirect=${redirect}`), setCookies)
  }

  if (matchesPrefix(pathname, AUTH_PREFIXES) && user) {
    return withCookies(context.redirect("/dashboard"), setCookies)
  }

  if (pathname.startsWith("/admin") && user?.role !== "admin") {
    return withCookies(context.redirect("/dashboard"), setCookies)
  }

  return withCookies(await next(), setCookies)
})
