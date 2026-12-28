import { Connection } from 'mysql2'
import mysql from 'mysql2/promise'


const conn = await mysql.createConnection({
    host: 'localhost',
    port: '3306', 
    user: 'root', 
    password: 'root',
    database: 'moviesdb',
    allowPublicKeyRetrieval: true
})


console.log(await conn.ping())

conn.end()
