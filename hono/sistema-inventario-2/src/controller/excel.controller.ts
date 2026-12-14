import { createFactory } from "hono/factory"
import * as XLSX from "xlsx"
import { AppEnv } from "../lib/types"
import { drizzle } from "drizzle-orm/d1"
import { MovementRepository } from "../repository/movement.repository"
import { ProductRepository } from "../repository/product.repository"
import { stock } from "../db/schema"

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
  file?: string
  invalid?: { sku: string; cantidad: string }[]
  missing?: string[]
}

type ExitLine = { sku: string; cantidad: number }

type FileResult =
  | { ok: true; count: number }
  | { ok: false; status: 400 | 409 | 413 | 422; body: ProcessError }

function isFile(value: unknown): value is File {
  return value instanceof File
}

function filesFrom(value: unknown): File[] {
  if (Array.isArray(value)) return value.filter(isFile)
  return isFile(value) ? [value] : []
}

function fail(
  file: File,
  many: boolean,
  status: 400 | 409 | 413 | 422,
  error: string,
  extra: Omit<ProcessError, "error" | "file"> = {},
): FileResult {
  return {
    ok: false,
    status,
    body: {
      error: many ? `${file.name}: ${error}` : error,
      file: file.name,
      ...extra,
    },
  }
}

async function processFile(
  file: File,
  sheetName: string | undefined,
  service: ReturnType<typeof makeService>,
  many: boolean,
): Promise<FileResult> {
  const name = file.name.toLowerCase()
  if (!name.endsWith(".xlsx") && !name.endsWith(".xlsm")) {
    return fail(file, many, 400, "Solo se acepta .xlsx o .xlsm")
  }

  if (file.size === 0) {
    return fail(file, many, 400, "Archivo vacío")
  }

  if (file.size > 10 * 1024 * 1024) {
    return fail(file, many, 413, "Máximo 10 MB")
  }

  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  if (bytes.byteLength < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    return fail(file, many, 400, "El binario no es un xlsx válido")
  }

  try {
    const XLSX = await import("xlsx")
    const wb = XLSX.read(buffer, { type: "array", cellDates: true })

    const selected =
      sheetName !== undefined && wb.SheetNames.includes(sheetName)
        ? sheetName
        : wb.SheetNames[0]

    if (selected === undefined) {
      return fail(file, many, 400, "El libro no tiene hojas")
    }

    const sheet = wb.Sheets[selected]
    if (sheet === undefined) {
      return fail(file, many, 400, "Hoja no encontrada")
    }

    const matrix = XLSX.utils.sheet_to_json<
      (string | number | boolean | null)[]
    >(sheet, { header: 1, defval: null, raw: false })

    type Fila = { sku: string; cantidad: string }

    const note = String(matrix[15]?.[2] ?? "").trim()
    if (!note) {
      return fail(file, many, 422, "El Excel no tiene código de albarán")
    }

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

    const invalid: { sku: string; cantidad: string }[] = []
    const lines: ExitLine[] = []

    for (const ele of data) {
      const cantidad = Number(ele.cantidad.replace(",", "."))
      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        invalid.push({ sku: ele.sku, cantidad: ele.cantidad })
        continue
      }
      lines.push({ sku: ele.sku, cantidad })
    }

    if (invalid.length > 0) {
      return fail(file, many, 422, "Cantidades inválidas", { invalid })
    }

    if (lines.length === 0) {
      return fail(file, many, 422, "El Excel no tiene líneas")
    }

    const result = await service.movementRepo.bulkExitMovement(lines, note)
    if (!result.ok) {
      return fail(file, many, 422, "SKU no encontrado", {
        missing: result.missing,
      })
    }

    return { ok: true, count: result.count }
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Error al leer el Excel"
    const status = message.includes("stock insuficiente") ? 409 : 422
    return fail(file, many, status, message)
  }
}

export const process = factory.createHandlers(async (c) => {
  const contentType = c.req.header("content-type") ?? ""
  if (!contentType.includes("multipart/form-data")) {
    return c.json<ProcessError>(
      { error: "Content-Type debe ser multipart/form-data" },
      400,
    )
  }

  let form: Record<string, string | File | (string | File)[]>
  try {
    form = await c.req.parseBody({ all: true })
  } catch {
    return c.json<ProcessError>({ error: "No se pudo leer el FormData" }, 400)
  }

  // input multiple: mismo nombre repetido, o el name="file[]" del formulario
  const files = filesFrom(form.file)
  const selected = files.length > 0 ? files : filesFrom(form["file[]"])

  if (selected.length === 0) {
    return c.json<ProcessError>({ error: "Falta el campo file" }, 400)
  }

  const sheetName = c.req.query("sheet")
  const service = makeService(c.env.DB)
  const many = selected.length > 1
  let count = 0

  for (const file of selected) {
    const outcome = await processFile(file, sheetName, service, many)
    if (!outcome.ok) {
      return c.json(outcome.body, outcome.status)
    }
    count += outcome.count
  }

  return c.json({ ok: true as const, count, files: selected.length })
})

