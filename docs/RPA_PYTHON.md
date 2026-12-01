# Módulo 4 — Automatización RPA con Python (etapa 5 de la ruta)

Documentación técnica del bot de seguimiento de incidencias y de las
notificaciones que registra en el backend.

La guía de instalación y ejecución está en [`bot/README.md`](../bot/README.md).

---

## 1. Qué se implementó

| Componente | Ubicación | Función |
|---|---|---|
| Reglas de negocio | `bot/reglas.py` | SLA por prioridad, vencimientos, próximos vencimientos y pendientes sin asignar |
| Cliente HTTP | `bot/cliente_api.py` | Login JWT, paginación de incidencias y registro de alertas |
| Notificador | `bot/notificador.py` | Envío opcional por SMTP |
| Bot | `bot/rpa_incidencias.py` | Orquestación, idempotencia, reportes y modo programado |
| Persistencia | `notificacion` (Flyway `V3`) | Historial de alertas enviadas |
| API REST | `NotificacionController` | Registro, consulta y marcado de alertas |
| Trazabilidad | `NotificacionService` | Historial con `actor_tipo = BOT` |
| Rol de servicio | `BOT` | Separa la cuenta del bot de los roles humanos |
| Frontend | `incidencia-detail.ts`, `notificacion-bell.ts` | Muestra las alertas en el detalle y en una campana global |

### Flujo

1. El bot inicia sesión con la cuenta `bot.rpa` (rol `BOT`).
2. Consulta todas las incidencias paginadas.
3. Calcula el límite de atención con `fechaLimite` o con el SLA de la prioridad.
4. Detecta vencimientos, incidencias por vencer y pendientes sin técnico.
5. Envía un correo al equipo de soporte si SMTP está configurado.
6. Registra la alerta con `POST /api/incidencias/{id}/notificaciones`.
7. El backend guarda la notificación y agrega una entrada al historial con
   `actor_tipo = BOT`.
8. El bot genera un reporte CSV/JSON y evita repetir la misma alerta el mismo
   día.

---

## 2. Reglas de negocio

### SLA por prioridad

| Prioridad | Tiempo máximo |
|---|---|
| CRITICA | 8 horas |
| ALTA | 24 horas |
| MEDIA | 48 horas |
| BAJA | 72 horas |

### Alertas

| Tipo | Condición |
|---|---|
| `VENCIMIENTO` | La incidencia no está resuelta/cerrada y superó su límite |
| `POR_VENCER` | Está dentro de las `BOT_HORAS_POR_VENCER` horas previas al límite (4 por defecto) |
| `PENDIENTE` | No tiene técnico activo y superó `BOT_HORAS_PENDIENTE` (0 por defecto = inmediato) |

Cuando varias reglas aplican, el bot envía la más urgente:
`VENCIMIENTO` > `POR_VENCER` > `PENDIENTE`. El bot **no modifica** el estado,
la categoría ni la prioridad. Solo alerta.

---

## 3. API REST

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `POST` | `/api/incidencias/{id}/notificaciones` | BOT, ADMIN | Registra una alerta y la agrega al historial |
| `GET` | `/api/incidencias/{id}/notificaciones` | Todos | Lista las alertas de una incidencia |
| `GET` | `/api/notificaciones` | TECNICO, ADMIN | Lista paginada de alertas recientes |
| `GET` | `/api/notificaciones/no-leidas` | TECNICO, ADMIN | Total de alertas no leídas |
| `PATCH` | `/api/notificaciones/{id}/leida` | TECNICO, ADMIN | Marca una alerta como leída |
| `PATCH` | `/api/notificaciones/leidas` | TECNICO, ADMIN | Marca todas las alertas pendientes como leídas |

### Ejemplo de registro

```bash
curl -X POST http://localhost:8080/api/incidencias/12/notificaciones \
  -H "Authorization: Bearer $TOKEN_BOT" \
  -H "Content-Type: application/json" \
  -d '{
    "tipo": "VENCIMIENTO",
    "canal": "EMAIL",
    "mensaje": "La incidencia INC-2026-A1B2 superó su tiempo máximo de atención por 6.3 h."
  }'
```

