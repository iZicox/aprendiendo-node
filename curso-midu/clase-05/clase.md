Este es el paso a paso del **Capítulo 3** del curso de Node.js de midudev, _"SOLUCIÓN de CORS y Desarrollo de API REST con Express"_. Se publicó el 4 de agosto de 2023 y dura 1:32:35. La transcripción que pude leer solo llega más o menos hasta el minuto 37. Hasta ahí el paso a paso sigue lo que se dice en el vídeo; a partir de ese punto (Zod, PATCH, CORS) me baso únicamente en los títulos de los capítulos. Los fragmentos de código son una reconstrucción mía, no copias exactas. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

## Parte 1: preparar el servidor

1. Repasa la clase 2. Allí se creó el servidor con Express, se quitó la cabecera `x-powered-by`, se leyó el body a mano y después se simplificó con `express.json()`. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
2. Usa el repositorio del curso, que ya trae la carpeta `clase-3` con un archivo `movies.json`. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
3. Crea `app.js`. De momento sigue con `require` (CommonJS); en la siguiente clase pasará a ES Modules. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

```js
const express = require("express")
const app = express()
app.disable("x-powered-by")

app.get("/", (req, res) => res.json({ message: "hola mundo" }))

const PORT = process.env.PORT ?? 1234
app.listen(PORT, () =>
  console.log(`server listening on http://localhost:${PORT}`),
)
```

4. Ejecuta `npm init -y` y después `npm install express -E`. La opción `-E` guarda la versión exacta, sin el símbolo `^` (caret). Ese símbolo permitiría instalar versiones más nuevas, y midudev prefiere evitarlo. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
5. Arranca con `node --watch app.js`. Avisa de que el modo watch es experimental, pero lo recomienda porque funciona muy bien. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
6. Para alojar la API menciona FL0, que tenía un plan gratuito de un proyecto, siempre encendido y sin pedir tarjeta de crédito. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

## Parte 2: teoría de REST

7. REST significa _Representational State Transfer_. Es una arquitectura de software, no un framework, una librería ni un patrón. La creó Roy Fielding en el año 2000 para sistemas de comunicación en red. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
8. Sus principios son escalabilidad, simplicidad, visibilidad, portabilidad, fiabilidad y facilidad para modificarla. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
9. Sus fundamentos: [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

- **Recursos:** todo es un recurso (un usuario, un libro, una imagen) o una colección de recursos, y cada uno se identifica con una URL.
- **Verbos HTTP:** GET, POST, PUT, PATCH y DELETE definen qué operaciones se pueden hacer sobre los recursos, normalmente las de un CRUD.
- **Representaciones:** un recurso puede servirse en JSON, XML, HTML, etc. El cliente debería poder elegir el formato, aunque usar solo JSON también es válido.
- **Sin estado (stateless):** cada petición tiene que llevar toda la información necesaria. El servidor no guarda nada del cliente para saber cómo responder, como cuántas llamadas ha hecho o en qué página va. Tener base de datos sí está permitido.
- **Interfaz uniforme:** las URLs tienen que ser consistentes y hacer siempre lo mismo.
- **Separación de conceptos:** cliente y servidor pueden evolucionar por separado.

10. No todas las APIs son REST. Que una API devuelva JSON no la convierte en REST; también existen SOAP, GraphQL y otras. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

## Parte 3: los endpoints GET

11. Crea un archivo `api.http` para probar peticiones con la extensión REST Client de VS Code: [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

```http
### Recuperar todas las películas
GET http://localhost:1234/movies

### Recuperar una película por id
GET http://localhost:1234/movies/<id>

### Recuperar todas las películas por un género
GET http://localhost:1234/movies?genre=action
```

12. El género podría tratarse como recurso (`/movies/genres/...`) o como filtro mediante query params. Las dos opciones son válidas; depende de la lógica de negocio. Lo explica con un ejemplo de monedas: para un coleccionista cada moneda es una entidad con su propio id, mientras que para una tienda solo importa su valor. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
13. Endpoint para todas las películas. El recurso `/movies` se identifica siempre con la misma URL: [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

```js
const movies = require("./movies.json")

