import express from 'express'
import logger from 'morgan'
import { Server } from 'socket.io'
import { createServer } from 'node:http'

const PORT = process.env.PORT ?? 3000

// Creamos un servidor HTTP con la aplicación de Express dentro y montamos los WebSockets encima. Así todo va por el mismo puerto.
const app = express()
const server = createServer(app)
// servidor simple
// const io = new Server(server)
// servidor con memoria corta
const io = new Server(server, {
  connectionStateRecovery: {
    maxDisconnectionDuration: 2 * 60 * 1000
  }
})

io.on('connection', async (socket) => {
    console.log('Un usuario se ha conectado')

    socket.on('disconnect', async () => {
        console.log('Un usuario se ha desconectado')
    })

    // mostrar el mensaje recibido del cliente
    socket.on('chat message', (msg) => {
        io.emit('chat message', msg)
      console.log('message: ' + msg)
    })
})

// handshake inicial que aprueba o rechaza la conexion de web socket
app.use(logger('dev'))

app.get('/', (req, res) => {
    res.sendFile(process.cwd() + '/client/index.html')
})

server.listen(PORT, () => {
    console.log('Escuchando en el puerto:', PORT)
} )