//const ACCEPTED_ORIGINS = ["http://localhost:5500", "http://localhost:1234"]
export class Middleware {
  static responseDuration(req, res, next) {
    const antes = Date.now()

    res.on("finish", () => {
      const diferencia = Date.now() - antes
      console.log("Duracion peticion:", diferencia, "ms")
      console.log("---------------------------------------------")
    })

    next()
  }

  static manualCors(req, res, next) {
    // origenes autorizados para acceder a las peticiiones
    res.header("Access-Control-Allow-Origin", "http://localhost:5500")
    // metodos permitidos al hacer pre flight
    res.header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE")
    //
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
  }
}
