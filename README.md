# 🛒 Gestión de Negocio

Sistema web con **API REST + base de datos SQLite** para administrar un comercio: productos, stock, ventas, clientes, IVA y ganancia.

🔗 **Sistema en vivo:** `https://TU-SERVICIO.onrender.com`  ← reemplazar
> En el plan gratuito el servicio "duerme" tras un rato sin uso; la primera carga puede tardar ~30 s.

## Funciones
Productos por categoría · alertas de stock bajo · ventas con carrito (transaccionales) · IVA 21 / 10,5 / 0 % · ganancia y margen · clientes · historial · respaldo JSON.

## Ejecutar localmente (Node 22.13+)
```bash
npm test     # 12 tests (dominio + API)
npm start    # http://localhost:3000
```
No requiere `npm install`: no hay dependencias.

## Estructura
```
index.html        interfaz
src/logic.js      reglas de negocio puras
src/app.js        frontend (consume la API)
server/db.js      SQLite + servicios
server/app.js     API REST + archivos estáticos
tests/            tests automáticos
docs/             especificación y plan técnico (endpoints, modelo de datos)
```

## Documentación
[Especificación](docs/spec.md) · [Plan técnico y endpoints](docs/plan.md)
