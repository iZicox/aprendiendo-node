import { Hono } from "hono"
import * as excelController from "../controller/excel.controller"
import { AppEnv } from "../lib/types"

export const excelRoute = new Hono<AppEnv>().post(
  "/",
  ...excelController.process,
)
