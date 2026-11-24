import { createFactory } from "hono/factory"
import { AppEnv } from "../lib/types"
import { drizzle } from "drizzle-orm/d1"
import { MovementRepository } from "../repository/movement.repository"
import { ProductRepository } from "../repository/product.repository"
import { exitExcelProcessQuery } from "../schema/globalSchemeZod"
import { zValidator } from "@hono/zod-validator"

const factory = createFactory<AppEnv>()
const makeService = (d1: D1Database) => {
  const db = drizzle(d1)
  const productRepo = new ProductRepository(db)
  return {
    movementRepo: new MovementRepository(db, productRepo),
  }
}

type ProcessError = {
  error: string
}

function isFile(value: unknown): value is File {
  return value instanceof File
}

export const process = factory.createHandlers(
  zValidator("query", exitExcelProcessQuery),
  async (c) => {
    const { note } = c.req.valid("query")
    // revisar que tenga el archivo
    const contentType = c.req.header("content-type") ?? ""
    // verificar el header
    if (!contentType.includes("multipart/form-data")) {
      // lanzar error
      return c.json<ProcessError>(
        { error: "Content-Type debe ser multipart/form-data" },
        400,
      )
    }

    // recuperar el archivo
    let form: Record<string, string | File | (string | File)[]>
    try {
      form = await c.req.parseBody({ all: true })
    } catch {
      return c.json<ProcessError>({ error: "No se pudo leer el FormData" }, 400)
    }

    const field = form.file
    const file = Array.isArray(field) ? field.find(isFile) : field

    if (!isFile(file)) {
      return c.json<ProcessError>({ error: "Falta el campo file" }, 400)
    }

    const name = file.name.toLowerCase()
    if (!name.endsWith(".xlsx") && !name.endsWith(".xlsm")) {
      return c.json<ProcessError>(
        { error: "Solo se acepta .xlsx o .xlsm" },
        400,
      )
    }

    if (file.size === 0) {
      return c.json<ProcessError>({ error: "Archivo vacío" }, 400)
    }

    if (file.size > 10 * 1024 * 1024) {
      return c.json<ProcessError>({ error: "Máximo 10 MB" }, 413)
    }

    const buffer = await file.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    if (bytes.byteLength < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      return c.json<ProcessError>(
        { error: "El binario no es un xlsx válido" },
        400,
      )
    }

    const sheetName = c.req.query("sheet")

    try {
      const XLSX = await import("xlsx")
      const wb = XLSX.read(buffer, { type: "array", cellDates: true })

      const selected =
        sheetName !== undefined && wb.SheetNames.includes(sheetName)
          ? sheetName
          : wb.SheetNames[0]

      if (selected === undefined) {
        return c.json<ProcessError>({ error: "El libro no tiene hojas" }, 400)
      }

      const sheet = wb.Sheets[selected]
      if (sheet === undefined) {
        return c.json<ProcessError>({ error: "Hoja no encontrada" }, 400)
      }

      const matrix = XLSX.utils.sheet_to_json<
        (string | number | boolean | null)[]
      >(sheet, { header: 1, defval: null, raw: false })

      type Fila = { sku: string; cantidad: string }

      let data: Fila[] = matrix.slice(28).flatMap((row) => {
        const sku = row[0]
        const cantidad = row[15]
        if (sku == null || String(sku).trim() === "") return []
        return [
          {
            sku: String(sku).trim(),
            cantidad: cantidad == null ? "" : String(cantidad).trim(),
          },
        ]
      })

      data = [...data].slice(1).filter((ele) => ele.sku !== "TRANSPORTE")
      // hasta aqui ya se proceso el excel y se genero un array para hacer los movimientos
      const invalid: { sku: string; cantidad: string }[] = []
      const lines: { sku: string; cantidad: number }[] = []

      for (const ele of data) {
        const cantidad = Number(ele.cantidad.replace(",", "."))
        if (!Number.isInteger(cantidad) || cantidad <= 0) {
          invalid.push({ sku: ele.sku, cantidad: ele.cantidad })
          continue
        }
        lines.push({ sku: ele.sku, cantidad })
      }
      // salir si hay datos invalidos
      if (invalid.length > 0) {
        return c.json({ error: "Cantidades inválidas", invalid }, 422)
      }
      // salir si no hay ni una linea buena
      if (lines.length === 0) {
        return c.json<ProcessError>({ error: "El Excel no tiene líneas" }, 422)
      }
      // procesar las lineas
      const validNote = note ?? ""
      const result = await makeService(c.env.DB).movementRepo.bulkExitMovement(
        lines,
        validNote,
      )
      // lanzar error si el resultado devuelve un error
      if (!result.ok) {
        return c.json(
          { error: "SKU no encontrado", missing: result.missing },
          422,
        )
      }

      return c.json(result)
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Error al leer el Excel"
      const status = message.includes("stock insuficiente") ? 409 : 422
      return c.json<ProcessError>({ error: message }, status)
    }
  },
)
