# Frontend · Sistema de inventario

Frontend en **Astro 7 + Tailwind CSS 4** para la API de inventario. Incluye
autenticación con cookies, dashboard, productos, stock, almacenes, tipos de
movimiento, movimientos, transferencias, carga de Excel y administración de
roles.

## Requisitos

- Node.js 22+
- La API del sistema de inventario arrancada (por defecto en
  `http://localhost:8789`)

## Configuración

```sh
npm install
cp .env.example .env
```

Edita `.env` si tu API está en otro puerto u host:

```env
API_URL=http://localhost:8789
```

`API_URL` es una variable **de servidor**: no se expone al navegador. El
navegador siempre llama a rutas relativas `/api/*`, y Astro las reenvía al
backend mediante un proxy same-origin (`src/pages/api/[...path].ts`).

Para producción, configura `API_URL` en `wrangler.jsonc` (o en las variables
del Worker en Cloudflare) con la URL pública del backend antes de desplegar.

## Desarrollo

```sh
npm run dev
```

La aplicación queda en `http://localhost:4321`.

> Si usas `astro dev` en segundo plano: `astro dev status`, `astro dev logs` y
> `astro dev stop`.

## Comandos

| Comando             | Acción                                      |
| :------------------ | :------------------------------------------ |
| `npm run dev`       | Servidor de desarrollo en `localhost:4321`  |
| `npm run build`     | Build de producción en `dist/`              |
| `npm run preview`   | Build + preview local                       |
| `npm run deploy`    | Build + despliegue con Wrangler             |
| `npm run cf-typegen`| Regenera los tipos de Wrangler              |

## Cómo funciona la sesión

- El login se hace contra `/api/auth/login` (proxy).
- La API responde con las cookies httpOnly `accessToken` y `refreshToken`.
- El proxy reescribe el `Path` de `refreshToken` de `/api/auth` a `/` para que
  el middleware pueda refrescar la sesión también en navegaciones de página.
- El middleware (`src/middleware.ts`) valida `/api/auth/me` en cada página
  protegida y, si el access token caducó, rota la sesión con
  `/api/auth/refresh`.
- En el navegador, `src/lib/api-client.ts` reintenta una vez tras un `401` y
  redirige a `/login` si el refresh falla.
- Cerrar sesión navega a `/logout`, que avisa al backend y limpia las cookies
  locales aunque la API no responda.

## Búsquedas con autocompletado

Los formularios no usan `<select>` para productos, almacenes o tipos. El
componente `src/components/ui/SearchSelect.astro` monta un combobox
`<search-select>` que:

1. Carga las opciones desde la API (`/api/products`, `/api/locations`,
   `/api/movement-type`).
2. Filtra las coincidencias mientras se escribe (sin distinguir mayúsculas ni
   acentos).
3. Emite el evento `search-select-change` al seleccionar o limpiar una opción.
4. Permite navegar con teclado (flechas, Enter y Escape).

En la página de stock, ese evento dispara una nueva consulta con el filtro
seleccionado. En movimientos, el historial se filtra en cliente por producto,
almacén y tipo.

## Páginas

| Ruta                | Descripción                                                |
| :------------------ | :--------------------------------------------------------- |
| `/`                 | Landing pública                                            |
| `/login`            | Inicio de sesión                                           |
| `/register`         | Registro de usuario                                        |
| `/dashboard`        | Resumen: unidades, productos, almacenes y movimientos      |
| `/productos`        | Alta, búsqueda, stock y borrado de productos               |
| `/stock`            | Inventario por producto y/o almacén, con totales           |
| `/movimientos`      | Movimientos, transferencias, historial y carga de Excel    |
| `/almacenes`        | Alta, búsqueda y borrado de ubicaciones                    |
| `/tipos-movimiento` | Alta, edición de descripción y borrado de tipos            |
| `/admin`            | Cambio de rol de usuario (solo administradores)            |

## Notas sobre la API

- La API solo exige sesión para `/api/auth/me` y
  `/api/auth/role-update`; el frontend protege igualmente todas las páginas
  privadas con su middleware y envía las cookies en cada llamada.
- La API solo devuelve productos paginados, así que el autocompletado recorre
  las páginas necesarias y filtra en el cliente.
- La carga de Excel admite varios `.xlsx` o `.xlsm` y registra salidas en la
  ubicación `id = 5`. El código de albarán lo lee el backend de cada archivo;
  el frontend no envía `note`.
- Los errores de la API se muestran en las alertas de cada página. Los errores
  de validación de Zod se resumen en un mensaje legible.
