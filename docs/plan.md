# Plan técnico

**Arquitectura:** una aplicación Node.js (sin dependencias externas) que expone una **API REST** y sirve el frontend. Base de datos **SQLite** (`node:sqlite`, incluido en Node 22).

```
Navegador (index.html + src/app.js)  ──fetch──▶  API REST (server/app.js)  ──▶  Servicios + SQLite (server/db.js)
                                                                                       └─ reglas puras (src/logic.js)
```

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Dominio | `src/logic.js` | IVA, ganancia, validación y cálculo de ventas, stock bajo, resumen (puro, testeable) |
| Datos/servicios | `server/db.js` | Esquema, semilla, validación de entradas, transacciones |
| API | `server/app.js` | Rutas HTTP, códigos de estado, manejo de errores, archivos estáticos |
| UI | `src/app.js` | Vistas y llamadas a la API |
| Tests | `tests/*.test.js` | Dominio (6) y API de punta a punta (6) con `node:test` |

## Endpoints
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servicio |
| GET / POST | `/api/productos` | Listar / crear producto |
| POST | `/api/productos/:id/stock` | Reponer stock `{cantidad}` |
| DELETE | `/api/productos/:id` | Eliminar producto |
| GET / POST | `/api/clientes` | Listar / crear cliente |
| GET / POST | `/api/ventas` | Historial / registrar venta `{clienteId, items:[{id,cant}]}` |
| GET | `/api/resumen` | KPIs (ventas, IVA, ganancia, margen) y stock bajo |

Errores: `400` validación o stock insuficiente, `404` no encontrado, `500` interno.

## Modelo de datos
`productos(id, nombre, categoria, costo, precio, iva, stock, minimo)` · `clientes(id, nombre, tel)` · `ventas(id, fecha, cliente_id → clientes, lineas JSON, total, neto, iva, ganancia)`.

## Decisiones
1. Reglas de negocio puras separadas de HTTP y de la BD: se testean sin servidor.
2. La venta corre en una **transacción**: valida todo, descuenta stock y guarda, o revierte (`ROLLBACK`).
3. El servidor valida siempre; el frontend no es de confianza.
4. Un solo servicio sirve web y API: un único enlace público y sin problemas de CORS.
5. SQLite: simple y sin servicios externos. En el plan gratuito de Render el disco es efímero, por lo que la BD se reinicia con datos de ejemplo al reiniciar. Para persistencia real se reemplaza `db.js` por PostgreSQL.

## Tareas (un commit por tarea, rojo-verde-refactor)
1 cálculo de línea → 2 venta y stock → 3 rechazo atómico → 4 stock bajo → 5 resumen → 6 esquema SQLite → 7 endpoints de productos → 8 endpoint de ventas transaccional → 9 clientes y resumen → 10 frontend → 11 despliegue.
