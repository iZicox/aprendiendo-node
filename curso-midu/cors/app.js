import express from 'express'
import fs from 'fs'
import products from './products.json' with {type: 'json'}
import z from 'zod'
import crypto from 'crypto'

export const app = express()
app.use(express.json())

app.get('/', (req, res) => {
    return res.json({ status: "OK" })
})

const inputShceme = z.object({
    "title": z.string().min(1).max(50),
    "description": z.string().min(1).max(200),
    "brand": z.string().min(1).max(50),
    "category": z.string().min(1).max(50),
    "price": z.coerce.number(),
    "rating": z.coerce.number().min(0).max(5),
    "stock": z.coerce.number().int().min(0)
})

app.post('/products', (req, res) => {
    const body = inputShceme.safeParse(req.body)
    if (body.success) {
        return res.status(400).json({ error: JSON.parse(body.error.message) })
    }
    const newProduct = {
        id: crypto.randomUUID(),
        ...body
    }
})

app.get('/products', (req, res) => {

    return res.json(products)
})

app.get('/products/:id', (req, res) => {
    //res.header('Access-Control-Allow-Origin', '*')
    const { id } = req.params
    const product = products.data.find((e) => Number(e.id) === Number(id))
    if (!product) {
        return res.status(404).json({ error: 'Product not found' })
    }
    return res.json({ ...product })
})

const PORT = process.env.PORT ?? 3000

app.listen(PORT, (error) => {
    if (error) {
        if (error.code === 'EADDRINUSE') {
            console.error(`Puerto ${PORT} ocupado`)
        } else {
            console.error('No se pudo iniciar el servidor:', error.message)
        }
        process.exit(1)
    }
    console.log(`Servidor en http://localhost:${PORT}`)
})

