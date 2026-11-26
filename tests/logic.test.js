import test from 'node:test';
import assert from 'node:assert/strict';
import { calcLinea, registrarVenta, stockBajo, resumen } from '../src/logic.js';

const base = () => ({ seq: 1, ventas: [], productos: [
  { id: 1, nombre: 'Leche', costo: 1000, precio: 1210, iva: 21, stock: 10, minimo: 3 },
  { id: 2, nombre: 'Jamón', costo: 500, precio: 1105, iva: 10.5, stock: 2, minimo: 2 }] });

test('calcula IVA, neto y ganancia de una línea', () => {
  assert.deepEqual(calcLinea({ precio: 1210, costo: 800, iva: 21 }, 2),
    { total: 2420, neto: 2000, iva: 420, ganancia: 400 });
});
test('una venta descuenta stock', () => {
  const s = base(); registrarVenta(s, [{ id: 1, cant: 4 }], 1);
  assert.equal(s.productos[0].stock, 6); assert.equal(s.ventas.length, 1);
});
test('rechaza venta sin stock y no modifica nada', () => {
  const s = base();
  assert.throws(() => registrarVenta(s, [{ id: 1, cant: 1 }, { id: 2, cant: 5 }], 1), /Stock insuficiente/);
  assert.equal(s.productos[0].stock, 10); assert.equal(s.ventas.length, 0);
});
test('rechaza venta vacía o cantidad inválida', () => {
  assert.throws(() => registrarVenta(base(), [], 1), /vacía/);
  assert.throws(() => registrarVenta(base(), [{ id: 1, cant: 0 }], 1), /inválida/);
});
test('detecta stock bajo', () => assert.deepEqual(stockBajo(base()).map(p => p.id), [2]));
test('resume ventas', () => {
  const s = base(); registrarVenta(s, [{ id: 1, cant: 1 }], 1);
  const r = resumen(s.ventas);
  assert.equal(r.total, 1210); assert.equal(r.iva, 210); assert.equal(r.ganancia, 0);
});
