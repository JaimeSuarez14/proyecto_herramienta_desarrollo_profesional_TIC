# Sistema Inteligente de Gestión y Automatización de Incidencias TI

Proyecto final del curso **Herramientas de Desarrollo Profesional** (Facultad de
Ingeniería, Ingeniería de Sistemas e Informática).

Plataforma web para centralizar el registro, clasificación, asignación y
seguimiento de incidencias tecnológicas, integrando Inteligencia Artificial
Generativa, automatización y prácticas DevOps.

---

## Stack

| Componente | Tecnología |
|---|---|
| Frontend | Angular 22 + Tailwind CSS 4 |
| Backend | Spring Boot 4.2 + Spring Security + JWT |
| Base de datos | PostgreSQL 17 + Flyway |
| IA | API de OpenAI (Chat Completions) |
| Automatización | Python 3.11+ + bot RPA |
| Infraestructura | Docker + Docker Compose |
| CI/CD | GitHub Actions |

---

## Estado de la ruta de implementación

| # | Etapa | Estado |
|---|---|---|
| 1 | Diseño de base de datos PostgreSQL | ✅ Implementado |
| 2 | Backend – Spring Boot | ✅ Implementado |
| 3 | Frontend – Angular | ✅ Implementado |
| 4 | Integración de IA – OpenAI | ✅ Implementado |
| 5 | Automatización RPA – Python | ✅ Implementado |
| 6 | Docker y Docker Compose | ✅ Implementado |
| 7 | CI/CD – GitHub Actions | ✅ Implementado |
| 8 | Pruebas y demostración | ✅ Implementado (este entregable) |

> Documentación: [`docs/IA_OPENAI.md`](docs/IA_OPENAI.md) (IA),
> [`docs/RPA_PYTHON.md`](docs/RPA_PYTHON.md) y [`bot/README.md`](bot/README.md)
> (RPA), [`docs/DOCKER.md`](docs/DOCKER.md) (contenedores),
> [`docs/CI_CD.md`](docs/CI_CD.md) (pipeline) y [`docs/DEMO.md`](docs/DEMO.md)
> (pruebas y guion de demostración).

---

## Ejecución con Docker (recomendada)

Levanta PostgreSQL, backend, frontend y bot con un solo comando:

```powershell
Copy-Item .env.example .env
# Editar .env: POSTGRES_PASSWORD, DB_PASSWORD, JWT_SECRET y, opcionalmente,
# OPENAI_API_KEY y SMTP_*.

docker compose up --build
```

- Aplicación: `http://localhost:4200`
- API: `http://localhost:8080/api`
- PostgreSQL: `localhost:5433` (mapeado al 5432 interno del contenedor)

Nginx sirve Angular y reenvía `/api` al backend, por lo que no hace falta CORS.
Los datos persisten en los volúmenes `incidencias-pgdata` e
`incidencias-bot-reportes`. Ver [`docs/DOCKER.md`](docs/DOCKER.md) para variables,
comandos, respaldos y solución de problemas.

---

## Ejecución local

### 1. Base de datos

Crear la base `sistema_incidencias_db` en PostgreSQL. Al arrancar el backend,
Flyway aplica automáticamente:

- `V1__esquema_inicial.sql`: roles, usuarios, categorías, incidencias,
  asignaciones e historial.
- `V2__analisis_ia.sql`: historial de análisis de IA.
- `V2.1__compatibilidad_notificacion_legacy.sql`: detecta la tabla
  `notificacion` de versiones anteriores. Si está vacía la elimina; si tiene
  datos la conserva como `notificacion_legacy` para revisión manual.
- `V3__notificaciones.sql`: alertas del bot RPA.

`DataInitializer` completa los roles, las categorías y las cuentas base si la
base está vacía.

El backend carga automáticamente `backend/.env` al ejecutar `bootRun`
(mediante `spring.config.import=optional:file:.env[.properties]`). Cree el
archivo a partir del ejemplo y complete la contraseña real de PostgreSQL:

```powershell
Copy-Item backend\.env.example backend\.env
# Editar backend\.env: DB_USERNAME, DB_PASSWORD, JWT_SECRET y, si se desea,
# OPENAI_API_KEY.
cd backend
.\gradlew.bat bootRun
```

También puede definir las variables en la sesión de PowerShell. Estas tienen
prioridad sobre el archivo `.env`:

```powershell
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "tu_password"
$env:JWT_SECRET = "una-clave-de-al-menos-32-caracteres"
$env:OPENAI_API_KEY = "sk-..."   # opcional: sin clave se usa el respaldo local
```

> El `.env` de la raíz es para Docker Compose; el del backend es para ejecutar
> Spring Boot localmente. Ambos están ignorados por Git.

### 2. Backend

```powershell
cd backend
.\gradlew.bat bootRun
```

API en `http://localhost:8080`.

