# Clase 05: MySQL con Docker

Base de datos MySQL 8.4 que ejecuta `script.sql` al crearse.

| Campo         | Valor       |
| ------------- | ----------- |
| Host          | `localhost` |
| Puerto        | `3306`      |
| Usuario       | `root`      |
| Contraseña    | `root`      |
| Base de datos | `clase05`   |

> Credenciales solo para desarrollo local.

Ejecuta todos los comandos desde esta carpeta.

## Cargar un script antes de iniciar el contenedor

1. Escribe el SQL en `script.sql`. Se ejecuta sobre `clase05`, así que no hace falta `CREATE DATABASE` ni `USE`.
2. Levanta el contenedor:

   ```bash
   docker compose up -d
   ```

3. Comprueba en los logs que no hay errores (`Ctrl+C` para salir). Está listo cuando aparece `ready for connections` con `port: 3306`:

   ```bash
   docker compose logs -f mysql
   ```

MySQL solo ejecuta `script.sql` automáticamente **la primera vez**, cuando el volumen de datos está vacío. Reiniciar el contenedor no lo vuelve a ejecutar.

Para empezar de cero y que se ejecute otra vez (**borra todos los datos**):

```bash
docker compose down -v
docker compose up -d
```

## Cargar un script con el contenedor ya iniciado

Esta opción no borra el volumen. El script se ejecuta sobre los datos que ya existen, así que un `CREATE TABLE` fallará si la tabla ya está creada; usa `CREATE TABLE IF NOT EXISTS` para evitarlo.

### `script.sql`

Ya está montado dentro del contenedor, así que basta con ejecutarlo:

```bash
docker compose exec mysql sh -c "mysql -uroot -proot clase05 < /docker-entrypoint-initdb.d/script.sql"
```

### Otro archivo

En PowerShell, copia el archivo al contenedor y ejecútalo:

```powershell
docker compose cp otro.sql mysql:/tmp/otro.sql
docker compose exec mysql sh -c "mysql -uroot -proot clase05 < /tmp/otro.sql"
```

En Git Bash, Linux o macOS se puede hacer en un paso:

```bash
docker compose exec -T mysql mysql -uroot -proot clase05 < otro.sql
```

## Acceder a la terminal

Consola de MySQL:

```bash
docker compose exec mysql mysql -uroot -proot clase05
```

Consultas para probar que funciona:

```sql
SELECT VERSION();
SHOW DATABASES;
SHOW TABLES;
```

`SHOW TABLES;` devuelve `Empty set` si todavía no hay tablas. Para salir, escribe `exit`.

Terminal del propio contenedor:

```bash
docker compose exec mysql bash
```

## Parar el contenedor

```bash
docker compose stop      # lo para
docker compose down      # lo elimina y conserva los datos
docker compose down -v   # lo elimina y BORRA los datos
```

## Problemas frecuentes

- **`Using a password on the command line interface can be insecure`**: es un aviso, no un error.
- **`Can't connect to local MySQL server through socket`**: MySQL aún está arrancando. Espera unos segundos.
- **El puerto 3306 está ocupado**: cambia el mapeo en `docker-compose.yml` a `"3307:3306"` y conéctate por el 3307.
