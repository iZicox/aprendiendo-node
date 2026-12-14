import { Hono } from "hono"
import * as excelController from "../controller/excel.controller"
import { AppEnv } from "../lib/types"
import { authMiddleware } from "../middleware/auth.middleware"

export const excelRoute = new Hono<AppEnv>()
  .use(authMiddleware) // antes de las rutas: un middleware solo cubre lo registrado después
  .post("/", ...excelController.process)
  .post("/import/csv", ...excelController.importCsv)
  .get("/import/format", ...excelController.generateImportFormat)
  .post("/import/xlsx", ...excelController.importExcell)
