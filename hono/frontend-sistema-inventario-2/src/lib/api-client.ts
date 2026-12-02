import type { Page } from "./types"

export class ApiError extends Error {
  status: number
  data: unknown

  constructor(message: string, status: number, data: unknown) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.data = data
  }
}

function extractMessage(data: unknown, fallback: string): string {
  if (typeof data === "string" && data.trim()) return data
  if (!data || typeof data !== "object") return fallback

  const value = data as Record<string, unknown>

  if (typeof value.error === "string") {
    const details: string[] = [value.error]

    if (Array.isArray(value.missing) && value.missing.length) {
      details.push(`SKU no encontrados: ${value.missing.join(", ")}`)
    }

    if (Array.isArray(value.invalid) && value.invalid.length) {
      const invalid = value.invalid
        .map((item) => {
          if (!item || typeof item !== "object") return null
          const row = item as Record<string, unknown>
          return `${String(row.sku ?? "?")}: ${String(row.cantidad ?? "?")}`
        })
        .filter(Boolean)

      if (invalid.length) {
        details.push(`Cantidades inválidas: ${invalid.join(", ")}`)
      }
    }

    return details.join(" · ")
  }

  if (typeof value.message === "string") return value.message
  if (typeof value.messaje === "string") return value.messaje

  const zodError = value.error
  if (zodError && typeof zodError === "object") {
    const issues = (zodError as Record<string, unknown>).issues
    if (Array.isArray(issues)) {
      const messages = issues
        .map((issue) => {
          if (!issue || typeof issue !== "object") return null
          const item = issue as Record<string, unknown>
          const path = Array.isArray(item.path) ? item.path.join(".") : ""
          const message =
            typeof item.message === "string" ? item.message : "Valor inválido"
          return path ? `${path}: ${message}` : message
        })
        .filter(Boolean)

      if (messages.length) return messages.join(" · ")
    }
  }

  if (Array.isArray(value.missing) && value.missing.length) {
    return `SKU no encontrados: ${value.missing.join(", ")}`
  }

  if (Array.isArray(value.invalid) && value.invalid.length) {
    const invalid = value.invalid
      .map((item) => {
        if (!item || typeof item !== "object") return null
        const row = item as Record<string, unknown>
        return `${String(row.sku ?? "?")}: ${String(row.cantidad ?? "?")}`
      })
      .filter(Boolean)
    if (invalid.length) return `Cantidades inválidas: ${invalid.join(", ")}`
  }

  return fallback
}

let refreshPromise: Promise<boolean> | null = null

export function refreshClientSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        // Permitir otro intento en la siguiente petición.
        window.setTimeout(() => {
          refreshPromise = null
        }, 0)
      })
  }

  return refreshPromise
}

function redirectToLogin() {
  if (typeof window === "undefined") return
  if (window.location.pathname.startsWith("/login")) return

  const redirect = encodeURIComponent(
    window.location.pathname + window.location.search,
  )
  window.location.replace(`/login?redirect=${redirect}`)
}

/**
 * Fetch al proxy same-origin /api. Si el access token caducó, intenta
 * refrescar la sesión una vez y repite la petición.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(init.headers)

  if (!headers.has("Accept")) headers.set("Accept", "application/json")

  let res: Response

  try {
    res = await fetch(`/api${path}`, {
      ...init,
      credentials: "include",
      headers,
    })
  } catch {
    throw new ApiError("No se pudo conectar con el servidor.", 0, null)
  }

  const isAuthFlow =
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/register") ||
    path.startsWith("/auth/refresh") ||
    path.startsWith("/auth/logout")

  if (res.status === 401 && !isAuthFlow && !path.startsWith("/excel")) {
    if (retry) {
      const refreshed = await refreshClientSession()
      if (refreshed) return apiFetch<T>(path, init, false)
    }

    redirectToLogin()
    throw new ApiError("Tu sesión ha caducado.", 401, null)
  }

  if (res.status === 204) return undefined as T

  const contentType = res.headers.get("content-type") ?? ""
  const data: unknown = contentType.includes("application/json")
    ? await res.json().catch(() => null)
    : await res.text().catch(() => null)

  if (!res.ok) {
    throw new ApiError(
      extractMessage(data, `La petición falló (${res.status}).`),
      res.status,
      data,
    )
  }

  return data as T
}

export function apiGet<T>(path: string): Promise<T> {
  return apiFetch<T>(path)
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export function apiDelete<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: "DELETE" })
}

export function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  return apiFetch<T>(path, {
    method: "POST",
    body: formData,
  })
}

/** Recorre todas las páginas de un endpoint paginado. */
export async function fetchAllPages<T>(
  path: string,
  pageSize = 100,
): Promise<T[]> {
  const separator = path.includes("?") ? "&" : "?"
  const first = await apiGet<Page<T>>(
    `${path}${separator}page=1&pageSize=${pageSize}`,
  )

  if (first.totalPage <= 1) return first.items

  const rest = await Promise.all(
    Array.from({ length: first.totalPage - 1 }, (_, index) =>
      apiGet<Page<T>>(
        `${path}${separator}page=${index + 2}&pageSize=${pageSize}`,
      ),
    ),
  )

  return [first, ...rest].flatMap((page) => page.items)
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return "Ocurrió un error inesperado."
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}
