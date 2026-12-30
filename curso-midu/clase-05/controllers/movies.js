import { validateMovie, validatePartialMovie } from "../schemas/movies.js"

export class MovieController {
  constructor({ movieModel }) {
    this.movieModel = movieModel
  }
  create = async (req, res) => {
    const result = validateMovie(req.body)

    if (!result.success) {
      return res.status(400).json({ error: JSON.parse(result.error.message) })
    }

    const newMovie = await this.movieModel.create({ input: result.data })

    if (newMovie) {
      return res.status(201).json(newMovie)
    }

    return res.status(400).json({ error: "Error al crear" })
  }
  getAll = async (req, res) => {
    const { genre } = req.query
    const movies = await this.movieModel.getAll({ genre })
    return res.json(movies)
  }

  getById = async (req, res) => {
    const { id } = req.params
    const movie = await this.movieModel.getById({ id })
    if (movie) return res.json(movie)
    return res.status(404).json({ message: "Not found" })
  }
  update = async (req, res) => {
    const result = validatePartialMovie(req.body)
    if (!result.success) {
      return res.status(400).json({ error: JSON.parse(result.error.message) })
    }
    const { id } = req.params

    const [exists] = await this.movieModel.getById({ id })

    if (!exists) return res.json({ message: "Movie not found" })

    const updated = await this.movieModel.update(
      { id },
      {
        title: result.data.title ?? exists.title,
        year: result.data.year ?? exists.year,
        director: result.data.director ?? exists.director,
        duration: result.data.duration ?? exists.duration,
        poster: result.data.poster ?? exists.poster,
        rate: result.data.rate ?? exists.rate,
        genres: result.data.genre ?? exists.genres,
      },
    )

    if (updated) {
      return res.json(updated)
    }
    return res.status(404).json({ error: "Movie not found" })
  }
  delete = async (req, res) => {
    const { id } = req.params

    const deleted = await this.movieModel.delete({ id })

    if (deleted) {
      return res.status(204).end()
    }

    return res.status(404).json({ error: "Not found" })
  }
}
