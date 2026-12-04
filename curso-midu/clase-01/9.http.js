import http from 'http'

const server = http.createServer((req, res) => {
  console.log('request recieved')
  res.end('hola mundo')
})

server.listen(0, () => {
  console.log(`server listening on port ${server.address().port}`)
})
