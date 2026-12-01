# Pruebas y demostración

Guía para validar el sistema completo y presentarlo en la exposición final.

## 1. Preparación

### Opción A: Docker (recomendada)

```powershell
Copy-Item .env.example .env
# Editar .env: POSTGRES_PASSWORD, DB_PASSWORD y JWT_SECRET.
docker compose up --build -d
docker compose ps
```

Espere a que `db`, `backend` y `frontend` estén saludables. Abra
`http://localhost:4200`.

### Opción B: local

1. PostgreSQL con la base `sistema_incidencias_db`.
2. Backend: crear `backend/.env` desde `backend/.env.example` y ejecutar
   `cd backend; .\gradlew.bat bootRun`. El archivo `.env` se carga
   automáticamente.
3. Frontend: `cd frontend; npm start`.
4. Bot: `cd bot; python rpa_incidencias.py --once`.

## 2. Cuentas de demostración

| Usuario | Contraseña | Rol | Uso en la demo |
|---|---|---|---|
| `admin` | `Admin123*` | ADMIN | Validar clasificación, asignar técnicos, ver tablero |
| `tecnico` | `Tecnico123*` | TECNICO | Atender incidencias, cambiar estados, ver tablero |
| `bot.rpa` | `Bot123*` | BOT | Cuenta de servicio del bot (no se usa en la interfaz) |

## 3. Guion de demostración (10–15 minutos)

### Paso 1 — Registro de una incidencia

1. Inicie sesión como `admin` o cree una cuenta nueva desde **Crear cuenta**
   (rol EMPLEADO).
2. Vaya a **Incidencias → Nueva incidencia**.
3. Complete:
   - Título: `No hay conexión a internet en el laboratorio 3`
   - Descripción: `Desde las 8:00 el wifi del laboratorio 3 no conecta. Afecta a 25 estudiantes.`
   - Categoría: `Red y conectividad`
   - Prioridad: `ALTA`
4. Guarde. El sistema genera el código `INC-AAAA-XXXX` y calcula la fecha
   límite según el SLA (ALTA = 24 h).

**Resultado esperado:** la incidencia aparece en el listado en estado
`PENDIENTE` y sin técnico.

### Paso 2 — Análisis con IA

1. Abra el detalle de la incidencia.
2. Pulse **Analizar con IA**.
3. Observe categoría y prioridad sugeridas, resumen, causa probable,
   recomendación y pasos.

**Resultado esperado:** si `OPENAI_API_KEY` está configurada, el origen es
`OPENAI`; si no, `HEURISTICO` con una advertencia visible. En ambos casos el
análisis queda registrado en `analisis_ia` y en el historial.

### Paso 3 — Validación de la clasificación

1. Como `admin`, revise la sugerencia.
2. Pulse **Aplicar clasificación** (o ajuste categoría/prioridad).
3. Verifique que la fecha límite se recalcula si cambió la prioridad.

**Resultado esperado:** el historial muestra el cambio con el usuario que lo
aplicó. La IA solo recomienda; el administrador decide.

### Paso 4 — Asignación y atención

1. Como `admin`, asigne la incidencia a `Tecnico de soporte`.
2. Cierre sesión e inicie como `tecnico`.
3. Cambie el estado a `EN_PROCESO` y luego a `RESUELTA` con un comentario.

**Resultado esperado:** cada cambio queda en el historial; la fecha de
resolución se registra y el tablero actualiza sus indicadores.

### Paso 5 — Automatización RPA

Con el backend en ejecución:

```powershell
cd bot
python rpa_incidencias.py --once
```

Para forzar una alerta, cree una incidencia `CRITICA` y espere el SLA de 8 h,
o ejecute el bot con una incidencia cuya `fecha_limite` ya pasó.

**Resultado esperado:**

- La alerta aparece en la campana global, en el detalle de la incidencia y en
  `GET /api/notificaciones`.
- El historial registra el actor `BOT`.
- Se generan `bot/reportes/rpa_incidencias_*.csv` y `.json`.
- Si SMTP está configurado, se envía el correo.
- Una segunda ejecución el mismo día no duplica la alerta (idempotencia).
- Las alertas `PENDIENTE` (sin técnico) y `POR_VENCER` (próxima a vencer) se
  distinguen con colores en la campana.

### Paso 6 — Tablero de control

1. Inicie sesión como `admin` o `tecnico`.
2. Abra **Tablero**.

**Resultado esperado:** tarjetas con total, abiertas, vencidas, sin asignar,
tasa de resolución, tiempo medio, análisis de IA y alertas del bot; barras por
estado, prioridad y categoría; tabla de incidencias vencidas prioritarias.

### Paso 7 — Seguridad y roles

1. Cree una cuenta EMPLEADO y confirme que no ve **Tablero**, **Categorías** ni
   **Usuarios**.
2. Intente acceder a `/dashboard` directamente: el guard redirige.
3. Verifique que el bot no puede cambiar estados ni asignar técnicos.

## 4. Pruebas automatizadas

```powershell
# Backend (requiere PostgreSQL)
cd backend
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/sistema_incidencias_db"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "tu_password"
.\gradlew.bat test

# Frontend
cd ..\frontend
npm run build

# Bot
cd ..\bot
python -m unittest discover -s tests -v
```

Cobertura funcional de las pruebas:

| Módulo | Qué se prueba |
|---|---|
| Backend | Contexto Spring, seguridad de contraseñas, clasificador heurístico, prompts, cliente OpenAI, servicio de IA, notificaciones y tablero. |
| Frontend | Compilación de producción y rutas lazy. |
| Bot | Reglas SLA, detección de vencimientos, pendientes sin técnico, parseo de fechas e inmutabilidad de alertas. |

## 5. Verificación rápida de la API

```powershell
$login = Invoke-RestMethod -Method POST -Uri http://localhost:8080/api/auth/login `
  -ContentType "application/json" `
  -Body '{"username":"tecnico","password":"Tecnico123*"}'
$headers = @{ Authorization = "Bearer $($login.token)" }

Invoke-RestMethod -Uri http://localhost:8080/api/incidencias -Headers $headers
Invoke-RestMethod -Uri http://localhost:8080/api/dashboard/resumen -Headers $headers
```

## 6. Lista de comprobación final

- [ ] `docker compose up --build` levanta los cuatro servicios.
- [ ] Flyway aplica V1, V2, V2.1 y V3 sin errores.
- [ ] Las cuentas base permiten iniciar sesión.
- [ ] Se crea una incidencia y se calcula su fecha límite.
- [ ] El análisis de IA se muestra y se persiste.
- [ ] El administrador aplica la clasificación y queda en el historial.
- [ ] La asignación y los cambios de estado funcionan.
- [ ] El bot registra alertas sin duplicarlas y genera reportes.
- [ ] La campana muestra las alertas nuevas y permite marcarlas como leídas.
- [ ] El tablero muestra indicadores coherentes.
- [ ] Los roles restringen el acceso correctamente.
- [ ] Backend, frontend y bot pasan sus pruebas.
- [ ] El pipeline de GitHub Actions está publicado y en verde.

## 7. Limpieza

```powershell
docker compose down          # conserva datos
docker compose down -v       # elimina base y reportes
```

En local, detenga el backend y el frontend con `Ctrl+C` y elimine
`bot/reportes/` si desea reiniciar la demostración.
