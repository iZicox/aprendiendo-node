import express from "express"
import ditto from "./pokemon/ditto.json" with { type: "json" }

const PORT = process.env.PORT ?? 1234

const app = express()

app.disable("x-powered-by")

// esto es el equivalente a usar express.json()
app.use((req, res, next) => {
  if (req.method !== "POST") return next()
  if (req.headers["content-type"] !== "application/json") return next()

  let body = ""
  req.on("data", (chunk) => {
    console.log("chunk:", chunk)
    body += chunk.toString()
  })
  req.on("end", () => {
    const data = JSON.stringify(body)
    req.body = JSON.parse(data)
    next()
  })
})

app.get("/", (req, res) => {
  res.json({ message: "Hola" })
})

app.get("/pokemon/ditto", (req, res) => {
  res.json(ditto)
})

app.post("/pokemon", (req, res) => {
  res.status(201).json(JSON.parse(req.body))
})

app.listen(PORT, () =>
  console.log(`server listening on http://localhost:${PORT}`),
)
