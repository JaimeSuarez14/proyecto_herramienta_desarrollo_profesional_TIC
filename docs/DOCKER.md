# Docker y Docker Compose

Despliegue completo del sistema con cuatro contenedores:

```
Navegador
   │  http://localhost:4200
   ▼
┌──────────────────┐        /api/*        ┌──────────────────┐
│ frontend (Nginx) │ ───────────────────► │ backend (Spring) │
│ Angular + proxy  │                      │ Java 21          │
└──────────────────┘                      └────────┬─────────┘
                                                   │ JDBC
                                          ┌────────▼─────────┐
                                          │ db (PostgreSQL)  │
                                          └──────────────────┘
                                                   ▲
                                          ┌────────┴─────────┐
                                          │ bot (Python RPA) │
                                          └──────────────────┘
```

El frontend y el backend se comunican por la red interna de Docker. Nginx
reenvía `/api` al backend, por lo que el navegador trabaja con un solo origen y
no se necesita configurar CORS.

## Requisitos

- Docker Desktop 4.x o Docker Engine 24+ con el plugin Compose v2.
- Puertos libres: `4200` (frontend), `8080` (backend) y `5433` (PostgreSQL en el
  host; dentro de Docker sigue siendo `5432`). Se pueden cambiar con
  `FRONTEND_PORT`, `BACKEND_PORT` y `POSTGRES_PORT`.

## Inicio rápido

```powershell
Copy-Item .env.example .env
# Editar .env: POSTGRES_PASSWORD, DB_PASSWORD, JWT_SECRET y, si se desea,
# OPENAI_API_KEY y SMTP_*.

docker compose up --build
```

Servicios disponibles:

| Servicio | URL / puerto | Descripción |
|---|---|---|
| Frontend | http://localhost:4200 | Aplicación Angular servida por Nginx |
| Backend | http://localhost:8080/api | API REST Spring Boot |
| PostgreSQL | localhost:5433 | Base `sistema_incidencias_db` (interno: 5432) |
| Bot RPA | — | Revisión periódica cada `BOT_INTERVAL` segundos |

Al arrancar, Flyway aplica `V1`–`V3` y `DataInitializer` crea los roles,
categorías y cuentas base (`admin`, `tecnico`, `bot.rpa`). Las contraseñas se
toman de las variables `APP_*_PASSWORD`.

## Variables principales

| Variable | Obligatoria | Descripción |
|---|---|---|
| `POSTGRES_PASSWORD` | Sí | Contraseña del contenedor PostgreSQL |
| `DB_PASSWORD` | Sí | Contraseña que usa el backend; debe coincidir |
| `JWT_SECRET` | Recomendada | Clave de firma JWT (≥ 32 caracteres) |
| `OPENAI_API_KEY` | No | Sin clave se usa el clasificador local |
| `BOT_INTERVAL` | No | Segundos entre revisiones del bot (3600 por defecto) |
| `BOT_HORAS_PENDIENTE` | No | Horas sin técnico antes de alertar (0 por defecto = inmediato) |
| `BOT_HORAS_POR_VENCER` | No | Horas de anticipación para avisar que está por vencer (4 por defecto) |
| `SMTP_*` | No | Si `SMTP_HOST` está vacío, el bot solo registra alertas |

El archivo `.env` está incluido en `.gitignore`; nunca se confirma.

## Comandos útiles

```powershell
# Ver estado y salud de los contenedores
docker compose ps

# Logs de un servicio
docker compose logs -f backend
docker compose logs -f bot

# Reconstruir solo un servicio
docker compose up -d --build backend

# Ejecutar el bot una sola vez
docker compose run --rm bot python rpa_incidencias.py --once

# Detener sin borrar datos
docker compose down

# Detener y borrar también los volúmenes (pierde la base)
docker compose down -v
```

## Volúmenes

| Volumen | Contenido |
|---|---|
| `incidencias-pgdata` | Datos de PostgreSQL |
| `incidencias-bot-reportes` | Reportes CSV/JSON, estado de alertas y `rpa.log` |

Para inspeccionar los reportes del bot:

```powershell
docker compose exec bot ls -l /app/reportes
docker compose cp bot:/app/reportes/. .\reportes\
```

## Comprobaciones de salud

- `db`: `pg_isready` cada 10 s.
- `backend`: petición HTTP a `/api/health` cada 30 s.
- `frontend`: petición HTTP a `/` cada 30 s.
- `frontend` y `bot` esperan a que `backend` esté saludable; `backend` espera a
  `db`.

## Solución de problemas

| Síntoma | Causa / solución |
|---|---|
| `failed to connect to the docker API` | Docker Desktop no está iniciado. Abrirlo y esperar el motor. |
| `port is already allocated` | Cambiar `FRONTEND_PORT`, `BACKEND_PORT` o `POSTGRES_PORT` en `.env`. |
| El backend reinicia con error de contraseña | `DB_PASSWORD` no coincide con `POSTGRES_PASSWORD`. |
| Flyway falla con checksum | Se modificó una migración ya aplicada. Restaurar el archivo o recrear el volumen de desarrollo. |
| El bot no registra alertas | Revisar `docker compose logs bot`; verificar que `BOT_PASSWORD` coincida con `APP_BOT_PASSWORD`. |
| La IA responde en modo heurístico | Falta `OPENAI_API_KEY` o la API falló; es el respaldo esperado. |

## Notas para producción

- Servir el frontend detrás de un proxy con HTTPS (Traefik, Caddy o Nginx).
- Cambiar todas las contraseñas por defecto y rotar `JWT_SECRET`.
- No publicar el puerto de PostgreSQL fuera de la red interna; eliminar el
  mapeo `POSTGRES_PORT:5432` si no se necesita acceso desde el host.
- Respaldar el volumen `incidencias-pgdata` con `pg_dump`.
- Limitar los recursos de los contenedores (`deploy.resources`) según el host.

## Validación realizada

`docker compose --env-file .env.example config` valida la sintaxis y la
interpolación del archivo. La construcción de imágenes y el arranque de los
cuatro servicios deben ejecutarse con Docker Desktop iniciado:

```powershell
docker compose --env-file .env.example build
docker compose --env-file .env.example up -d
docker compose ps
```
