# CI/CD con GitHub Actions

El pipeline está definido en [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
y se ejecuta en cada `push` a `main`, `master` o `develop`, en cada
`pull_request` y de forma manual con `workflow_dispatch`.

## Trabajos del pipeline

| Job | Qué valida |
|---|---|
| `backend` | Compila Spring Boot y ejecuta toda la suite de pruebas contra un PostgreSQL 17 temporal. |
| `frontend` | Instala dependencias con `npm ci`, compila Angular en modo producción y publica el artefacto web. |
| `bot` | Instala dependencias de Python, verifica sintaxis y ejecuta las pruebas unitarias del bot. |
| `docker` | Valida `docker-compose.yml` y construye las tres imágenes sin publicarlas. |

Los jobs son independientes y se ejecutan en paralelo. El job `docker` usa la
caché de GitHub Actions (`type=gha`) para acelerar compilaciones posteriores.

## Servicios y variables

El job del backend levanta un contenedor `postgres:17-alpine` y define:

```
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/sistema_incidencias_db
DB_USERNAME=postgres
DB_PASSWORD=postgres
OPENAI_API_KEY=
OPENAI_FALLBACK_ENABLED=true
```

No se necesitan secretos del repositorio: la IA usa el clasificador local
cuando no hay `OPENAI_API_KEY`. Para probar OpenAI en CI se puede crear el
secreto `OPENAI_API_KEY` y pasarlo al job del backend; no es obligatorio.

## Ejecutar lo mismo en local

```powershell
# Backend (requiere PostgreSQL accesible)
cd backend
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/sistema_incidencias_db"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "tu_password"
.\gradlew.bat test

# Frontend
cd ..\frontend
npm ci
npm run build

# Bot
cd ..\bot
pip install -r requirements.txt
python -m unittest discover -s tests -v

# Docker
cd ..
docker compose --env-file .env.example config --quiet
docker compose --env-file .env.example build
```

## Artefactos

- `backend-test-report`: reporte HTML de JUnit.
- `frontend-dist`: build de producción de Angular.

Se conservan 7 días y se pueden descargar desde la ejecución del workflow.

## Publicar el workflow

El archivo está en la raíz del proyecto. Para que GitHub lo ejecute:

1. Inicialice el repositorio en la raíz (o copie `.github/workflows/ci.yml` al
   repositorio remoto).
2. Verifique que `backend/` no conserve un repositorio Git anidado
   (`backend/.git`). Si existe, Git lo tratará como submódulo y el checkout del
   workflow no incluirá su código. Retírelo o muévalo antes de publicar.
3. Haga `push` a `main`, `master` o `develop`.

## Protección de ramas (recomendado)

En GitHub: **Settings → Branches → Add branch protection rule** para `main`:

- Requerir que pasen los checks `Backend (Spring Boot)`, `Frontend (Angular)`,
  `Bot RPA (Python)` y `Docker (imágenes y Compose)`.
- Requerir una revisión antes de fusionar.
- Bloquear pushes directos.

## Solución de problemas

| Síntoma | Causa / solución |
|---|---|
| `Permission denied: ./gradlew` | El workflow ejecuta `chmod +x gradlew`; si se ejecuta en Windows, use `gradlew.bat`. |
| El backend no conecta a PostgreSQL | Verifique el nombre del servicio (`postgres`) y el puerto `5432`. |
| `npm ci` falla | `package-lock.json` desactualizado; ejecute `npm install` y confirme el lock. |
| El job Docker tarda mucho la primera vez | Es normal: descarga imágenes base y dependencias; luego usa la caché. |
| `docker compose config` falla por variables | El workflow usa `.env.example`, que contiene valores de ejemplo válidos. |
