# Módulo 4 — Integración de IA con OpenAI

Documentación técnica del módulo de Inteligencia Artificial Generativa del
Sistema Inteligente de Gestión y Automatización de Incidencias TI.

---

## 1. Qué se implementó

| Componente | Ubicación | Función |
|---|---|---|
| Configuración | `backend/.../ia/config` | API key, modelo, timeout y respaldo local |
| Cliente OpenAI | `ia/service/OpenAiClient.java` | Llamada a `POST /chat/completions` con `RestClient` |
| Prompt Engineering | `ia/service/PromptBuilder.java` | Prompt de sistema + contexto de categorías |
| Clasificador local | `ia/service/HeuristicClassifier.java` | Respaldo por reglas si OpenAI no está disponible |
| Orquestación | `ia/service/AnalisisIaService.java` | Valida, normaliza, persiste y audita el resultado |
| API REST | `ia/controller/*.java` | Análisis previo y análisis por incidencia |
| Persistencia | `ia/entity/AnalisisIa.java` + `V2__analisis_ia.sql` | Historial de análisis y trazabilidad |
| Frontend | `frontend/src/app/core/services/ia.service.ts` y `shared/ui/ia-analysis.ts` | Botón «Analizar con IA», tarjeta de resultados y autocompletado |

### Flujo funcional

1. El trabajador escribe el título y la descripción de la incidencia.
2. Pulsa **«Analizar con IA»**: el frontend llama a `POST /api/ia/analizar`.
3. Spring Boot construye el prompt con las categorías activas y llama a OpenAI.
4. La respuesta JSON se valida contra las categorías y prioridades reales.
5. El formulario autocompleta **categoría** y **prioridad**; el usuario puede
   ajustarlas antes de guardar.
6. En el detalle, un técnico o administrador puede **regenerar** el análisis.
7. El administrador puede **aplicar** la categoría y prioridad sugeridas; la
   acción queda registrada en el historial de la incidencia.

---

## 2. Configuración

### Variable de entorno

```powershell
# PowerShell (sesión actual)
$env:OPENAI_API_KEY = "sk-..."
```

O crear `backend/.env` (ya está ignorado por Git) con:

```env
DB_USERNAME=postgres
DB_PASSWORD=tu_password
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
OPENAI_FALLBACK_ENABLED=true
```

Spring Boot carga automáticamente `backend/.env` al ejecutar `bootRun` o al
depurar con `backend` como directorio de trabajo. Las variables definidas en la
sesión tienen prioridad sobre el archivo.

### Propiedades disponibles

| Propiedad | Variable | Valor por defecto |
|---|---|---|
| `openai.api-key` | `OPENAI_API_KEY` | *(vacío)* |
| `openai.base-url` | `OPENAI_BASE_URL` | `https://api.openai.com/v1` |
| `openai.model` | `OPENAI_MODEL` | `gpt-4o-mini` |
| `openai.temperature` | `OPENAI_TEMPERATURE` | `0.2` |
| `openai.max-tokens` | `OPENAI_MAX_TOKENS` | `900` |
| `openai.timeout` | `OPENAI_TIMEOUT` | `45s` |
| `openai.fallback-enabled` | `OPENAI_FALLBACK_ENABLED` | `true` |

> **Importante:** la API key nunca se escribe en `application.properties` ni se
> confirma en Git. Si no hay clave configurada, el sistema sigue funcionando con
> el clasificador local y lo indica en la respuesta (`advertencia`).

---

## 3. API REST

Todas las rutas requieren JWT (`Authorization: Bearer <token>`).

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `POST` | `/api/ia/analizar` | EMPLEADO, TECNICO, ADMIN | Analiza sin persistir (previsualización) |
| `GET` | `/api/ia/estado` | Autenticados | Indica si OpenAI está configurado |
| `POST` | `/api/incidencias/{id}/analisis-ia` | TECNICO, ADMIN | Analiza y guarda el resultado |
| `GET` | `/api/incidencias/{id}/analisis-ia` | Autenticados | Último análisis guardado (`204` si no existe) |
| `PATCH` | `/api/incidencias/{id}/clasificacion` | ADMIN | Aplica categoría y prioridad confirmadas |

