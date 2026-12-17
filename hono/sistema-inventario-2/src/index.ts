import { Hono } from "hono"
import { AppEnv } from "./lib/types"
import { authRoute } from "./route/auth.route"
import { errorHandler } from "./lib/errors"
import { locationRoute } from "./route/location.route"
import { movementTypeRoute } from "./route/movementType.route"
import { stockRoute } from "./route/stock.route"
import { productRoute } from "./route/product.route"
import { movementRoute } from "./route/movement.route"
import { cors } from "hono/cors"
import { excelRoute } from "./route/excel.route"
import { wordpressStockRoute } from "./route/wordpress.route"

const app = new Hono<AppEnv>()
  .use(
    cors({
      origin: (origin) => origin,
      credentials: true,
      allowMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization"],
    }),
  )
  .basePath("/api")
  .route("/auth", authRoute)
  .route("/locations", locationRoute)
  .route("/movement-type", movementTypeRoute)
  .route("/stock", stockRoute)
  .route("/products", productRoute)
  .route("/movements", movementRoute)
  .route("/excel", excelRoute)
  .route("/wordpress/stock", wordpressStockRoute)

  .onError(errorHandler)
  .notFound((c) => c.json({ error: "Ruta no encontrada" }, 404))

export default app
