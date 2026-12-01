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

`backend/` es un repositorio separado y está declarado como submódulo en
`.gitmodules`. Los jobs `backend` y `docker` hacen el checkout con
`submodules: recursive`; sin eso, GitHub Actions no descarga `gradlew` ni el
código de Spring Boot.

Para clonar el proyecto completo en local:

```bash
git clone --recurse-submodules https://github.com/JaimeSuarez14/proyecto_herramienta_desarrollo_profesional_TIC.git
```

Si ya lo clonó sin submódulos:

```bash
git submodule update --init --recursive
```

## Servicios y variables

El job del backend levanta un contenedor `postgres:17-alpine` y define:

```
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/sistema_incidencias_db
DB_USERNAME=postgres
DB_PASSWORD=postgres
OPENAI_API_KEY=
OPENAI_FALLBACK_ENABLED=true
```

No se necesitan secretos para la IA: usa el clasificador local cuando no hay
`OPENAI_API_KEY`. Para probar OpenAI en CI se puede crear el secreto
`OPENAI_API_KEY` y pasarlo al job del backend; no es obligatorio. El submódulo
`backend` es público; si se vuelve privado, configure un token con acceso.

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

1. Verifique que `.gitmodules` esté versionado y que `backend/` apunte al
   repositorio correcto:
   ```bash
   git submodule status
   git config -f .gitmodules --get-regexp '^submodule\..*\.(path|url)$'
   ```
   El workflow ya usa `submodules: recursive` en los jobs `backend` y `docker`.
2. Confirme que el repositorio del backend sea accesible desde GitHub Actions.
   Si es privado, configure un token con acceso y pásalo a `actions/checkout`
   mediante un secreto.
3. Haga `push` a `main`, `master` o `develop`.

Si prefiere un monorepo, la alternativa es eliminar `backend/.git`, añadir el
código del backend al repositorio raíz y quitar el gitlink de `backend`; en ese
caso ya no necesita `.gitmodules`.

## Protección de ramas (recomendado)

En GitHub: **Settings → Branches → Add branch protection rule** para `main`:

- Requerir que pasen los checks `Backend (Spring Boot)`, `Frontend (Angular)`,
  `Bot RPA (Python)` y `Docker (imágenes y Compose)`.
- Requerir una revisión antes de fusionar.
- Bloquear pushes directos.

## Solución de problemas

| Síntoma | Causa / solución |
|---|---|
| `chmod: cannot access 'gradlew'` | El checkout no descargó `backend/`; revise que `.gitmodules` esté versionado y que el paso de checkout tenga `submodules: recursive`. |
| `Permission denied: ./gradlew` | Falta el permiso de ejecución; el workflow ya ejecuta `chmod +x gradlew`. En Windows use `gradlew.bat`. |
| El backend no conecta a PostgreSQL | Verifique el nombre del servicio (`postgres`) y el puerto `5432`. |
| `npm ci` falla | `package-lock.json` desactualizado; ejecute `npm install` y confirme el lock. |
| El job Docker tarda mucho la primera vez | Es normal: descarga imágenes base y dependencias; luego usa la caché. |
| `docker compose config` falla por variables | El workflow usa `.env.example`, que contiene valores de ejemplo válidos. |
