import fs from "fs/promises"

fs.readdir(".")
  .then((file) => {
    file.forEach((file) => {
      console.log(file)
    })
  })
  .catch((err) => {
    if (err) {
      console.log("Error al leer el directorio:", err)
      return
    }
  })
