import { Hono } from "hono"
import { AppEnv } from "../lib/types"
import * as productController from "../controller/product.controller"
import { authMiddleware } from "../middleware/auth.middleware"
import { adminMiddleware } from "../middleware/admin.middleware"

export const productRoute = new Hono<AppEnv>()
  .use(authMiddleware)
  .post("/", adminMiddleware, ...productController.create)
  .get("/", ...productController.getAll)
  .get("/:id", ...productController.getById)
  .get("/sku/:sku", ...productController.getBySku)
  .delete("/:id", adminMiddleware, ...productController.deleteById)