Si se omite `destinatarioId`, el backend usa el técnico activo de la
incidencia. Si no hay asignación, la notificación queda sin destinatario.

---

## 4. Base de datos

`V3__notificaciones.sql` crea:

| Columna | Tipo | Uso |
|---|---|---|
| `incidencia_id` | BIGINT FK | Incidencia alertada |
| `destinatario_id` | BIGINT FK | Técnico responsable (opcional) |
| `tipo` | VARCHAR(30) | `VENCIMIENTO`, `POR_VENCER`, `PENDIENTE`, `RECORDATORIO`, `REPORTE` |
| `canal` | VARCHAR(20) | `SISTEMA` o `EMAIL` |
| `mensaje` | TEXT | Detalle de la alerta |
| `leida` | BOOLEAN | Estado de lectura en la interfaz |
| `fecha_creacion` | TIMESTAMPTZ | Auditoría |

La tabla `historial_incidencia` conserva además cada alerta con
`actor_tipo = BOT`, por lo que la trazabilidad es doble: notificación e
historial.

---

## 5. Reportes

Cada ejecución genera en `bot/reportes/`:

- CSV compatible con Excel.
- JSON con el detalle completo.
- `estado_alertas.json` para la idempotencia diaria.
- `rpa.log` con la bitácora.

El reporte incluye código, título, estado, prioridad, categoría, técnico,
fechas, horas vencidas, tipo de alerta, resultado (`REGISTRADA`,
`YA_REGISTRADA`, `SIMULADA` o `ERROR`), si se registró en el sistema y si se
envió por correo. Las alertas ya registradas ese mismo día también aparecen en
el CSV/JSON como `YA_REGISTRADA`; así el reporte no queda vacío por la
idempotencia.

---

## 6. Seguridad

- La cuenta del bot tiene el rol `BOT`, sin permisos de gestión.
- Solo `BOT` y `ADMIN` pueden registrar alertas.
- El bot no puede cambiar estados ni clasificaciones.
- Las credenciales se leen de `bot/.env`, ignorado por Git.
- El correo es opcional y un fallo SMTP no interrumpe el registro de la alerta.
- La API key de OpenAI no interviene en este módulo.

---

## 7. Pruebas

```powershell
cd bot
python -m unittest discover -s tests -v
```

Cubren parseo de fechas, SLA, vencimientos, incidencias por vencer, pendientes
sin técnico, exclusión de incidencias cerradas y resumen de alertas.

Backend:

```powershell
cd backend
.\gradlew.bat test --tests "com.incidencia.backend.notificacion.*"
```

`NotificacionServiceTest` verifica el destinatario automático, el destinatario
explícito, el historial con actor `BOT`, el listado y el marcado como leída.

---

## 8. Relación con el informe técnico

| Requisito | Implementación |
|---|---|
| RF07 — Detectar incidencias que superen los tiempos | `reglas.py` + SLA por prioridad |
| RF08 — Notificaciones automáticas | SMTP + tabla `notificacion` |
| RF10 — Historial de cambios | `NotificacionService` registra `actor_tipo = BOT` |
| Módulo 4 — Consulta periódica, alertas, notificaciones y reportes | `bot/rpa_incidencias.py` |
| Sección 7.3 — Capa de automatización independiente | Carpeta `bot/` |
| Sección 7.4 — Bot en Python | Python 3.11+ con `requests` |
| Sección 8.3 — Automatización RPA | Reglas, reportes y ejecución programada |

---

## 9. Estado de los siguientes pasos

1. **Docker:** ✅ el bot se ejecuta como servicio en `docker-compose.yml` con
   `BOT_INTERVAL` y volumen para reportes.
2. **CI/CD:** ✅ GitHub Actions ejecuta `python -m unittest`, `gradlew test` y
   el build de Angular.
3. **Dashboard:** ✅ el tablero muestra alertas, vencimientos, pendientes y uso
   de IA.
4. **Notificaciones en el frontend:** ✅ campana global para `TECNICO` y `ADMIN`
   que consulta las alertas cada 15 segundos, muestra el contador de no leídas y
   lanza un aviso emergente cuando el bot registra una nueva. Para una latencia
   menor se puede evolucionar a WebSocket o SSE.