export const generateImportFormat = factory.createHandlers(async (c) => {
  const rows = [{ sku: "prueba", stock: 1 }]

  const ws = XLSX.utils.json_to_sheet(rows)
  XLSX.utils.sheet_add_aoa(ws, [["sku", "stock"]], { origin: "A1" })

  const csv = XLSX.utils.sheet_to_csv(ws, { FS: ";" })

  return c.body("\uFEFF" + csv, 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="formato_importacion.csv"',
    "Cache-Control": "no-store",
  })
})

type StockLine = { sku: string; stock: number }

const WAREHOUSE_ID = 1

async function processCsvFile(
  file: File,
  service: ReturnType<typeof makeService>,
  many: boolean,
): Promise<FileResult> {
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return fail(file, many, 400, "Solo se acepta .csv")
  }
  if (file.size === 0) return fail(file, many, 400, "Archivo vacío")
  if (file.size > 10 * 1024 * 1024) return fail(file, many, 413, "Máximo 10 MB")

  try {
    const text = (await file.text()).replace(/^\uFEFF/, "")
    const wb = XLSX.read(text, { type: "string", FS: ";", raw: true })

    const sheet = wb.Sheets[wb.SheetNames[0] ?? ""]
    if (sheet === undefined) return fail(file, many, 400, "CSV sin datos")

    const matrix = XLSX.utils.sheet_to_json<(string | null)[]>(sheet, {
      header: 1,
      defval: null,
      raw: false, // todo como texto: no se pierden ceros en SKUs tipo 00123
    })

    const header = (matrix[0] ?? []).map((h) =>
      String(h ?? "")
        .trim()
        .toLowerCase(),
    )
    const iSku = header.indexOf("sku")
    const iStock = header.indexOf("stock")
    if (iSku === -1 || iStock === -1) {
      return fail(file, many, 400, "Cabecera inválida, debe ser: sku;stock")
    }

    const invalid: { sku: string; cantidad: string }[] = []
    const bySku = new Map<string, number>() // SKU repetido: gana la última fila

    for (const row of matrix.slice(1)) {
      const sku = String(row[iSku] ?? "").trim()
      const raw = String(row[iStock] ?? "").trim()
      if (!sku && !raw) continue // línea vacía

      const stock = Number(raw.replace(",", "."))
      if (!sku || raw === "" || !Number.isInteger(stock) || stock < 0) {
        invalid.push({ sku, cantidad: raw })
        continue
      }
      bySku.set(sku, stock)
    }

    if (invalid.length > 0) {
      return fail(file, many, 422, "Filas inválidas", { invalid })
    }

    const lines: StockLine[] = [...bySku].map(([sku, stock]) => ({
      sku,
      stock,
    }))
    if (lines.length === 0)
      return fail(file, many, 422, "El CSV no tiene líneas")

    const result = await service.movementRepo.importStock(
      lines.map((l) => ({ sku: l.sku, quantity: l.stock })),
      WAREHOUSE_ID,
      `Importación CSV: ${file.name}`,
    )

    return { ok: true, count: result.count }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error al leer el CSV"
    return fail(file, many, 422, message)
  }
}

export const importCsv = factory.createHandlers(async (c) => {
  // update stock set quantity = 0 where location_id = 1
  await drizzle(c.env.DB).update(stock).set({ quantity: 0 })

  const contentType = c.req.header("content-type") ?? ""
  if (!contentType.includes("multipart/form-data")) {
    return c.json<ProcessError>(
      { error: "Content-Type debe ser multipart/form-data" },
      400,
    )
  }

  let form: Record<string, string | File | (string | File)[]>
  try {
    form = await c.req.parseBody({ all: true })
  } catch {
    return c.json<ProcessError>({ error: "No se pudo leer el FormData" }, 400)
  }

  const files = filesFrom(form.file)
  const selected = files.length > 0 ? files : filesFrom(form["file[]"])

  if (selected.length === 0) {
    return c.json<ProcessError>({ error: "Falta el campo file" }, 400)
  }

  const service = makeService(c.env.DB)
  const many = selected.length > 1
  let count = 0

  for (const file of selected) {
    const outcome = await processCsvFile(file, service, many)
    if (!outcome.ok) return c.json(outcome.body, outcome.status)
    count += outcome.count
  }

  return c.json({ ok: true as const, count, files: selected.length })
})

