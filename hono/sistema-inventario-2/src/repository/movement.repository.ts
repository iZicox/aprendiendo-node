import { DrizzleD1Database } from "drizzle-orm/d1"
import { MovementFilters, Pagination } from "../lib/types"
import { and, asc, count, desc, eq, gte, inArray, lt, sql } from "drizzle-orm"
import { location, movement, movementType, product, stock } from "../db/schema"
import { formatMadrid, toOffset, toPage } from "../lib/utils"
import { TransferMovement } from "../schema/globalSchemeZod"
import { ProductRepository } from "./product.repository"

export class MovementRepository {
  private db: DrizzleD1Database
  private productRepo: ProductRepository
  constructor(db: DrizzleD1Database, productRepo: ProductRepository) {
    this.db = db
    this.productRepo = productRepo
  }

  movementSelect = () => {
    const result = {
      id: movement.id,
      createdAt: movement.createdAt,
      quantity: movement.quantity,
      note: movement.note,
      transferId: movement.transferId,
      operationId: movement.operationId,
      type: {
        code: sql<string>`${movementType.code}`.as("type_code"),
        name: sql<string>`${movementType.description}`.as("type_name"),
        sign: movementType.sign,
      },
      product: {
        id: sql<number>`${product.id}`.as("product_id_"),
        sku: product.sku,
      },
      location: {
        id: sql<number>`${location.id}`.as("location_id_"),
        name: sql<string>`${location.code}`.as("location_code"),
      },
    }
    return result
  }
  // POST bulk exit movement from array
  // utilizada para el procesar excel
  async bulkExitMovement(
    data: { sku: string; cantidad: number }[],
    note: string,
  ) {
    const preferredLocationId = 3
    const warehouses = await this.db
      .select({ id: location.id, code: location.code })
      .from(location)
    const warehouse =
      warehouses.find((row) => row.id === preferredLocationId) ??
      (warehouses.length === 1 ? warehouses[0] : undefined)
    if (!warehouse) {
      throw new Error("No existe la ubicación 3")
    }
    const locationId = warehouse.id

    await this.db
      .insert(movementType)
      .values({
        code: "EXIT",
        description: "Salida de mercancía (venta / envío)",
        sign: -1,
      })
      .onConflictDoNothing()

    const resolved: { productId: number; sku: string; cantidad: number }[] = []
    const missing: string[] = []

    for (const ele of data) {
      const sku = ele.sku.toUpperCase()
      const row = await this.productRepo.getBySku(sku)
      if (!row) missing.push(sku)
      else resolved.push({ productId: row.id, sku, cantidad: ele.cantidad })
    }

    if (missing.length > 0) {
      return { ok: false as const, missing }
    }

    if (resolved.length === 0) {
      return { ok: true as const, count: 0 }
    }

    const statements = resolved.flatMap((ele) => [
      this.db.insert(movement).values({
        productId: ele.productId,
        locationId,
        movementTypeCode: "EXIT",
        quantity: ele.cantidad,
        note,
      }),
      this.db
        .update(stock)
        .set({
          quantity: sql`${stock.quantity} - ${ele.cantidad}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(stock.productId, ele.productId),
            eq(stock.locationId, locationId),
          ),
        ),
    ])

    await this.db.batch(
      statements as unknown as [
        (typeof statements)[number],
        ...(typeof statements)[number][],
      ],
    )

    return { ok: true as const, count: resolved.length }
  }
  // GET /movements
  async getAll(opts: Pagination, f: MovementFilters = {}) {
    const where = and(
      f.productId ? eq(movement.productId, f.productId) : undefined,
      f.locationId ? eq(movement.locationId, f.locationId) : undefined,
      f.typeCode ? eq(movement.movementTypeCode, f.typeCode) : undefined,
      f.from ? gte(movement.createdAt, f.from) : undefined,
      f.to ? lt(movement.createdAt, f.to) : undefined,
    )
    const [items, [{ total }]] = await this.db.batch([
      this.db
        .select(this.movementSelect())
        .from(movement)
        .innerJoin(product, eq(product.id, movement.productId))
        .innerJoin(location, eq(location.id, movement.locationId))
        .innerJoin(
          movementType,
          eq(movementType.code, movement.movementTypeCode),
        )
        .where(where)
        .orderBy(desc(movement.createdAt), desc(movement.id))
        .limit(opts.pageSize)
        .offset(toOffset(opts)),
      this.db.select({ total: count() }).from(movement).where(where),
    ])
    return toPage(
      items.map((i) => ({ ...i, createdAt: formatMadrid(i.createdAt) })),
      total,
      opts,
    )
  }
  // GET /movements/:id
  async getById(id: number) {
    const [row] = await this.db
      .select(this.movementSelect())
      .from(movement)
      .innerJoin(product, eq(product.id, movement.productId))
      .innerJoin(location, eq(location.id, movement.locationId))
      .innerJoin(movementType, eq(movementType.code, movement.movementTypeCode))
      .where(eq(movement.id, id))
    if (!row) return undefined
    return { ...row, createdAt: formatMadrid(row.createdAt) }
  }

  // GET /transfers/:transferId
  async getByTransferId(transferId: string) {
    const rows = await this.db
      .select({
        id: movement.id,
        createdAt: movement.createdAt,
        sku: product.sku,
        quantity: movement.quantity,
        typeCode: movement.movementTypeCode,
        location: { id: location.id, code: location.code },
      })
      .from(movement)
      .innerJoin(product, eq(product.id, movement.productId))
      .innerJoin(location, eq(location.id, movement.locationId))
      .where(eq(movement.transferId, transferId))
      .orderBy(asc(movement.id))
    return rows.map((r) => ({ ...r, createdAt: formatMadrid(r.createdAt) }))
  }

  // GET /movements/summary?from=&to=
  async summaryByType(from: Date, to: Date) {
    return await this.db
      .select({
        code: movementType.code,
        description: movementType.description,
        count: count(),
        units: sql<number>`coalesce(sum(${movement.quantity}), 0)`,
      })
      .from(movement)
      .innerJoin(movementType, eq(movementType.code, movement.movementTypeCode))
      .where(and(gte(movement.createdAt, from), lt(movement.createdAt, to)))
      .groupBy(movementType.code, movementType.description)
      .orderBy(asc(movementType.code))
  }

  // POST /movements
  async create(
    data: {
      productId: number
      locationId: number
      typeCode: string
      quantity: number
      note?: string
    },
    sign: number,
  ) {
    const delta = data.quantity * sign
    const whereStock = and(
      eq(stock.productId, data.productId),
      eq(stock.locationId, data.locationId),
    )

    const stockQuery =
      delta < 0
        ? this.db
            .update(stock)
            .set({
              quantity: sql`${stock.quantity} + ${delta}`,
              updatedAt: new Date(),
            })
            .where(whereStock)
        : this.db
            .insert(stock)
            .values({
              productId: data.productId,
              locationId: data.locationId,
              quantity: delta,
            })
            .onConflictDoUpdate({
              target: [stock.productId, stock.locationId],
              set: {
                quantity: sql`${stock.quantity} + excluded.quantity`,
                updatedAt: new Date(),
              },
            })

    const [inserted] = await this.db.batch([
      this.db
        .insert(movement)
        .values({
          productId: data.productId,
          locationId: data.locationId,
          movementTypeCode: data.typeCode,
          quantity: data.quantity,
          note: data.note,
        })
        .returning({ id: movement.id }),
      stockQuery,
    ])

    return inserted[0]
  }

  // POST /transfers
  async createTransfer(data: TransferMovement) {
    const transferId = crypto.randomUUID()

    const [out, inn] = await this.db.batch([
      this.db
        .insert(movement)
        .values({
          productId: data.productId,
          locationId: data.fromLocationId,
          movementTypeCode: "TRANSFER_OUT",
          quantity: data.quantity,
          transferId: transferId,
          note: data.note,
        })
        .returning({ id: movement.id }),

      this.db
        .insert(movement)
        .values({
          productId: data.productId,
          locationId: data.toLocationId,
          movementTypeCode: "TRANSFER_IN",
          quantity: data.quantity,
          transferId: transferId,
          note: data.note,
        })
        .returning({ id: movement.id }),

      this.db
        .update(stock)
        .set({
          quantity: sql`${stock.quantity} - ${data.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(stock.productId, data.productId),
            eq(stock.locationId, data.fromLocationId),
          ),
        ),

      this.db
        .insert(stock)
        .values({
          productId: data.productId,
          locationId: data.toLocationId,
          quantity: data.quantity,
        })
        .onConflictDoUpdate({
          target: [stock.productId, stock.locationId],
          set: {
            quantity: sql`${stock.quantity} + excluded.quantity`,
            updatedAt: new Date(),
          },
        }),
    ])
    return { transferId, outId: out[0].id, inId: inn[0].id }
  }

  // POST import stock desde CSV o Excel (sobrescribe el stock de la ubicación)
  // resetLocation: pone a 0 el stock de esa ubicación en el MISMO batch que las cargas,
  // así un fallo deja el stock intacto en vez de a medias.
  async importStock(
    data: { sku: string; quantity: number; descripcion?: string | null }[],
    locationId: number,
    note: string,
    options: { resetLocation?: boolean } = {},
  ) {
    const chunk = <T>(arr: T[], size: number) =>
      Array.from({ length: Math.ceil(arr.length / size) }, (_, i) =>
        arr.slice(i * size, i * size + size),
      )

    const [warehouse] = await this.db
      .select({ id: location.id })
      .from(location)
      .where(eq(location.id, locationId))
    if (!warehouse) {
      throw new Error(`No existe la ubicación ${locationId}`)
    }

    await this.db
      .insert(movementType)
      .values({ code: "ENTRY", description: "Entrada de mercancía", sign: 1 })
      .onConflictDoNothing()

    // normaliza y deduplica (gana la última fila); sin SKU no hay producto que cargar
    const bySku = new Map<string, number>()
    const descBySku = new Map<string, string | null>()
    for (const ele of data) {
      const sku = ele.sku.trim().toUpperCase()
      if (sku === "") continue
      bySku.set(sku, ele.quantity)
      descBySku.set(sku, ele.descripcion?.trim() || null)
    }
    const skus = [...bySku.keys()]
    if (skus.length === 0)
      return { ok: true as const, count: 0, created: [] as string[] }

    // resuelve todos los SKUs en bloques (D1: máx. 100 parámetros por sentencia)
    const found = (
      await Promise.all(
        chunk(skus, 90).map((part) =>
          this.db
            .select({ id: product.id, sku: product.sku })
            .from(product)
            .where(inArray(product.sku, part)),
        ),
      )
    ).flat()

    const existing = new Set(found.map((p) => p.sku.toUpperCase()))
    const missing = skus.filter((sku) => !existing.has(sku))

    // upsert: crea los SKU nuevos y actualiza la descripción de los existentes.
    // coalesce: si la fila no trae descripción (p. ej. CSV), se conserva la que ya tenía.
    // 45 filas x 2 parámetros = 90 (D1: máx. 100 por sentencia)
    const upserts = chunk(skus, 45).map((part) =>
      this.db
        .insert(product)
        .values(
          part.map((sku) => ({ sku, descripcion: descBySku.get(sku) ?? null })),
        )
        .onConflictDoUpdate({
          target: product.sku,
          set: {
            descripcion: sql`coalesce(excluded.descripcion, ${product.descripcion})`,
          },
        })
        .returning({ id: product.id, sku: product.sku }),
    )

    const upserted = await this.db.batch(
      upserts as unknown as [
        (typeof upserts)[number],
        ...(typeof upserts)[number][],
      ],
    )

    const idBySku = new Map(
      upserted.flat().map((p) => [p.sku.toUpperCase(), p.id]),
    )
    const stillMissing = skus.filter((sku) => !idBySku.has(sku))
    if (stillMissing.length > 0) {
      throw new Error(`No se pudieron crear los SKU: ${stillMissing.join(", ")}`)
    }
    const now = new Date()
    const resolved = skus.map((sku) => ({
      productId: idBySku.get(sku)!,
      quantity: bySku.get(sku)!,
    }))

    const stockStatements = chunk(resolved, 25).map((part) =>
      this.db
        .insert(stock)
        .values(
          part.map((r) => ({
            productId: r.productId,
            locationId,
            quantity: r.quantity,
          })),
        )
        .onConflictDoUpdate({
          target: [stock.productId, stock.locationId],
          set: { quantity: sql`excluded.quantity`, updatedAt: now }, // sobrescribe
        }),
    )

    const movementStatements = chunk(
      resolved.filter((r) => r.quantity > 0), // no registra movimientos de 0 unidades
      15,
    ).map((part) =>
      this.db.insert(movement).values(
        part.map((r) => ({
          productId: r.productId,
          locationId,
          movementTypeCode: "ENTRY",
          quantity: r.quantity,
          note,
        })),
      ),
    )

    const reset = options.resetLocation
      ? [
          this.db
            .update(stock)
            .set({ quantity: 0, updatedAt: now })
            .where(eq(stock.locationId, locationId)),
        ]
      : []

    const statements = [...reset, ...stockStatements, ...movementStatements]

    await this.db.batch(
      statements as unknown as [
        (typeof statements)[number],
        ...(typeof statements)[number][],
      ],
    )
    return { ok: true as const, count: resolved.length, created: missing }
  }
}
