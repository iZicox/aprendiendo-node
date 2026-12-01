import { Hono } from "hono"
import { AppEnv } from "../lib/types"
import * as movementTypeController from "../controller/movementType.controller"
import { authMiddleware } from "../middleware/auth.middleware"
import { adminMiddleware } from "../middleware/admin.middleware"

export const movementTypeRoute = new Hono<AppEnv>()
  .use(authMiddleware)
  .post("/", adminMiddleware, ...movementTypeController.create)
  .get("/", ...movementTypeController.getAll)
  .get("/code/:code", ...movementTypeController.getByCode)
  .delete(
    "/code/:code",
    adminMiddleware,
    ...movementTypeController.deleteByCode,
  )
  .patch("/code/:code", adminMiddleware, ...movementTypeController.update)
