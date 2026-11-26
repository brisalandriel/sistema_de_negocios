# Especificación — Sistema de Gestión de Negocio

**Problema:** un comercio que vende mercadería variada (almacén, lácteos, fiambres, carnes, limpieza, bebidas) lleva stock y ventas a mano y no sabe cuánto gana ni cuánto IVA debe.

**Usuario:** el dueño/encargado del comercio.

## Requisitos funcionales
- RF1. Alta, listado, filtro por categoría y baja de productos (costo neto, precio final, IVA, stock, stock mínimo).
- RF2. Reposición de stock.
- RF3. Venta con carrito, cliente asociado y cálculo de neto, IVA y total.
- RF4. La venta descuenta stock; si no alcanza, se rechaza completa sin cambios.
- RF5. Alta de clientes y total comprado por cliente.
- RF6. Historial de ventas con IVA y ganancia por venta.
- RF7. Resumen: ventas, total, IVA a pagar, ganancia, margen, alertas de stock bajo y ganancia por categoría.
- RF8. Respaldo exportable en JSON.
- RF9. Toda la información se guarda en una base de datos mediante una API REST (ver `plan.md`).

## Reglas de negocio
- Precio de venta incluye IVA (21 %, 10,5 % o 0 %).
- neto = total / (1 + IVA/100); IVA = total − neto; ganancia = neto − costo × cantidad.
- Stock nunca negativo. Cantidades > 0.

## Fuera de alcance
Facturación electrónica (ARCA), autenticación/multiusuario, pagos online.
