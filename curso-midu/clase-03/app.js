import express from "express"
import movies from "./movies.json" with { type: "json" }
import crypto from "node:crypto"
import z from "zod"

const PORT = process.env.PORT ?? 1234

const app = express()
app.disable("x-powered-by")
app.use(express.json())

const movieSchema = z.object({
  title: z.string({ required_error: "Movie title is required." }),
  year: z.number().int().min(1900).max(2024),
  director: z.string(),
  duration: z.number().int().positive(),
  rate: z.number().min(0).max(10).default(5),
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
  res.status(201).json(newMovie)
})

app.get("/movies", (req, res) => {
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
  return res.json(updateMovie)
})

app.listen(PORT, () => console.log(`Server listening on port:${PORT}`))