// Formato de formato-decada.xlsx: fila 1 título, fila 2 cabecera, datos desde la fila 3
const EXCEL_FIRST_DATA_ROW = 2 // índice base 0 de la primera fila de datos
const EXCEL_SKU_COL = 0 // columna A: código de artículo
const EXCEL_DESC_COL = 1 // columna B: nombre del artículo (descripción)
const EXCEL_QTY_COL = 3 // columna D: cantidad
const EXCEL_WAREHOUSE_ID = 1 // ALMACEN-1 en seed.sql

export const importExcell = factory.createHandlers(async (c) => {
  const contentType = c.req.header("content-type") ?? ""
  if (!contentType.includes("multipart/form-data")) {
    return c.json<ProcessError>(
      { error: "Content-Type debe ser multipart/form-data" },
      400,
    )
  }

  let form: Record<string, string | File | (string | File)[]>
  try {
    form = await c.req.parseBody({ all: true })
  } catch {
    return c.json<ProcessError>({ error: "No se pudo leer el FormData" }, 400)
  }

  const files = filesFrom(form.file)
  const selected = files.length > 0 ? files : filesFrom(form["file[]"])

  if (selected.length === 0) {
    return c.json<ProcessError>({ error: "Falta el campo file" }, 400)
  }
  if (selected.length > 1) {
    return c.json<ProcessError>({ error: "Envía un solo Excel" }, 400)
  }

  // validaciones antes de tocar la base: un archivo malo no pone el stock a cero
  const file = selected[0]
  const name = file.name.toLowerCase()
  if (!name.endsWith(".xlsx") && !name.endsWith(".xlsm")) {
    return c.json<ProcessError>(
      { error: "Solo se acepta .xlsx o .xlsm", file: file.name },
      400,
    )
  }
  if (file.size === 0) {
    return c.json<ProcessError>(
      { error: "Archivo vacío", file: file.name },
      400,
    )
  }
  if (file.size > 10 * 1024 * 1024) {
    return c.json<ProcessError>(
      { error: "Máximo 10 MB", file: file.name },
      413,
    )
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes.byteLength < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    return c.json<ProcessError>(
      { error: "El binario no es un xlsx válido", file: file.name },
      400,
    )
  }

  let matrix: (string | number | boolean | null)[][]
  try {
    const wb = XLSX.read(bytes, { type: "array" })
    const sheet = wb.Sheets[wb.SheetNames[0] ?? ""] // primera hoja
    if (sheet === undefined) {
      return c.json<ProcessError>(
        { error: "El Excel no tiene hojas", file: file.name },
        400,
      )
    }
    // blankrows:false: las filas vacías no cuentan, así que "fila 3" es la 3.ª con contenido
    matrix = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(
      sheet,
      { header: 1, defval: null, blankrows: false },
    )
  } catch {
    return c.json<ProcessError>(
      { error: "No se pudo leer el Excel", file: file.name },
      422,
    )
  }

  const invalid: { sku: string; cantidad: string }[] = []
  const lines: { sku: string; quantity: number; descripcion: string | null }[] =
    []

  for (const row of matrix.slice(EXCEL_FIRST_DATA_ROW)) {
    const rawSku = row[EXCEL_SKU_COL]
    const sku = rawSku == null ? "" : String(rawSku).trim()
    if (sku === "") continue // fila vacía o sin código

    const rawDesc = row[EXCEL_DESC_COL]
    const descripcion =
      rawDesc == null ? null : String(rawDesc).trim() || null

    const rawQty = row[EXCEL_QTY_COL]
    const texto = rawQty == null ? "" : String(rawQty).trim()
    if (texto === "") continue // sin cantidad: nada que cargar

    const quantity = Number(texto.replace(",", "."))
    if (Number.isNaN(quantity) || !Number.isInteger(quantity)) {
      invalid.push({ sku, cantidad: texto })
      continue
    }
    if (quantity <= 0) continue // stock en negativo o cero: se descarta

    lines.push({ sku, quantity, descripcion })
  }

  if (invalid.length > 0) {
    return c.json<ProcessError>(
      { error: "Cantidades inválidas", file: file.name, invalid },
      422,
    )
  }
  if (lines.length === 0) {
    return c.json<ProcessError>(
      { error: "El Excel no tiene líneas con stock positivo", file: file.name },
      422,
    )
  }

  const service = makeService(c.env.DB)
  const result = await service.movementRepo.importStock(
    lines,
    EXCEL_WAREHOUSE_ID,
    `Importación Excel: ${file.name}`,
    { resetLocation: true }, // pone a 0 el almacén 1 y carga el Excel, en un solo batch
  )

  return c.json({
    ok: true as const,
    count: result.count,
    created: result.created,
    files: 1,
  })
})
