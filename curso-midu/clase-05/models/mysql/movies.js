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
  create = async ({ input }) => {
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

  getAll = async ({ genre }) => {
    let rows

    if (genre) {
      ;[rows] = await conn.query(
        `select
        bin_to_uuid(m.id) id, m.title, m.year, m.director, m.duration, m.poster, m.rate, g.id genre_id, g.name genre_name
        from movies m
        join movie_genre mg on mg.movie_id = m.id
        join genre g on g.id = mg.genre_id
        where lower(g.name) = lower(?)`,
        [genre],
      )
    } else {
      ;[rows] = await conn.query(`select
          bin_to_uuid(m.id) id, m.title, m.year, m.director, m.duration, m.poster, m.rate, g.id genre_id, g.name genre_name
          from movies m
          join movie_genre mg on mg.movie_id = m.id
          join genre g on g.id = mg.genre_id`)
    }

    const movies = new Map()

    for (const row of rows) {
      if (!movies.has(row.id)) {
        movies.set(row.id, {
          id: row.id,
          title: row.title,
          year: row.year,
          director: row.director,
          duration: row.duration,
          poster: row.poster,
          rate: row.rate,
          genres: [],
        })
      }

      if (row.genre_id !== null) {
        movies.get(row.id).genres.push({
          id: row.genre_id,
          name: row.genre_name,
        })
      }
    }
    return Array.from(movies.values())
  }

  getById = async ({ id }) => {
    const [rows] = await conn.query(
      `select
        bin_to_uuid(m.id) id, m.title, m.year, m.director, m.duration, m.poster, m.rate, g.id genre_id, g.name genre_name
        from movies m
        join movie_genre mg on mg.movie_id = m.id
        join genre g on g.id = mg.genre_id
        where lower(bin_to_uuid(m.id)) = lower(?)`,
      [id],
    )

    return rows[0]
  }
  // bin_to_uuid(m.id) id, m.title, m.year, m.director, m.duration, m.poster, m.rate, g.id genre_id, g.name genre_name
  update = async (
    { id },
    { title, year, director, duration, poster, rate, genres },
  ) => {
    try {
      await conn.beginTransaction()

      await conn.query(
        `
        update movies 
        set title = ?, year = ?, director = ?, duration = ?, poster = ?, rate = ?
        where bin_to_uuid(id) = ?
        `,
        [title, year, director, duration, poster, rate, id],
      )

      if (genres !== undefined) {
        // limpiar generos
        await conn.execute(
          `
        DELETE FROM movie_genre
        WHERE movie_id = UUID_TO_BIN(?)
        `,
          [id],
        )

        // insertar generos si existe
        if (genres.lenght > 0) {
          const placeholders = genres.map(() => "(UUID_TO_BIN(?), ?)").join(",")
          // crear array unidimencional con [id, generoId1, id, generoId2, ...]
          const values = genres.flatMap((genreId) => [id, genreId])
          // ejecutar update
          await conn.execute(
            `INSERT INTO movie_genre (movie_id, genre_id) VALUES ${placeholders}`,
            values,
          )
        }
      }
      await conn.commit()
    } catch (error) {
      await conn.rollback()
      throw error
    }
    return this.getById({ id })
  }
}
