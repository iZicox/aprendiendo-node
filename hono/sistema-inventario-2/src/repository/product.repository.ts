import { DrizzleD1Database } from "drizzle-orm/d1"
import { NewProduct, ProductListOptions } from "../lib/types"
import { product, stock } from "../db/schema"
import { asc, count, eq, gt } from "drizzle-orm"
import { sumQty, toOffset, toPage } from "../lib/utils"

export class ProductRepository {
  private db: DrizzleD1Database
  constructor(db: DrizzleD1Database) {
    this.db = db
  }

  // POST /products
  async create(newProduct: NewProduct) {
    const [row] = await this.db.insert(product).values(newProduct).returning()
    return row
  }
  // GET /products?includeZeroStock=
  // filas base: una por producto con su stock total en todas las ubicaciones
  // con includeZeroStock=false solo quedan los productos con stock mayor que 0
  private rowsWithStock(includeZeroStock: boolean) {
    const query = this.db
      .select({
        id: product.id,
        sku: product.sku,
        stock: sumQty,
      })
      .from(product)
      .leftJoin(stock, eq(product.id, stock.productId))
      .groupBy(product.sku, product.id)
    return includeZeroStock ? query : query.having(gt(sumQty, 0))
  }

  async getAll(opts: ProductListOptions) {
    const [items, [{ total }]] = await this.db.batch([
      this.rowsWithStock(opts.includeZeroStock)
        .orderBy(asc(product.sku))
        .limit(opts.pageSize)
        .offset(toOffset(opts)),
      // el total cuenta solo los productos que pasan el filtro
      this.db
        .select({ total: count() })
        .from(
          this.rowsWithStock(opts.includeZeroStock).as("products_filtered"),
        ),
    ])
    return toPage(items, total, opts)
  }
  // GET /products/:id
  async getById(id: number) {
    const [row] = await this.db
      .select({
        id: product.id,
        sku: product.sku,
        stock: sumQty,
      })
      .from(product)
      .leftJoin(stock, eq(product.id, stock.productId))
      .where(eq(product.id, id))
      .groupBy(product.sku, product.id)
    return row
  }
  // GET /products/:sku
  async getBySku(sku: string) {
    const [row] = await this.db
      .select({
        id: product.id,
        sku: product.sku,
        stock: sumQty,
      })
      .from(product)
      .leftJoin(stock, eq(product.id, stock.productId))
      .where(eq(product.sku, sku))
      .groupBy(product.sku, product.id)
    return row
  }
  // DELETE /products/:id
  async deleteById(id: number) {
    return this.db.delete(product).where(eq(product.id, id)).returning()
  }
  // DELETE /products/:sku
  async deleteBySku(sku: string) {
    return this.db.delete(product).where(eq(product.sku, sku)).returning()
  }
}
