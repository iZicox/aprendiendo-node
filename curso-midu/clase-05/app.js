import express from "express"
import { moviesRouter } from "./routes/movies.js"
import { Middleware } from "./middlewares/movies.js"

const PORT = process.env.PORT ?? 1234
//const ACCEPTED_ORIGINS = ["http://localhost:5500", "http://localhost:1234"]

const app = express()

// duracion de las peticiones
app.use(Middleware.responseDuration)

// eliminar la marca de express
app.disable("x-powered-by")

// permitir leer json de entrada
app.use(express.json())

// este es el middleware manual para permitir el cors y pre flight
app.use(Middleware.manualCors)

app.use("/movies", moviesRouter)

app.listen(PORT, () => console.log(`Server listening on port:${PORT}`))
