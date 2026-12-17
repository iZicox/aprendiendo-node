import { Hono } from "hono"
import { AppEnv } from "../lib/types"
import * as stockController from "../controller/stock.controller"
import { wordpressMiddleware } from "../middleware/wordpress.middleware"

export const wordpressStockRoute = new Hono<AppEnv>()
  .use(wordpressMiddleware)
  .get("/sku/:sku", ...stockController.getProductTotalBySku)
