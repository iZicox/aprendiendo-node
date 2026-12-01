import { Hono } from "hono"
import { AppEnv } from "../lib/types"
import * as movementController from "../controller/movement.controller"
import { authMiddleware } from "../middleware/auth.middleware"

export const movementRoute = new Hono<AppEnv>()
  .use(authMiddleware)
  .get("/", ...movementController.getAll)
  .get("/summary-type", ...movementController.summaryByType)
  .get("/transfers/:transferId", ...movementController.getByTransferId)
  .get("/:id", ...movementController.getById)
  .post("/", ...movementController.create)
  .post("/transfers", ...movementController.createTransfer)
