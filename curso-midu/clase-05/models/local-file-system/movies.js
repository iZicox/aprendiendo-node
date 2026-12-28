import { readJson, writeJson } from "../../utils.js"
import crypto from "crypto"

const movies = readJson("./movies.json")

export class MovieModel {
  static async create({ input }) {
    const newMovie = {
      id: crypto.randomUUID(),
      ...input,
    }
    movies.push(newMovie)
    writeJson("./movies.json", movies)
    return newMovie
  }

  static async getAll({ genre }) {
    if (genre) {
      const filteredMovies = movies.filter((movie) =>
        movie.genre.some((g) => g.toLowerCase() === genre.toLowerCase()),
      )
      return filteredMovies
    }
    return movies
  }

  static async getById({ id }) {
    const movie = movies.find((e) => e.id === id)
    return movie
  }

  static async update({ id, input }) {
    const movieIndex = movies.findIndex((e) => e.id === id)
    if (movieIndex === -1) {
      return false
    }
    const updateMovie = { ...movies[movieIndex], ...input }
    movies[movieIndex] = updateMovie
    writeJson("./movies.json", movies)
    return updateMovie
  }

  static async delete({ id }) {
    const movieIndex = movies.findIndex((e) => e.id === id)
    if (movieIndex === -1) {
      return false
    }
    movies.splice(movieIndex, 1)
    writeJson("./movies.js", movies)
    return true
  }
}