### 3. Frontend

```powershell
cd frontend
npm install
npm start
```

Aplicación en `http://localhost:4200`. El proxy de desarrollo redirige `/api`
hacia el backend.

### 4. Bot RPA

```powershell
cd bot
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python rpa_incidencias.py --once
```

El bot consulta las incidencias, detecta vencimientos o pendientes sin asignar,
registra la alerta en la plataforma y genera un reporte en `bot/reportes/`.
Ver [`bot/README.md`](bot/README.md) para configuración SMTP, ejecución
periódica y pruebas.

### Credenciales iniciales

`DataInitializer` crea estas cuentas si no existen. **Cambiarlas antes de un
entorno real** mediante las variables `APP_*_PASSWORD`.

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `Admin123*` | ADMIN |
| `tecnico` | `Tecnico123*` | TECNICO |
| `bot.rpa` | `Bot123*` | BOT |

---

## Estructura del repositorio

```
backend/           API REST Spring Boot, seguridad JWT, Flyway, IA, tablero y notificaciones
frontend/          Aplicación Angular (standalone, signals, Tailwind) + Nginx
bot/               Bot RPA en Python, reglas SLA, correo y reportes
docs/              Documentación técnica (IA, RPA, Docker, CI/CD y demo)
.github/workflows/ Pipeline de integración continua
docker-compose.yml Orquestación de PostgreSQL, backend, frontend y bot
.env.example       Variables de Docker Compose
```

## Roles

| Rol | Permisos |
|---|---|
| EMPLEADO | Registrar incidencias y consultar su estado |
| TECNICO | Atender incidencias, cambiar estados y generar análisis de IA |
| ADMIN | Gestionar usuarios, categorías, asignaciones y validar la clasificación de la IA |
| BOT | Cuenta de servicio del bot RPA: consultar incidencias y registrar alertas |

---

## Módulo de IA (resumen)

- Analiza título y descripción con Prompt Engineering.
- Sugiere categoría, prioridad, resumen, causa probable, recomendación y pasos.
- Valida la respuesta del modelo contra las categorías reales de la base de datos.
- Registra cada análisis y cada cambio de clasificación en el historial.
- Usa un clasificador local de respaldo si OpenAI no está disponible, para que
  la demostración funcione incluso sin API key.

Ver [`docs/IA_OPENAI.md`](docs/IA_OPENAI.md) para configuración, endpoints,
prompts, pruebas y consideraciones de seguridad.

---

## Módulo RPA (resumen)

- Consulta las incidencias mediante la API con una cuenta de servicio `BOT`.
- Detecta vencimientos usando `fechaLimite` o el SLA por prioridad
  (CRITICA 8 h, ALTA 24 h, MEDIA 48 h, BAJA 72 h).
- Avisa cuando una incidencia está por vencer (`BOT_HORAS_POR_VENCER`, 4 h).
- Detecta incidencias sin técnico activo; con `BOT_HORAS_PENDIENTE=0` alerta de inmediato.
- Registra cada alerta en la tabla `notificacion` y en el historial con
  `actor_tipo = BOT`.
- Envía un correo al equipo de soporte si SMTP está configurado.
- Genera reportes CSV/JSON; evita alertas duplicadas el mismo día y muestra las omitidas como `YA_REGISTRADA`.

La interfaz muestra las alertas en el detalle de cada incidencia, resalta el
actor `BOT` en el historial y ofrece una campana global para `TECNICO` y
`ADMIN` con contador de no leídas, listado reciente y aviso emergente cuando
llega una alerta nueva. Ver [`docs/RPA_PYTHON.md`](docs/RPA_PYTHON.md) y
[`bot/README.md`](bot/README.md).

---

## Tablero de control (resumen)

Ruta `/dashboard`, disponible para `TECNICO` y `ADMIN`. Consume
`GET /api/dashboard/resumen` y muestra:

- Total de incidencias, abiertas, resueltas, vencidas y sin asignar.
- Tasa de resolución y tiempo medio de resolución.
- Análisis de IA (OpenAI vs. heurístico) y alertas del bot (leídas/no leídas).
- Distribución por estado, prioridad y categoría.
- Tabla de incidencias vencidas ordenadas por fecha límite.

El cálculo se realiza en `DashboardService` a partir de las incidencias,
asignaciones vigentes, análisis de IA y notificaciones.

---

## CI/CD (resumen)

El workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) ejecuta en
paralelo:

1. Pruebas del backend contra PostgreSQL 17.
2. Build de producción del frontend.
3. Pruebas y verificación de sintaxis del bot.
4. Validación de `docker-compose.yml` y construcción de las tres imágenes.

Ver [`docs/CI_CD.md`](docs/CI_CD.md) para jobs, artefactos y publicación del
workflow. El guion completo de pruebas y exposición está en
[`docs/DEMO.md`](docs/DEMO.md).