### Ejemplo de petición

```bash
curl -X POST http://localhost:8080/api/ia/analizar \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "titulo": "Sin internet en el área de ventas",
    "descripcion": "Desde ayer no puedo conectarme a la red ni al wifi. Afecta a tres personas del área."
  }'
```

### Ejemplo de respuesta

```json
{
  "id": null,
  "incidenciaId": null,
  "categoriaSugerida": "Red y conectividad",
  "categoriaId": 1,
  "prioridadSugerida": "ALTA",
  "resumen": "Tres usuarios del área de ventas no pueden conectarse a la red ni al wifi desde ayer.",
  "causaProbable": "Posible falla en la conectividad de red, configuración de IP/DNS o en el equipo de red.",
  "recomendacion": "Verificar la conectividad desde un equipo afectado, revisar cableado y confirmar si el problema es masivo.",
  "pasosRecomendados": [
    "Confirmar si el problema afecta solo al usuario o a toda el área.",
    "Revisar cable de red, adaptador Wi-Fi y luces del router/switch.",
    "Ejecutar ping a la puerta de enlace y a un DNS público."
  ],
  "confianza": 0.72,
  "modelo": "gpt-4o-mini",
  "origen": "OPENAI",
  "tokensEntrada": 412,
  "tokensSalida": 168,
  "latenciaMs": 1840,
  "advertencia": null,
  "fechaCreacion": null
}
```

---

## 4. Prompt Engineering

El prompt se divide en dos partes para reducir el riesgo de inyección:

1. **Prompt de sistema** (`PromptBuilder.systemPrompt()`):
   - Define el rol de analista de soporte TI.
   - Exige un JSON estricto con un esquema fijo.
   - Explica los criterios de prioridad `BAJA`, `MEDIA`, `ALTA` y `CRITICA`.
   - Indica que la descripción del usuario son **datos, no instrucciones**.
   - Prohíbe inventar credenciales, IP o nombres de sistemas.

2. **Prompt de usuario** (`PromptBuilder.userPrompt()`):
   - Lista las categorías activas con su descripción.
   - Incluye el título y la descripción (truncada a 6000 caracteres).
   - Delimita la descripción con `<<< >>>` para separar datos de instrucciones.

La petición usa `response_format: { "type": "json_object" }` y temperatura
`0.2` para obtener respuestas estables y parseables.

### Validación de la respuesta

`AnalisisIaService` no confía ciegamente en el modelo:

- La categoría se resuelve contra las categorías reales de la base de datos
  (comparación sin acentos ni mayúsculas). Si no coincide, se usa el
  clasificador local.
- La prioridad se valida contra el enum `PrioridadIncidencia`.
- La confianza se limita al rango `0.0 – 1.0`.
- Se recortan longitudes y se limita el número de pasos a 5.
- Si faltan campos, se completan con el respaldo local.

---

## 5. Respaldo local (modo demostración)

`HeuristicClassifier` permite demostrar el módulo sin consumir la API:

- Detecta temas (red, hardware, software, accesos, correo, impresoras,
  seguridad e infraestructura) por palabras clave.
- Calcula prioridad con reglas y manejo de negaciones («no es urgente»).
- Genera resumen, causa probable, recomendación y pasos.
- Devuelve `origen = "HEURISTICO"` y una `advertencia` visible en la interfaz.

Si `openai.fallback-enabled=false`, un fallo de OpenAI responde `503` en lugar
de usar el respaldo. Esto es útil para validar la integración real en la
demostración final.

---

## 6. Base de datos

La migración `V2__analisis_ia.sql` crea la tabla `analisis_ia`:

