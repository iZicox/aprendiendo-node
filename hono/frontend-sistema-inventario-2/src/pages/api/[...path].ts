import type { APIRoute } from "astro"
import { readSetCookies } from "../../lib/cookies"
import { getApiBaseUrl } from "../../lib/api-url"

export const prerender = false

const FORWARDED_HEADERS = [
  "accept",
  "authorization",
  "content-type",
  "cookie",
]

const FORWARDED_RESPONSE_HEADERS = [
  "cache-control",
  "content-disposition",
  "content-type",
  "etag",
  "last-modified",
]

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  })
}

function rewriteCookies(header: string): string[] {
  if (!/^refreshToken=/i.test(header.trim())) return [header]

  let rewritten = header
  if (/;\s*path=/i.test(rewritten)) {
    rewritten = rewritten.replace(/;\s*path=[^;]*/i, "; Path=/")
  } else {
    rewritten += "; Path=/"
  }

  // Mantener el refresh token disponible para el middleware en navegaciones
  // y limpiar la ruta antigua (/api/auth) si quedó de una versión anterior.
  return [
    rewritten,
    "refreshToken=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Strict",
  ]
}

export const ALL: APIRoute = async ({ request, url }) => {
  const target = new URL(url.pathname + url.search, getApiBaseUrl())
  const headers = new Headers()

  for (const name of FORWARDED_HEADERS) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD"
  let body: ArrayBuffer | undefined

  if (hasBody) {
    try {
      body = await request.arrayBuffer()
    } catch (error) {
      console.error("[api-proxy] No se pudo leer el cuerpo:", error)
      return jsonError("No se pudo leer el cuerpo de la petición", 400)
    }
  }

  let upstream: Response

  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
    })
  } catch (error) {
    console.error(`[api-proxy] ${request.method} ${target} falló:`, error)
    return jsonError(
      "No se pudo conectar con la API. Comprueba que el backend esté arrancado.",
      502,
    )
  }

  const responseHeaders = new Headers()

  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name)
    if (value) responseHeaders.set(name, value)
  }

  for (const cookie of readSetCookies(upstream.headers)) {
    for (const rewritten of rewriteCookies(cookie)) {
      responseHeaders.append("set-cookie", rewritten)
    }
  }

  responseHeaders.set("cache-control", "no-store")

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  })
}
