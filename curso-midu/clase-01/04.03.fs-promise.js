import fs from "fs/promises"

console.log("Leyendo primer archivo . . .")
fs.readFile("./prueba.txt", "utf-8").then((text) => {
  console.log("Primer texto:", text)
})

console.log("Hacer cosas mientras lee el archivo . . .")

console.log("Leyendo el segundo archivo . . .")
fs.readFile("./prueba2.txt", "utf-8").then((text) => {
  console.log("Segundo archivo:", text)
})
