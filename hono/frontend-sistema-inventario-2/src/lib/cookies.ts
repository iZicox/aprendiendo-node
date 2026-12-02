export interface ParsedSetCookie {
  name: string
  value: string
  path?: string
  maxAge?: number
  expires?: Date
  httpOnly?: boolean
  secure?: boolean
  sameSite?: string
}

/**
 * En Node/Workers modernos existe Headers.getSetCookie(). Si no está,
 * separamos el header combinado con cuidado: solo cortamos en una coma
 * seguida de otro par `nombre=`, para no romper fechas como
 * `Expires=Wed, 21 Oct 2015 07:28:00 GMT`.
 */
export function readSetCookies(headers: Headers): string[] {
  const withGetSetCookie = headers as Headers & {
    getSetCookie?: () => string[]
  }

  if (typeof withGetSetCookie.getSetCookie === "function") {
    return withGetSetCookie.getSetCookie()
  }

  const raw = headers.get("set-cookie")
  if (!raw) return []

  return raw
    .split(/,(?=\s*[A-Za-z0-9!#$%&'*+\-.^_`|~]+=)/)
    .map((cookie) => cookie.trim())
    .filter(Boolean)
}

export function getSetCookieValue(
  setCookies: string[],
  name: string,
): string | null {
  for (const header of setCookies) {
    const parsed = parseSetCookie(header)
    if (parsed?.name === name) return parsed.value
  }
  return null
}

export function parseSetCookie(header: string): ParsedSetCookie | null {
  const parts = header.split(";")
  const pair = parts.shift()?.trim()
  if (!pair) return null

  const separator = pair.indexOf("=")
  if (separator < 0) return null

  const name = pair.slice(0, separator).trim()
  const value = pair.slice(separator + 1).trim()
  if (!name) return null

  const cookie: ParsedSetCookie = { name, value }

  for (const part of parts) {
    const attr = part.trim()
    if (!attr) continue

    const eq = attr.indexOf("=")
    const key = (eq < 0 ? attr : attr.slice(0, eq)).trim().toLowerCase()
    const attrValue = eq < 0 ? "" : attr.slice(eq + 1).trim()

    switch (key) {
      case "path":
        cookie.path = attrValue || "/"
        break
      case "max-age": {
        const maxAge = Number(attrValue)
        if (Number.isFinite(maxAge)) cookie.maxAge = maxAge
        break
      }
      case "expires": {
        const expires = new Date(attrValue)
        if (!Number.isNaN(expires.getTime())) cookie.expires = expires
        break
      }
      case "httponly":
        cookie.httpOnly = true
        break
      case "secure":
        cookie.secure = true
        break
      case "samesite":
        cookie.sameSite = attrValue.toLowerCase()
        break
    }
  }

  return cookie
}
