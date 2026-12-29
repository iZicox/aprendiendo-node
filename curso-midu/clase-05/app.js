import express from "express"
import { createMovieRouter } from "./routes/movies.js"
import { Middleware } from "./middlewares/movies.js"

export const createApp = ({ movieModel }) => {
  const app = express()

  // duracion de las peticiones
  app.use(Middleware.responseDuration)

  // eliminar la marca de express
  app.disable("x-powered-by")

  // permitir leer json de entrada
  app.use(express.json())

  // este es el middleware manual para permitir el cors y pre flight
  app.use(Middleware.manualCors)

  app.use("/movies", createMovieRouter({ movieModel }))

  const PORT = process.env.PORT ?? 1234

  app.listen(PORT, () => console.log(`Server listening on port:${PORT}`))
}

//const ACCEPTED_ORIGINS = ["http://localhost:5500", "http://localhost:1234"]
