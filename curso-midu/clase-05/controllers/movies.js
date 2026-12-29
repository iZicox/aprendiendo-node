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
    const movies = await this.movieModel.getAll()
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
    const updated = await this.movieModel.update({ id, input: result.data })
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
