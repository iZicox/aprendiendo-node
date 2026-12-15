import http from "http"
import { findAdvailalbePort } from "./10.free-port.js"

console.log(process.env)

const desiredPort = process.env.PORT ?? 3000

const server = http.createServer((req, res) => {
  console.log("request recieved")
  res.end("hola mundo")
})

findAdvailalbePort(desiredPort).then((port) => {
  server.listen(0, () => {
    console.log(`server listening on port http://localhost: ${port}`)
  })
})
