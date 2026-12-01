# Bot RPA — Seguimiento automático de incidencias

Componente de automatización (Python) del **Sistema Inteligente de Gestión y
Automatización de Incidencias TI**. Implementa el módulo 4 del informe técnico:
detección de incidencias pendientes o vencidas, generación de alertas y envío de
notificaciones al personal responsable.

---

## 1. Qué hace

| Tarea | Implementación |
|---|---|
| Consultar incidencias periódicamente | `GET /api/incidencias` con paginación |
| Detectar incidencias vencidas | `fechaLimite` o SLA por prioridad |
| Detectar incidencias por vencer | ventana previa configurable (`BOT_HORAS_POR_VENCER`) |
| Detectar pendientes sin asignar | sin técnico activo + horas configurables (`0` = inmediato) |
| Generar alertas | `POST /api/incidencias/{id}/notificaciones` |
| Registrar trazabilidad | Historial con `actor_tipo = BOT` |
| Enviar notificaciones | Correo SMTP (opcional) + registro en la plataforma |
| Elaborar reportes | CSV y JSON en `reportes/` |

### Tiempos máximos de atención (SLA)

| Prioridad | Horas |
|---|---|
| CRITICA | 8 |
| ALTA | 24 |
| MEDIA | 48 |
| BAJA | 72 |

Si la incidencia tiene `fechaLimite`, se usa esa fecha. Si no, se calcula
`fechaCreacion + SLA`.

### Reglas de alerta

1. **VENCIMIENTO:** la incidencia no está `RESUELTA`/`CERRADA` y superó su
   límite de atención.
2. **POR_VENCER:** está dentro de las `BOT_HORAS_POR_VENCER` horas previas al
   límite (4 por defecto).
3. **PENDIENTE:** no tiene técnico activo y lleva más de `BOT_HORAS_PENDIENTE`
   horas (0 por defecto, es decir, alerta inmediata).

Si una incidencia cumple varias reglas, se envía la más urgente:
`VENCIMIENTO` > `POR_VENCER` > `PENDIENTE`. El bot **no cambia el estado** de la
incidencia: solo alerta. La decisión sigue siendo del personal técnico.

---

## 2. Requisitos

- Python 3.11 o superior.
- Backend Spring Boot en ejecución.
- Base de datos migrada (Flyway `V1`, `V2`, `V2.1`, `V3`).
- Cuenta de servicio con rol `BOT` (la crea `DataInitializer` al arrancar).

---

## 3. Instalación

```powershell
cd bot
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Editar `bot/.env` con la URL del backend y las credenciales de la cuenta BOT.
Las credenciales por defecto son `bot.rpa` / `Bot123*`; cámbialas en producción.
Los umbrales de alerta se ajustan con `BOT_HORAS_PENDIENTE` (0 = aviso
inmediato) y `BOT_HORAS_POR_VENCER` (4 horas por defecto).

---

## 4. Ejecución

```powershell
# Una sola revisión (ideal para la demostración)
python rpa_incidencias.py --once

# Simulación sin registrar alertas ni enviar correos
python rpa_incidencias.py --once --dry-run

# Revisión cada 15 minutos
python rpa_incidencias.py --interval 900

# Forzar el registro aunque ya se haya alertado hoy
python rpa_incidencias.py --once --forzar

# Ignorar el correo aunque SMTP esté configurado
python rpa_incidencias.py --once --sin-email
```

Salida esperada:

```
2026-11-30 10:00:00 | INFO | rpa | Incidencias revisadas: 12 | Alertas: 3 | {'VENCIMIENTO': 2, 'PENDIENTE': 1}
2026-11-30 10:00:01 | INFO | rpa | Alerta registrada para INC-2026-A1B2 (VENCIMIENTO)
2026-11-30 10:00:01 | INFO | rpa | Reporte CSV: ...\reportes\rpa_incidencias_20261130_100001.csv
```

---

## 5. Reportes

Cada ejecución genera en `bot/reportes/`:

- `rpa_incidencias_<fecha>.csv` — reporte para Excel.
- `rpa_incidencias_<fecha>.json` — detalle estructurado.
- `estado_alertas.json` — evita duplicar la misma alerta el mismo día.
- `rpa.log` — bitácora rotativa.

Columnas del CSV: código, id, título, estado, prioridad, categoría, técnico,
fecha de creación, fecha límite, horas vencidas, tipo de alerta, resultado,
mensaje, notificación registrada, correo enviado y error. La columna `resultado`
indica `REGISTRADA`, `YA_REGISTRADA`, `SIMULADA` o `ERROR`, de modo que el
reporte no queda vacío cuando la alerta ya se había enviado ese mismo día.

---

## 6. Correo SMTP (opcional)

Configurar en `bot/.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=cuenta@dominio.com
SMTP_PASSWORD=clave-de-aplicacion
SMTP_FROM=cuenta@dominio.com
SMTP_TO=soporte@dominio.com,admin@dominio.com
SMTP_TLS=true
```

Si `SMTP_HOST` está vacío, el bot registra la alerta únicamente en la
plataforma (`canal = SISTEMA`). Si el correo se envía, registra
`canal = EMAIL`.

> Para Gmail se recomienda una **contraseña de aplicación**, no la contraseña
> normal de la cuenta.

---

## 7. Programación

### Windows Task Scheduler

```powershell
$accion = New-ScheduledTaskAction -Execute "C:\ruta\bot\.venv\Scripts\python.exe" `
  -Argument "rpa_incidencias.py --once" -WorkingDirectory "C:\ruta\bot"
$disparador = New-ScheduledTaskTrigger -Once -At (Get-Date) `
  -RepetitionInterval (New-TimeSpan -Minutes 15)
Register-ScheduledTask -TaskName "RPA-Incidencias" -Action $accion -Trigger $disparador
```

### Linux / cron

```cron
*/15 * * * * cd /opt/incidencias/bot && .venv/bin/python rpa_incidencias.py --once >> reportes/cron.log 2>&1
```

En Docker Compose el bot se ejecuta como un servicio más con `BOT_INTERVAL`
(3600 segundos por defecto) y guarda los reportes en el volumen
`incidencias-bot-reportes` (`/app/reportes`). Para una ejecución puntual:

```powershell
docker compose run --rm bot python rpa_incidencias.py --once
```

---

## 8. Pruebas

```powershell
cd bot
python -m unittest discover -s tests -v
```

Las pruebas cubren el parseo de fechas, el cálculo de SLA, la detección de
vencimientos, las incidencias por vencer, las pendientes sin técnico, la
exclusión de incidencias cerradas y el resumen de alertas. No requieren backend
ni base de datos.

---

## 9. Seguridad

- La cuenta del bot usa el rol `BOT`, separado de los roles humanos.
- El backend solo permite registrar notificaciones a `BOT` y `ADMIN`.
- El bot nunca modifica estados, categorías ni prioridades.
- Las credenciales se leen de `.env`, que está ignorado por Git.
- El historial de la incidencia conserva cada alerta con `actor_tipo = BOT`.
- El correo es opcional y no bloquea la ejecución si falla.

---

## 10. Relación con el informe técnico

| Requisito | Implementación |
|---|---|
| RF07 — Detectar incidencias que superen los tiempos | `reglas.py` + SLA por prioridad |
| RF08 — Notificaciones automáticas | `NotificadorEmail` + `notificacion` |
| RF10 — Historial de cambios | `NotificacionService` registra `actor_tipo = BOT` |
| Módulo 4 — Consulta periódica, alertas, notificaciones y reportes | `rpa_incidencias.py` |
| Sección 7.4 — Bot independiente en Python | Carpeta `bot/` |
