import { MovieModel } from "../models/local-file-system/movies.js"
import { validateMovie, validatePartialMovie } from "../schemas/movies.js"

export class MovieController {
  static async create(req, res) {
    const result = validateMovie(req.body)
    if (!result.success) {
      return res.status(400).json({ error: JSON.parse(result.error.message) })
    }
    const input = req.body
    const newMovie = await MovieModel.create({ input })
    if (newMovie) {
      return res.status(201).json(newMovie)
    }
    return res.status(400).json({ error: "Error al crear" })
  }
  static async getAll(req, res) {
    const { genre } = req.query
    const movies = await MovieModel.getAll({ genre })
    return res.json(movies)
  }

  static async getById(req, res) {
    const { id } = req.params
    const movie = await MovieModel.getById({ id })
    if (movie) return res.json(movie)
    return res.status(404).json({ message: "Not found" })
  }
  static async update(req, res) {
    const result = validatePartialMovie(req.body)
    if (!result.success) {
      return res.status(400).json({ error: JSON.parse(result.error.message) })
    }
    const { id } = req.params
    const updated = await MovieModel.update({ id, input: result.data })
    if (updated) {
      return res.json(updated)
    }
    return res.status(404).json({ error: "Movie not found" })
  }
  static async delete(req, res) {
    const { id } = req.params

    const deleted = await MovieModel.delete({ id })

    if (deleted) {
      return res.status(204).end()
    }

    return res.status(404).json({ error: "Not found" })
  }
}
