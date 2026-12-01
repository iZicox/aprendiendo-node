import { Hono } from "hono"
import * as excelController from "../controller/excel.controller"
import { AppEnv } from "../lib/types"
import { authMiddleware } from "../middleware/auth.middleware"

export const excelRoute = new Hono<AppEnv>()
  .use(authMiddleware)
  .post("/", ...excelController.process)
