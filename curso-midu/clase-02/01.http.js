import fs from "fs"
import http from "http"

const desiredPort = process.env.PORT ?? 3000

const processRequest = (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  if (req.url === "/") {
    res.statusCode = 200
    res.end("<h1>Bienvenido</h1>")
  } else if (req.url === "/contacto") {
    res.statusCode = 200
    res.end("<h1>Contacto</h1>")
  } else if (req.url === "/foto") {
    fs.readFileSync("./foto.jpg", (err, data) => {
      if (err) {
        res.statusCode = 500
        res.end("<h1>Error interno en el servidor</h1>")
      } else {
        res.setHeader("Content-Type", "image/jpeg")
        res.end(data)
      }
    })
  } else {
    res.statusCode = 404
    res.end("<h1>Not found 404</h1>")
  }
}

const server = http.createServer(processRequest)

server.listen(desiredPort, () => {
  console.log(`server listening on port http://localhost:${desiredPort}`)
})
