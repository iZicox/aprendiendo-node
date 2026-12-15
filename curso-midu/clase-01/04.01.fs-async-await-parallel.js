import { readFile } from "fs/promises"

Promise.all([
  readFile("./prueba.txt", "utf-8"),
  readFile("./prueba2.txt", "utf-8"),
]).then(([text, secondText]) => {
  console.log("Primer texto:", text)
  console.log("Segundo texto:", secondText)
})
