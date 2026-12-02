import { API_URL } from "astro:env/server"
import { env } from "cloudflare:workers"

const FALLBACK = "https://sistema-inventario-2.lifud-iberia.workers.dev"

let loggedUrl = ""

function runtimeApiUrl() {
  if (import.meta.env.DEV) return ""

  try {
    const value = (env as { API_URL?: string }).API_URL
    return typeof value === "string" ? value.trim() : ""
  } catch {
    return ""
  }
}

/**
 * En local manda .env. En el Worker manda API_URL de wrangler.jsonc.
 */
export function getApiBaseUrl(): string {
  const fromRuntime = runtimeApiUrl()
  const base = (fromRuntime || API_URL || FALLBACK).replace(/\/+$/, "")

  if (loggedUrl !== base) {
    loggedUrl = base
    const port = new URL(base).port || (base.startsWith("https:") ? "443" : "80")
    const source = fromRuntime
      ? "wrangler.jsonc"
      : API_URL
        ? "variable API_URL"
        : "fallback de src/lib/api-url.ts"

    console.log(`[api] usando ${base} (puerto ${port}, origen: ${source})`)
  }

  return base
}
