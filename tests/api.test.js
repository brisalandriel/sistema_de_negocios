import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';

const srv = createApp(openDb());
await new Promise(r => srv.listen(0, r));
const url = p => `http://localhost:${srv.address().port}${p}`;
const call = async (p, method = 'GET', data) => {
  const r = await fetch(url(p), { method, headers: { 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined });
  return { status: r.status, json: await r.json() };
};
test.after(() => srv.close());

test('health y productos de ejemplo', async () => {
  assert.equal((await call('/api/health')).status, 200);
  const r = await call('/api/productos'); assert.equal(r.status, 200); assert.ok(r.json.length >= 8);
});
test('crear producto válido e inválido', async () => {
  const ok = await call('/api/productos', 'POST', { nombre: 'Yerba 1kg', categoria: 'Almacén', costo: 2000, precio: 3200, iva: 21, stock: 10 });
  assert.equal(ok.status, 201);
  assert.equal((await call('/api/productos', 'POST', { nombre: '', categoria: 'Almacén' })).status, 400);
  assert.equal((await call('/api/productos', 'POST', { nombre: 'X', categoria: 'Almacén', costo: -1, precio: 1, iva: 21, stock: 1 })).status, 400);
});
test('una venta descuenta stock y calcula IVA/ganancia', async () => {
  const p = (await call('/api/productos')).json.find(x => x.nombre === 'Arroz 1kg');
  const v = await call('/api/ventas', 'POST', { clienteId: 1, items: [{ id: p.id, cant: 2 }] });
  assert.equal(v.status, 201); assert.equal(v.json.total, 2900); assert.equal(v.json.iva, 503.31);
  const after = (await call('/api/productos')).json.find(x => x.id === p.id);
  assert.equal(after.stock, p.stock - 2);
});
test('venta sin stock se rechaza y no cambia nada', async () => {
  const antes = (await call('/api/productos')).json;
  const [a, b] = antes;
  const v = await call('/api/ventas', 'POST', { clienteId: 1, items: [{ id: a.id, cant: 1 }, { id: b.id, cant: 99999 }] });
  assert.equal(v.status, 400); assert.match(v.json.error, /Stock insuficiente/);
  assert.deepEqual((await call('/api/productos')).json, antes);
});
test('reponer stock, clientes y resumen', async () => {
  const p = (await call('/api/productos')).json[0];
  assert.equal((await call(`/api/productos/${p.id}/stock`, 'POST', { cantidad: 5 })).json.stock, p.stock + 5);
  assert.equal((await call('/api/productos/99999/stock', 'POST', { cantidad: 5 })).status, 404);
  assert.equal((await call('/api/clientes', 'POST', { nombre: 'Ana', tel: '11-5555' })).status, 201);
  assert.equal((await call('/api/resumen')).json.resumen.cantidad >= 1, true);
});
test('ruta inexistente → 404', async () => assert.equal((await call('/api/nada')).status, 404));
