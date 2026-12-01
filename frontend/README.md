# Frontend — Sistema de Incidencias

Angular 22 · Tailwind CSS 4 · standalone components · signals · zoneless · lazy routes.

## Ejecutar

```bash
npm install
npm start          # http://localhost:4200
```

El backend (Spring Boot) debe estar en `http://localhost:8080`. En desarrollo `ng serve`
redirige `/api/*` al backend mediante `proxy.conf.json`, así que no necesitas configurar CORS.

Para producción, ajusta `src/environments/environment.ts` (`apiUrl`) o sirve el frontend y la API
bajo el mismo dominio.

## Estructura

```
src/app/
├── core/          modelos, servicios HTTP, interceptores (JWT + errores), guards
├── shared/ui/     badge, pagination, modal, toast, spinner, tarjeta de análisis IA
├── layout/        shell (sidebar + header responsive)
└── features/
    ├── auth/          login, registro
    ├── incidencias/   listado, detalle (historial, asignar, cambiar estado, IA, alertas), formulario
    ├── categorias/    CRUD (ADMIN)
    └── usuarios/      búsqueda, edición, rol y estado (ADMIN)
```

## Módulo de IA

El formulario de creación incluye el botón **“Analizar con IA”**, que sugiere
categoría, prioridad, resumen, causa probable, recomendación y pasos. En el
detalle de la incidencia, los técnicos y administradores pueden regenerar el
análisis y el administrador puede aplicar la clasificación sugerida.

La integración con OpenAI se configura en el backend mediante
`OPENAI_API_KEY`. Si no hay clave o el servicio falla, se usa un clasificador
local de respaldo y la interfaz lo indica. Ver `docs/IA_OPENAI.md`.

## Módulo RPA

El detalle de la incidencia muestra las **alertas automáticas** generadas por
el bot (`notificacion`) y resalta el actor `BOT` en el historial. Los técnicos
y administradores disponen además de una **campana global** con contador de no
leídas, aviso emergente para alertas nuevas y opción de marcar una o todas como
leídas.

El bot se ejecuta por separado desde `bot/`; ver `bot/README.md`.

## Roles

| Rol      | Puede                                                         |
|----------|---------------------------------------------------------------|
| EMPLEADO | Crear y ver incidencias, usar la sugerencia de IA al registrar |
| TECNICO  | Ver incidencias, cambiar su estado, generar análisis de IA y leer alertas |
| ADMIN    | Todo: asignar técnicos, categorías, usuarios y aplicar la clasificación sugerida por IA |
| BOT      | Consultar incidencias y registrar alertas (cuenta de servicio) |
