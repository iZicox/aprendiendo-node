import express from "express"
import movies from "./movies.json" with { type: "json" }
import crypto from "node:crypto"
import z from "zod"
import fs from "fs"

const PORT = process.env.PORT ?? 1234
const ACCEPTED_ORIGINS = ["http://localhost:5500", "http://localhost:1234"]

const app = express()

// middleware duracion de la peticion
app.use((req, res, next) => {
  const antes = Date.now()

  res.on("finish", () => {
    const diferencia = Date.now() - antes
    console.log("Duracion peticion:", diferencia, "ms")
    console.log("---------------------------------------------")
  })

  next()
})

// quitar marca de express
app.disable("x-powered-by")

// middleware para leer json de entrada
app.use(express.json())

// este es el middleware manual para permitir el cors y pre flight
app.use((req, res, next) => {
  // origenes autorizados para acceder a las peticiiones
  res.header("Access-Control-Allow-Origin", "http://localhost:5500")
  // metodos permitidos al hacer pre flight
  res.header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE")
  // permitir enviar un content type
  res.header("Access-Control-Allow-Headers", "Content-Type")

  // ver el origen
  const origin = req.header("origin")
  console.log("origen de la peticion:", origin ?? "No existe")
  console.log("Metodo:", req.method, req.url)

  // comprobacion si es pre flight para devolverle los metodos permitidos
  if (req.method === "OPTIONS") {
    return res.status(204).end()
  }

  // si no es preflight sino la peticion real seguir a la siguiente funcion
  next()
})

const movieSchema = z.object({
  title: z.string({ required_error: "Movie title is required." }),
  year: z.number().int().min(1900).max(2024),
  director: z.string(),
  duration: z.number().int().positive(),
  rate: z.number().min(0).max(10),
  poster: z.string().url({ message: "Poster must be a valid URL" }),
  genre: z.array(
    z.enum([
      "Action",
      "Adventure",
      "Comedy",
      "Drama",
      "Fantasy",
      "Horror",
      "Thriller",
      "Sci-Fi",
      "Crime",
    ]),
  ),
})

function validateMovie(input) {
  return movieSchema.safeParse(input)
}

function validatePartialMovie(input) {
  return movieSchema.partial().safeParse(input)
}

app.post("/movie", (req, res) => {
  const result = validateMovie(req.body)
  if (!result.success) {
    return res.status(400).json({ error: JSON.parse(result.error.message) })
  }
  const { title, genre, year, director, duration, rate, poster } = req.body
  const newMovie = {
    id: crypto.randomUUID(),
    ...result.data,
  }
  movies.push(newMovie)
  const buffer = Buffer.from(JSON.stringify(movies), "utf-8")
  fs.writeFileSync("./movies.json", buffer, "utf-8")
  res.status(201).json(newMovie)
})

app.get("/movies", (req, res) => {
  res.header("Access-Control-Allow-Origin", "*")
  const { genre } = req.query
  if (genre) {
    const filteredMovies = movies.filter((movie) =>
      movie.genre.some((g) => g.toLowerCase() === genre.toLowerCase()),
    )
    return res.json(filteredMovies)
  }
  res.json(movies)
})

app.get("/movies/:id", (req, res) => {
  const { id } = req.params
  const movie = movies.find((e) => e.id === id)
  if (movie) return res.json(movie)
  res.status(404).json({ message: "Not found" })
})

app.patch("/movies/:id", (req, res) => {
  const result = validatePartialMovie(req.body)
  console.log(result)
  if (!result.success) {
    return res.status(400).json({ error: JSON.parse(result.error.message) })
  }
  const { id } = req.params
  const movieIndex = movies.findIndex((e) => e.id === id)
  if (movieIndex === -1) {
    return res.status(404).json({ message: "Not found" })
  }
  const updateMovie = { ...movies[movieIndex], ...result.data }
  movies[movieIndex] = updateMovie
  const buffer = Buffer.from(JSON.stringify(movies), "utf-8")
  fs.writeFileSync("./movies.json", buffer, "utf-8")
  return res.json(updateMovie)
})

app.delete("/movies/:id", (req, res) => {
  const { id } = req.params
  const movieIndex = movies.findIndex((e) => e.id === id)
  if (movieIndex === -1) {
    return res.status(404).json({ message: "Not found" })
  }
  movies.splice(movieIndex, 1)
  const buffer = Buffer.from(JSON.stringify(movies), "utf-8")
  fs.writeFileSync("./movies.json", buffer, "utf-8")
  return res.status(204)
})

// Esta es la forma manual de gestionar el Cors pre flight
// cuando el navegador haga una peticion options para preguntar los metodos autorizados y origenes
// le enviamos esto para poder hacer la peticion real
app.options("/movies", (req, res) => {
  const origin = req.header("origin")
  if (ACCEPTED_ORIGINS.includes(origin) || !origin) {
    res.header("Access-Control-Allow-Origin", origin)
    res.header("Access-Controll-Allow-Method", "GET, POST, PUT, PATCH, DELETE")
  }
  res.send(200)
})

app.listen(PORT, () => console.log(`Server listening on port:${PORT}`))
