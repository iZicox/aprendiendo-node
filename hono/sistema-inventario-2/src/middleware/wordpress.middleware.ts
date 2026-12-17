import { createFactory } from "hono/factory"
import { AppEnv } from "../lib/types"

const factory = createFactory<AppEnv>()
export const wordpressMiddleware = factory.createMiddleware(async (c, next) => {
  const enc = new TextEncoder()

  const header = c.req.header("Authorization") || ""

  if (!header.startsWith("Bearer ")) {
    return c.json({ error: "No autorizado" }, 401)
  }
  const recibido = enc.encode(header.slice(7))
  const esperado = enc.encode(c.env.WP_TOKEN)

  const ok =
    recibido.byteLength === esperado.byteLength &&
    crypto.subtle.timingSafeEqual(recibido, esperado)

  if (!ok) return c.json({ error: "No autorizado" }, 401)

  await next()
})
