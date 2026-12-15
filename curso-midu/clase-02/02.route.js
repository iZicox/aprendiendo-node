import http from "http"
import ditto from "./pokemon/ditto.json" with { type: "json" }

const desiredPort = process.env.PORT ?? 3000

const requestProcess = (req, res) => {
  const { method, url } = req
  switch (method) {
    case "GET":
      switch (url) {
        case "/pokemon/ditto":
          res.setHeader("Content-Type", "application/json")
          return res.end(JSON.stringify(ditto))
        default:
          res.statusCode = 404
          res.setHeader("Content-Type", "text/html; charset=utf-8")
          return res.end("<h1>Not found</h1>")
      }
    case "POST":
      switch (url) {
        case "/pokemon":
          let body = ""
          req.on("data", (chunk) => {
            body += chunk.toString()
          })
          req.on("end", () => {
            const data = JSON.parse(body)
            res.writeHead(201, {
              "Content-Type": "application/json; charset=utf-8",
            })
            res.end(JSON.stringify(data))
          })
          return
      }
    default:
      res.statusCode = 404
      res.setHeader("Content-Type", "text/html; charset=utf-8")
      return res.end("<h1>Not found</h1>")
  }
}

const server = http.createServer(requestProcess)

server.listen(desiredPort, () => {
  const address = server.address()
  console.log("Adress:", address.address)
  console.log("Family:", address.family)
  console.log("Port:", address.port)
})
