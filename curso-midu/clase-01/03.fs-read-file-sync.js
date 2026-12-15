import fs from "fs"
// lectura de archivos sincrona
console.log("lectura de archivos sincronos")
const text = fs.readFileSync("./prueba.txt", "utf-8")
console.log("primer archivo: ", text)

console.log("----- haciendo cosas mientras lee el archivo 1")

const text2 = fs.readFileSync("./prueba2.txt", "utf-8")
console.log("segundo archivo: ", text2)
