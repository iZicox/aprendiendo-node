import fs from "fs"

// ver datos del archivo
console.log("estadisticas del archivo")
const stats = fs.statSync("./prueba.txt")
console.log(
  stats.isFile(), // true si es un fichero
  //
  stats.isDirectory(), // true si es una carpeta
  //
  stats.isSymbolicLink(), // true si es un enlace simbólico
  //
  stats.size, // tamaño en bytes
)
