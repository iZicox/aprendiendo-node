// leer archivos asincronos usando promesas
import { readFile } from "node:fs/promises"

async function init() {
  console.log("Leyendo el primer archivo . . .")
  const text = await readFile("./prueba.txt", "utf-8")
  console.log("primer texto:", text)
  console.log("--> Hacer cosas mientras lee el archivo . . .")

  console.log("Leyendo el segundo archivo . . .")
  const secondText = await readFile("./prueba2.txt", "utf-8")
  console.log("Segundo texto:", secondText)
}
init()
/*  IIFE - Inmediatly Invoked Function Expression
    ; (
        async () => {
            console.log('leyendo el primer archivo...')
            const text = await readFile('./prueba.txt', 'utf-8')
            console.log('primer texto: ', text)

            console.log('-----------haciendo cosas ')

            console.log('leyendo el segundo archivo')
            const text2 = await readFile('./prueba2.txt', 'utf-8')
            console.log('segundo texto: ', text2)
        }
    )()
*/