app.get("/movies", (req, res) => {
  res.json(movies)
})
```

14. Endpoint para una película por id con un segmento dinámico (`:id`). El nombre que pones en la ruta tiene que coincidir con el que lees en `req.params`. Un "endpoint" es cada ruta de la API a la que se puede llamar. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

```js
app.get("/movies/:id", (req, res) => {
  const { id } = req.params
  const movie = movies.find((movie) => movie.id === id)
  if (movie) return res.json(movie)
  res.status(404).json({ message: "Movie not found" })
})
```

15. Express usa por debajo la librería path-to-regexp, que convierte rutas legibles en expresiones regulares. Algunos ejemplos: `/ab+cd` (la b una o más veces), `/ab?cd` (la b es opcional) y `/ab(cd)?e` (un grupo opcional). También acepta regex directamente, como `/.*dev$/`, pero no lo recomienda: una regex mal hecha puede perjudicar el rendimiento. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
16. Prueba con el id de _The Dark Knight_: con un id que no existe devuelve 404 y con el correcto devuelve la película. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
17. Filtra por género usando `req.query`, donde Express ya entrega los query params convertidos en objeto. Como `genre` es un array, Copilot sugería un filtro equivocado. Para que el filtro no distinga mayúsculas y minúsculas, usa `some` con `toLowerCase`: [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

```js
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
```

18. Deja la paginación como ejercicio. La separación de la lógica en capas se verá en la siguiente clase. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

## Parte 4: POST y validaciones

19. En el `api.http`, añade el POST con la cabecera `Content-Type: application/json` y un body con title, year, director, duration, poster, genre y rate. El campo rate es opcional. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
20. El POST va al mismo recurso, `/movies`, y no a algo como `/create-movie`: la URL identifica el recurso y el verbo indica la operación. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
21. Activa el middleware `app.use(express.json())` para poder leer `req.body`. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
22. Genera el id con el módulo nativo `node:crypto`, que crea un UUID v4 sin instalar nada. También funciona en el navegador, pero en Node hay que importarlo. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

```js
const crypto = require("node:crypto")
app.use(express.json())

app.post("/movies", (req, res) => {
  const { title, genre, year, director, duration, rate, poster } = req.body
  const newMovie = {
    id: crypto.randomUUID(),
    title,
    genre,
    year,
    director,
    duration,
    rate: rate ?? 0,
    poster,
  }
  movies.push(newMovie)
  res.status(201).json(newMovie)
})
```

23. Aclara que guardar los datos en memoria, modificando el array, no es realmente REST, porque el servidor mantiene estado. En la siguiente clase lo pasará a base de datos. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
24. Recomienda otra vez http.cat como referencia para los códigos de estado (capítulo 37:21). [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
25. **A partir de aquí la transcripción no está disponible.** Los capítulos indican que valida el body con Zod (39:00), separando las validaciones en un esquema propio, y que explica la diferencia entre 400 y 422 (50:50; el título del capítulo pone "402", seguramente por error). Lo habitual en el repositorio del curso es algo así: [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

```js
const z = require("zod")
const movieSchema = z.object({
  title: z.string(),
  year: z.number().int().min(1900).max(2024),
  director: z.string(),
  duration: z.number().int().positive(),
  rate: z.number().min(0).max(10).default(5),
  poster: z.string().url(),
  genre: z.array(z.enum(["Action", "Drama", "Comedy", "Sci-Fi"])),
})
const validateMovie = (input) => movieSchema.safeParse(input)
// en el POST: si result.error → res.status(400).json(...)
```

## Parte 5: PATCH, PUT y CORS

Todo este bloque se basa solo en los capítulos, no en la transcripción. [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)

26. PATCH `/movies/:id` (57:49) actualiza solo una parte de la película. Valida los datos con un esquema parcial, `movieSchema.partial()`, busca la película por id, devuelve 404 si no existe y la fusiona con los datos nuevos.
27. Diferencias entre POST, PUT y PATCH (1:05:40): POST crea un recurso nuevo y el servidor genera el id; PUT reemplaza el recurso completo; PATCH modifica solo algunos campos.
28. CORS (1:13:42): el navegador bloquea las peticiones que vienen de otro origen si el servidor no lo permite. Se soluciona en el backend con la cabecera `Access-Control-Allow-Origin`, ya sea con `*` o con una lista de orígenes aceptados.
29. Pre-flight (1:26:00): los métodos "complejos" como PUT, PATCH o DELETE hacen antes una petición OPTIONS. El servidor tiene que responderla con `Access-Control-Allow-Methods`.
30. Middleware de CORS (1:30:17): al final usa el paquete `cors` con `app.use(cors(...))`, que se puede configurar con los orígenes permitidos.

Puedes comparar con el código completo de la clase en el [repositorio del curso](https://github.com/midudev/curso-node-js). [youtube](https://www.youtube.com/watch?v=-9d3KhCqOtU&list=PLUofhDIg_38qm2oPOV-IRTTEKyrVBBaU7&index=3)
