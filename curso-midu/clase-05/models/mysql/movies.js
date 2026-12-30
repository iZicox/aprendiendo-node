import mysql from "mysql2/promise"

const DEFAULT_CONFIG = {
  host: "localhost",
  port: "3306",
  user: "root",
  password: "root",
  database: "moviesdb",
  allowPublicKeyRetrieval: true,
}

const connectionString = process.env.DATABASE_URL ?? DEFAULT_CONFIG

const conn = await mysql.createConnection(connectionString)

export class MovieModel {
  create =  async ({  input }) => {
    // destructurar datos
    const {
      genre: genreArr,
      title,
      year,
      duration,
      director,
      rate,
      poster,
    } = input

    // crear uuid
    const [uuidResult] = await conn.query("select uuid() uuid;")
    const [{ uuid }] = uuidResult

    try {
      // crear insert
      await conn.query(
        `insert into movies (id, title, year, duration, director, poster, rate) 
            values (uuid_to_bin(${uuid}), ?, ?, ?, ?, ?, ?)`,
        [title, year, duration, director, poster, rate],
      )

      // insertar las relaciones de los generos
      genreArr.forEach(async (ele) => {
        await conn.query(
          `insert into movie_genre (movie_id, genre_id) 
            values (uuid_to_bin(${uuid}), (select id from genre where lower(name) = ?))`,
          [ele.toLowerCase()],
        )
      })
    } catch {
      throw new Error("Error creating movie")
    }

    // pedir los datos de la pelicula insertada
    const [movies] = await conn.query(
      `SELECT title, year, director, duration, poster, rate, BIN_TO_UUID(id) id
        FROM movies
        WHERE id = UUID_TO_BIN(?);`,
      [uuid],
    )

    const [genre] = await conn.query(
      `select name 
    from genre g
    join movie_genre mg on mg.genre_id = g.id
    where bin_to_uuid(mg.movie_id) = ?`,
      [uuid],
    )

    const arr = genre.map((g) => g.name)

    return {
      ...movies[0],
      genres: arr,
    }
  }

  getAll =  () =>  {
    const [movies] = await conn.query(`select
        bin_to_uuid(id) id, title, year, director, duration, poster, rate 
        from movies`)
    return movies
  }

  getAllByGenre = ({genre}) => {
    const [movies] = await conn.query(`select
        bin_to_uuid(m.id) id, m.title, m.year, m.director, m.duration, m.poster, m.rate 
        from movies m
        join movie_genre mg on mg.movie_id = m.id
        join `)
    return movies
  }
}