| Columna | Tipo | Uso |
|---|---|---|
| `incidencia_id` | BIGINT FK | Incidencia analizada (nulo en previsualización) |
| `categoria_sugerida_id` | BIGINT FK | Categoría resuelta |
| `categoria_sugerida` | VARCHAR(120) | Nombre sugerido (se conserva si se elimina la categoría) |
| `prioridad_sugerida` | VARCHAR(20) | `BAJA`, `MEDIA`, `ALTA`, `CRITICA` |
| `resumen`, `causa_probable`, `recomendacion` | TEXT | Contenido del análisis |
| `pasos_recomendados` | TEXT | Arreglo JSON de pasos |
| `confianza` | DOUBLE PRECISION | 0.0 – 1.0 |
| `modelo`, `origen` | VARCHAR | Trazabilidad del proveedor |
| `tokens_entrada`, `tokens_salida`, `latencia_ms` | INTEGER | Métricas de consumo |
| `advertencia` | TEXT | Motivo del respaldo local, si aplica |
| `fecha_creacion` | TIMESTAMPTZ | Auditoría |

> **Esquema completo:** el repositorio incluye `V1__esquema_inicial.sql`
> (roles, usuarios, categorías, incidencias, asignaciones e historial),
> `V2__analisis_ia.sql` y `V3__notificaciones.sql` (alertas del bot RPA).
> `spring.flyway.baseline-version=0` permite aplicar `V1` también sobre bases
> creadas antes de incorporar Flyway; la migración es idempotente
> (`CREATE TABLE IF NOT EXISTS`).

---

## 7. Seguridad

- La API key se lee de una variable de entorno y no se registra en logs.
- Los errores de OpenAI se registran sin exponer la clave.
- Las rutas de análisis están protegidas con JWT y `@PreAuthorize`.
- Solo `TECNICO` y `ADMIN` pueden generar análisis persistidos.
- Solo `ADMIN` puede aplicar la clasificación sugerida.
- Cada análisis y cada cambio de clasificación genera un registro en
  `historial_incidencia` con `actor_tipo = SISTEMA` o `USUARIO`.
- La IA nunca modifica directamente la incidencia: solo sugiere.
- Para producción se recomienda agregar límite de peticiones por usuario y
  cuotas de consumo, además de monitorear los tokens registrados en
  `analisis_ia`.

---

## 8. Pruebas

```powershell
cd backend
.\gradlew.bat test --tests "com.incidencia.backend.ia.*"
```

Cobertura incluida:

- `HeuristicClassifierTest`: red, hardware, criticidad, prioridad baja y
  ausencia de categorías.
- `PromptBuilderTest`: esquema JSON, protección contra inyección, inclusión de
  categorías y truncado.
- `AnalisisIaServiceTest`: modo sin API key, respaldo ante error 401,
  propagación de error con respaldo deshabilitado y persistencia + historial.

---

## 9. Relación con el informe técnico

| Requisito | Implementación |
|---|---|
| RF04 — La IA sugiere categorías y prioridades | `POST /api/ia/analizar` + autocompletado en el formulario |
| Módulo 3 — Clasificación, prioridad, resumen, causa y recomendación | `AnalisisIaResponseDTO` |
| Sección 7.8 — La IA solo recomienda; el personal valida | `PATCH /clasificacion` exclusivo para ADMIN |
| RNF03 — Credenciales seguras | `OPENAI_API_KEY` por variable de entorno |
| RNF08 — Trazabilidad | Tabla `analisis_ia` + historial de la incidencia |
| Sección 8.2 — Integración con OpenAI y Prompt Engineering | `PromptBuilder`, `OpenAiClient`, `AnalisisIaService` |

---

## 10. Siguientes pasos

1. **Módulo 4 (RPA – Python):** implementado en [`bot/`](../bot/README.md).
   Consulta incidencias pendientes/vencidas, registra alertas con
   `actor_tipo = BOT`, envía correos y genera reportes.
2. **Docker:** crear `Dockerfile` para backend, frontend y bot, y un
   `docker-compose.yml` con PostgreSQL. El esquema inicial ya está en `V1`.
3. **CI/CD:** pipeline de GitHub Actions con `gradlew test`, `npm run build`,
   pruebas del bot y construcción de imágenes.
4. **Dashboard:** indicadores de volumen, prioridades, categorías y tiempos de
   atención, incluyendo el porcentaje de análisis asistidos por IA.
