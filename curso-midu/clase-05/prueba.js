import mysql from "mysql2/promise"

const conn = await mysql.createConnection({
  host: "localhost",
  port: "3306",
  user: "root",
  password: "root",
  database: "moviesdb",
  allowPublicKeyRetrieval: true,
})

console.log(await conn.ping())

console.log("---paso 1---")
const result = await conn.query("select uuid() uuid;")
console.log(result)

console.log("---paso 2---")
const [uuidResult] = result
console.log(uuidResult)

console.log("---paso 3---")
const [{ uuid }] = uuidResult
console.log(uuid)

const id = "6a360a18-c645-4b47-9a7b-2a71babbf3e0"

const [movies] = await conn.query(
  `SELECT title, year, director, duration, poster, rate, BIN_TO_UUID(id) id
        FROM movies
        WHERE id = UUID_TO_BIN(?);`,
  [id],
)

const [genre] = await conn.query(
  `select name 
    from genre g
    join movie_genre mg on mg.genre_id = g.id
    where bin_to_uuid(mg.movie_id) = ?`,
  [id],
)

console.log("Consultar pelicula")
console.log(movies[0])

console.log("consultar generos de esa pelicula")
console.log(genre)

const genres = genre.map((g) => g.name)
console.log(genres)

console.log("pelicula con generos")
console.log({
  ...movies[0],
  generos: genres,
})

const [moviesGetAll] = await conn.query("select * from movies")

console.log("lista de peliculas")
console.log(moviesGetAll)
console.log("//////////////*******************//////////////////")
conn.beginTransaction()
console.log(
  await conn.execute(
    `update movies set duration = 100 where bin_to_uuid(id) = ?;`,
    [id],
  ),
)
conn.rollback()
conn.end()
