```txt
npm install
npm run dev
```

```txt
npm run deploy
```

[For generating/synchronizing types based on your Worker configuration run](https://developers.cloudflare.com/workers/wrangler/commands/#types):

```txt
npm run cf-typegen
```

Pass the `CloudflareBindings` as generics when instantiating `Hono`:

```ts
// src/index.ts
const app = new Hono<{ Bindings: CloudflareBindings }>()
```

## migration

donde se guardan las migraciones que genera drizzle

## src/controller

clase que consume el repositorio y gestiona la logica, control de errores y gentiona las request y response http

## src/repository

clases que gestiona las consultas de la tabla y acceso a la base de datos sin logica

## src/middleware

capa intermedia para cros o auth

## src/route

mapeo de las rutas y que controlador implementa

## src/schema

validacion de los body con zod

## src/db

donde se guarda las clases que mapean las tablas para generar el script sql

## seed.sql

script sql con datos de prueba y datos que necesita la aplicacion para funcionar

## API

Prefijo de todas las rutas: `/api`. En local, `npm run dev` sirve la API en `http://localhost:8787`.

La API exige el secreto `JWT_SECRET`. CORS refleja el origen de la petición, permite credenciales y los métodos GET, POST, PUT, PATCH, DELETE y OPTIONS. Las cabeceras permitidas son `Content-Type` y `Authorization`. La sesión no viaja en `Authorization`: el access token va en la cookie `accessToken`.

Una ruta que no existe responde `404`:

```json
{ "error": "Ruta no encontrada" }
```

### Convenciones

- Las rutas marcadas como autenticadas leen la cookie `accessToken` (httpOnly, SameSite Strict, path `/`, 15 minutos). Sin cookie: `401` `{ "error": "no autenticado (middleware)" }`. Token inválido o caducado: `401` `{ "error": "token invalido o expirado" }`.
- La cookie `refreshToken` solo se envía a `/api/auth` (httpOnly, SameSite Strict, 7 días). Hay que llamar a la API con credenciales (`credentials: "include"`).
- `id`, `productId` y `locationId` de la URL son enteros positivos. `code` y `sku` se recortan y se pasan a mayúsculas.
- Paginación opcional en query: `page` (por defecto 1) y `pageSize` (por defecto 20, máximo 100). Una cadena vacía se trata como ausente.
- Si un body, un parámetro o una query no cumplen el esquema, la respuesta es `400` con el resultado de Zod: `success: false` y el detalle de los campos.
- `404` de negocio: `{ "error": "..." }`. `409` de conflicto o stock: `{ "error": "..." }`. Error no controlado: `500` `{ "error": "Error interno del servidor" }`.
- Las fechas que salen de la base de datos se serializan en ISO-8601, salvo `createdAt` de los movimientos, que se formatea en hora de Madrid (`dd/mm/aaaa, hh:mm:ss`).

Los códigos de tipo que siembra `seed.sql` son `ENTRY`, `EXIT`, `RETURN`, `DAMAGE`, `ADJUST_IN`, `ADJUST_OUT`, `TRANSFER_OUT` y `TRANSFER_IN`. El signo `1` suma stock y `-1` lo resta.

## Auth

Estas rutas no exigen access token, salvo `GET /me` y `POST /role-update`.

### POST /api/auth/register

Crea un usuario con rol `user`. No abre sesión ni escribe cookies.

- URL: sin parámetros.
- Body JSON: `email` (email válido) y `password` (mínimo 8 caracteres).
- `201`: `{ "id": number, "email": string, "role": "user" }`.
- `409`: `{ "error": "El usuario ya existe" }`.
- `500`: `{ "error": "error al crear el usuario" }` si el alta no devuelve fila.

### POST /api/auth/login

Comprueba email y contraseña. Si son válidos, guarda un refresh token y escribe `accessToken` y `refreshToken`.

- URL: sin parámetros.
- Body JSON: `email` y `password`, mismas reglas que el registro.
- `200`: `{ "message": "login exitoso" }`, más las dos cookies. El token no va en el JSON.
- `401`: `{ "error": "credenciales invalidas" }` si el email no existe o la contraseña no coincide.

### POST /api/auth/refresh

Rota la sesión a partir de la cookie `refreshToken`. El token usado se borra siempre. Si sigue vigente, se emiten cookies nuevas.

- URL: sin parámetros. Sin body.
- `200`: `{ "message": "tokens generados" }`, más cookies nuevas.
- `401`: `{ "error": "no hay refresh token" }` si falta la cookie.
- `401`: `{ "error": "no existe el refresh token en la base de datos" }` si no hay sesión. Limpia las cookies.
- `401`: `{ "error": "No autorizado, refresh token caducado" }`. Limpia las cookies.
- `404`: `{ "error": "usuario no encontrado" }`. Limpia las cookies.

### POST /api/auth/logout

Borra el refresh token si la cookie existe y limpia ambas cookies. Responde igual aunque no hubiera sesión.

- URL: sin parámetros. Sin body.
- `200`: `{ "message": "sesion cerrada" }`.

### GET /api/auth/me

Devuelve el payload del access token. Requiere autenticación.

- URL: sin parámetros. Sin body.
- `200`: `{ "id": number, "email": string, "role": "user" | "admin", "exp": number }`. `exp` es Unix en segundos.
- `401`: `{ "error": "no autenticado" }` si el middleware dejó pasar sin payload. Lo normal, si falta o caduca la cookie, es el `401` del middleware.

### POST /api/auth/role-update

Cambia el rol de un usuario. Requiere autenticación y rol `admin`.

- URL: sin parámetros.
- Body JSON: `userId` (entero positivo) y `role` (`"admin"` o `"user"`).
- `200`: `{ "message": "rol cambiado" }`.
- `403`: `{ "error": "No tienes permisos" }` si el usuario autenticado no es admin.
- `404`: `{ "error": "usuario no existe" }`.

## Ubicaciones

Todas las rutas de `/api/locations` exigen autenticación. No hay comprobación de rol admin.

### POST /api/locations

Crea una ubicación.

- URL: sin parámetros.
- Body JSON: `code` (texto no vacío; se guarda en mayúsculas).
- `201`: la fila creada, `{ "id": number, "code": string, "createdAt": string }`.
- `409`: `{ "error": "Ya existe una ubicacion con el codigo CODE" }`.

### GET /api/locations

Lista todas las ubicaciones, sin paginación.

- URL: sin parámetros. Sin body.
- `200`: array de `{ "id", "code", "createdAt" }`. Array vacío si no hay filas.

### GET /api/locations/:id

Devuelve una ubicación por id.

- URL: `id`, entero positivo.
- `200`: `{ "id", "code", "createdAt" }`.
- `404`: `{ "error": "No existe la ubicacion" }`.

### GET /api/locations/code/:code

Devuelve una ubicación por código.

- URL: `code`.
- `200`: `{ "id", "code", "createdAt" }`.
- `404`: `{ "error": "No existe la ubicacion" }`.

### DELETE /api/locations/:id

Elimina una ubicación si no tiene movimientos ni stock.

- URL: `id`, entero positivo.
- `200`: `{ "message": "Ubicacion eliminada" }`.
- `404`: `{ "error": "Ubicacion no existe" }`.
- `409`: `{ "error": "No se puede eliminar: la ubicación tiene movimientos o stock" }`.

## Tipos de movimiento

Todas las rutas de `/api/movement-type` exigen autenticación.

### POST /api/movement-type

Crea un tipo de movimiento.

- URL: sin parámetros.
- Body JSON: `code` (texto no vacío, mayúsculas), `description` (texto no vacío) y `sign` (`1` o `-1`).
- `201`: `{ "code": string, "description": string, "sign": 1 | -1, "createdAt": string }`.
- `409`: `{ "error": "Ya existe un tipo de movimiento con el código CODE" }`.

### GET /api/movement-type

Lista todos los tipos, sin paginación.

- URL: sin parámetros. Sin body.
- `200`: array de `{ "code", "description", "sign", "createdAt" }`.

### GET /api/movement-type/code/:code

Devuelve un tipo por código.

- URL: `code`.
- `200`: `{ "code", "description", "sign", "createdAt" }`.
- `404`: `{ "error": "Tipo de movimiento no encontrado" }`.

### DELETE /api/movement-type/code/:code

Elimina un tipo si ningún movimiento lo usa.

- URL: `code`.
- `200`: `{ "messaje": "Eliminado correctamente" }`. La clave es `messaje`, tal como la escribe el controlador.
- `404`: `{ "error": "Movimiento no encontrado" }`.
- `409`: `{ "error": "No se puede eliminar: hay movimientos con el tipo CODE" }`.

### PATCH /api/movement-type/code/:code

Cambia solo la descripción. No cambia el código ni el signo.

- URL: `code`.
- Body JSON: `description` (texto no vacío).
- `200`: `{ "message": "Movimiento actualizado" }`.
- `404`: `{ "error": "Movimiento no encontrado" }`.

## Stock

Todas las rutas de `/api/stock` exigen autenticación. Son solo lectura: el stock cambia al crear movimientos, transferencias o salidas desde Excel.

Una fila de stock tiene esta forma:

```json
{
  "productId": 1,
  "locationId": 1,
  "sku": "DRV-24V-100W",
  "locationCode": "ALMACEN-1",
  "quantity": 10
}
```

Una página tiene esta forma:

```json
{
  "items": [],
  "page": 1,
  "pageSize": 20,
  "total": 0,
  "totalPage": 0
}
```

### GET /api/stock

Inventario con cantidad mayor que 0. Una fila por producto y ubicación.

- Query: `page`, `pageSize`.
- `200`: página de filas de stock.

### GET /api/stock/total

Suma de todas las cantidades de stock, incluidas las que están a 0.

- Sin parámetros ni body.
- `200`: `{ "total": number }`.

### GET /api/stock/by-product

Una fila por producto, con la suma de stock en todas las ubicaciones. Incluye productos con total 0. El `total` de la página es el número de productos, no de unidades.

- Query: `page`, `pageSize`.
- `200`: página de `{ "productId": number, "sku": string, "total": number }`.

### GET /api/stock/by-location

Una fila por ubicación, con la suma de su stock. Incluye ubicaciones a 0. Sin paginación.

- Sin parámetros ni body.
- `200`: array de `{ "locationId": number, "locationCode": string, "total": number }`.

### GET /api/stock/products/:productId

Stock de un producto en cada ubicación donde tenga fila, también si la cantidad es 0.

- URL: `productId`, entero positivo.
- `200`: array de filas de stock. Puede ir vacío si el producto existe y no tiene filas.
- `404`: `{ "error": "Producto no existe" }`.

### GET /api/stock/products/:productId/total

Suma el stock de un producto en todas las ubicaciones.

- URL: `productId`.
- `200`: `{ "productId": number, "sku": string, "total": number }`.
- `404`: `{ "error": "Producto no encontrado" }`.

### GET /api/stock/locations/:locationId

Filas de stock de una ubicación, paginadas. Incluye cantidades a 0.

- URL: `locationId`, entero positivo.
- Query: `page`, `pageSize`.
- `200`: página de filas de stock.
- `404`: `{ "error": "Ubicacion no encontrada" }`.

### GET /api/stock/locations/:locationId/total

Suma el stock de una ubicación.

- URL: `locationId`.
- `200`: `{ "locationId": number, "locationCode": string, "total": number }`.
- `404`: `{ "error": "Ubicacion no encontrada" }`.

### GET /api/stock/locations/:locationId/products/:productId

Stock de un producto en una ubicación.

- URL: `locationId` y `productId`, enteros positivos.
- `200`: una fila de stock.
- `404`: `{ "error": "No hay stock de ese producto en esa ubicación" }`.

### GET /api/stock/sku/:sku

Stock de un SKU en cada ubicación. No comprueba si el producto existe.

- URL: `sku`.
- `200`: array de filas de stock. Array vacío si el SKU no existe o no tiene filas.

## Productos

`/api/products` no exige autenticación.

### POST /api/products

Crea un producto. El stock no se crea aquí: aparece al registrar un movimiento de entrada o una transferencia.

- Body JSON: `sku` (texto no vacío; se guarda en mayúsculas).
- `201`: `{ "id": number, "sku": string, "createdAt": string, "updatedAt": string }`.
- `409`: `{ "error": "Ya existe un producto con ese SKU" }`.

### GET /api/products

Lista productos ordenados por SKU, con el stock total de todas las ubicaciones.

- Query: `page`, `pageSize`, `includeZeroStock`.
- `includeZeroStock`: solo acepta `true` o `false` (por defecto `false`). Con `false` solo devuelve productos con stock total mayor que 0; con `true` incluye también los que están a 0. Una cadena vacía se trata como ausente y cualquier otro valor responde `400`.
- `total` y `totalPage` cuentan solo los productos que pasan el filtro, así que la paginación es coherente con `includeZeroStock`.
- `200`: página de `{ "id": number, "sku": string, "stock": number }`. `total` cuenta productos.

### GET /api/products/:id

Devuelve un producto y su stock total.

- URL: `id`, entero positivo.
- `200`: `{ "id": number, "sku": string, "stock": number }`.
- `404`: `{ "error": "Producto no encontrado" }`.

### GET /api/products/sku/:sku

Igual que la consulta por id, pero por SKU.

- URL: `sku`.
- `200`: `{ "id": number, "sku": string, "stock": number }`.
- `404`: `{ "error": "Producto no encontrado" }`.

### DELETE /api/products/:id

Elimina el producto si no tiene movimientos.

- URL: `id`.
- `204`: cuerpo vacío.
- `404`: `{ "error": "Producto no existe" }`.
- `409`: `{ "error": "El producto tiene movimientos" }`.

## Movimientos

`/api/movements` no exige autenticación. El historial es de solo inserción: no hay rutas de edición ni borrado.

Un movimiento de listado o detalle tiene esta forma:

```json
{
  "id": 1,
  "createdAt": "24/11/2026, 10:00:00",
  "quantity": 5,
  "note": null,
  "transferId": null,
  "operationId": null,
  "type": { "code": "EXIT", "name": "Salida de mercancía (venta / envío)", "sign": -1 },
  "product": { "id": 1, "sku": "DRV-24V-100W" },
  "location": { "id": 1, "name": "ALMACEN-1" }
}
```

`location.name` es el código de la ubicación. `type.name` es la descripción del tipo.

### GET /api/movements

Lista movimientos, del más reciente al más antiguo.

- Query: solo `page` y `pageSize`. El repositorio admite filtros por producto, ubicación, tipo y fechas, pero esta ruta no los lee.
- `200`: página de movimientos.

### GET /api/movements/summary-type

Agrupa movimientos por tipo dentro de un intervalo. `from` es inclusivo y `to` es exclusivo.

- Query obligatoria: `from` y `to`, fecha-hora ISO con zona (`2026-11-01T00:00:00+01:00`). `to` debe ser posterior a `from`.
- `200`: array de `{ "code": string, "description": string, "count": number, "units": number }`. Si no hay movimientos en el intervalo, el array va vacío. El `404` del controlador no se alcanza, porque un array vacío es un resultado válido.

### GET /api/movements/transfers/:transferId

Devuelve las dos patas de una transferencia, ordenadas por id.

- URL: `transferId`, texto no vacío.
- `200`: array de `{ "id", "createdAt", "sku", "quantity", "typeCode", "location": { "id", "code" } }`. `typeCode` será `TRANSFER_OUT` o `TRANSFER_IN`. Si el id no existe, el array va vacío.

### GET /api/movements/:id

Devuelve un movimiento.

- URL: `id`, entero positivo.
- `200`: el objeto de movimiento descrito arriba.
- `404`: `{ "error": "Movimiento no encontradoubun" }`.

### POST /api/movements

Registra un movimiento y actualiza el stock en la misma operación. Si el signo del tipo es `-1`, exige stock suficiente en esa ubicación. Si es `1`, suma o crea la fila de stock.

- Body JSON:
  - `productId`: entero positivo. Acepta número o texto numérico.
  - `locationId`: entero positivo. Acepta número o texto numérico.
  - `typeCode`: código existente, en mayúsculas.
  - `quantity`: entero positivo.
  - `note`: texto opcional.
- `200`: `{ "id": number }`. No devuelve la fila completa.
- `404`: `{ "error": "Tipo de movimiento no encontrado" }`.
- `404`: `{ "error": "Producto o ubicacion no existe" }` si falla la clave ajena.
- `409`: `{ "error": "Stock insuficiente: disponible N, solicitado M" }`.

### POST /api/movements/transfers

Mueve cantidad de una ubicación a otra. Crea dos movimientos con el mismo `transferId`: `TRANSFER_OUT` en origen y `TRANSFER_IN` en destino. Esos dos tipos tienen que existir. Resta en origen y suma, o crea, la fila de destino.

- Body JSON. Aquí los números tienen que ser JSON numérico, no texto:
  - `productId`, `fromLocationId`, `toLocationId`: enteros positivos.
  - `quantity`: entero positivo.
  - `note`: texto opcional.
  - Origen y destino tienen que ser distintos.
- `201`: `{ "transferId": string, "outId": number, "inId": number }`.
- `404`: `{ "error": "El producto o ubicacion no existe" }` si no hay fila de stock del producto en el origen. También `{ "error": "Producto o ubicacion no existe" }` si falla una clave ajena.
- `409`: `{ "error": "Stock insuficiente: disponible N, solicitado M" }`.

## Excel

### POST /api/excel

No exige autenticación. Lee uno o varios albaranes Excel y registra una salida (`EXIT`) por cada línea válida. Los archivos se procesan en orden; si uno falla, los anteriores ya quedan registrados.

La ubicación no se elige: se usa la `3` si existe y, si no, el único almacén. El tipo usado es `EXIT`; si no existe, se crea. La nota de cada archivo es la celda de la fila 16, columna C (el código de albarán).

- Query: `note` (opcional) y `sheet` (opcional, no validada). Si `sheet` coincide con el nombre de una hoja, se usa esa. Si no, se usa la primera.
- Body: `multipart/form-data` con el campo `file` repetido, uno por archivo (`input type="file" multiple`). También acepta `file[]`. Cada archivo: solo `.xlsx` o `.xlsm`, no vacío, máximo 10 MB, y el binario tiene que ser un ZIP (`PK`).
- Lectura de la hoja: empieza en la fila 29. La columna A es el SKU y la columna P es la cantidad. Después descarta la primera fila resultante y omite el SKU `TRANSPORTE`. La cantidad admite coma decimal, pero tiene que acabar en un entero positivo.

Resultados:

- `200`: `{ "ok": true, "count": number, "files": number }`. `count` es el total de salidas insertadas y `files` cuántos Excel se procesaron. Con varios archivos, el `error` de un fallo lleva delante el nombre del archivo.
- `400`: `{ "error": "Content-Type debe ser multipart/form-data" }`.
- `400`: `{ "error": "No se pudo leer el FormData" }`.
- `400`: `{ "error": "Falta el campo file" }`.
- `400`: `{ "error": "Solo se acepta .xlsx o .xlsm" }`.
- `400`: `{ "error": "Archivo vacío" }`.
- `400`: `{ "error": "El binario no es un xlsx válido" }`.
- `400`: `{ "error": "El libro no tiene hojas" }` o `{ "error": "Hoja no encontrada" }`.
- `413`: `{ "error": "Máximo 10 MB" }`.
- `422`: `{ "error": "Cantidades inválidas", "invalid": [{ "sku": string, "cantidad": string }] }`.
- `422`: `{ "error": "El Excel no tiene líneas" }`.
- `422`: `{ "error": "SKU no encontrado", "missing": ["SKU"] }`. No inserta ninguna salida si falta un SKU.
- `409`: `{ "error": "..." }` solo si el mensaje de la excepción contiene el texto `stock insuficiente`.
- `422`: `{ "error": "..." }` para cualquier otro fallo al leer el libro o al escribir el lote, incluido un `CHECK constraint failed` de stock.

La resta de stock solo afecta a una fila ya existente de ese producto en la ubicación usada. Si esa fila no existe, la salida puede insertarse igualmente y el stock no cambia.
