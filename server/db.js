// Capa de datos (SQLite) y servicios. Reutiliza las reglas puras de src/logic.js.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { IVA_RATES, registrarVenta, stockBajo, resumen } from '../src/logic.js';

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const CATS = ['Almacén', 'Lácteos', 'Fiambres', 'Carnes', 'Limpieza', 'Bebidas', 'Verdulería', 'Otros'];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS productos(id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, categoria TEXT NOT NULL,
  costo REAL NOT NULL CHECK(costo>=0), precio REAL NOT NULL CHECK(precio>=0), iva REAL NOT NULL, stock REAL NOT NULL CHECK(stock>=0), minimo REAL NOT NULL);
CREATE TABLE IF NOT EXISTS clientes(id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, tel TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS ventas(id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  lineas TEXT NOT NULL, total REAL NOT NULL, neto REAL NOT NULL, iva REAL NOT NULL, ganancia REAL NOT NULL);`;

const SEED = [['Arroz 1kg', 'Almacén', 900, 1450, 21, 40, 10], ['Leche entera 1L', 'Lácteos', 800, 1300, 10.5, 30, 10],
  ['Queso cremoso kg', 'Lácteos', 5200, 8200, 10.5, 12, 4], ['Jamón cocido 100g', 'Fiambres', 900, 1500, 10.5, 25, 8],
  ['Asado kg', 'Carnes', 7000, 11000, 10.5, 20, 5], ['Detergente 750ml', 'Limpieza', 1100, 1900, 21, 18, 6],
  ['Lavandina 1L', 'Limpieza', 600, 1100, 21, 3, 6], ['Gaseosa 2.25L', 'Bebidas', 1500, 2400, 21, 24, 8]];

export function openDb(file = ':memory:') {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON;' + SCHEMA);
  if (db.prepare('SELECT COUNT(*) n FROM productos').get().n === 0) {
    const ins = db.prepare('INSERT INTO productos(nombre,categoria,costo,precio,iva,stock,minimo) VALUES(?,?,?,?,?,?,?)');
    SEED.forEach(r => ins.run(...r));
    db.prepare("INSERT INTO clientes(nombre,tel) VALUES('Consumidor final','')").run();
  }
  return db;
}

const num = (v, campo, min = 0) => { const n = Number(v); if (v === '' || v == null || !Number.isFinite(n) || n < min) throw new HttpError(400, `${campo} inválido`); return n; };
const plain = r => ({ ...r });

export const listProductos = db => db.prepare('SELECT * FROM productos ORDER BY categoria, nombre').all().map(plain);
export function addProducto(db, d = {}) {
  const nombre = String(d.nombre ?? '').trim();
  if (!nombre) throw new HttpError(400, 'Nombre requerido');
  if (!CATS.includes(d.categoria)) throw new HttpError(400, 'Categoría inválida');
  const iva = num(d.iva, 'IVA'); if (!IVA_RATES.includes(iva)) throw new HttpError(400, 'IVA inválido');
  const costo = num(d.costo, 'Costo'), precio = num(d.precio, 'Precio'), stock = num(d.stock, 'Stock'), minimo = num(d.minimo ?? 5, 'Mínimo');
  const r = db.prepare('INSERT INTO productos(nombre,categoria,costo,precio,iva,stock,minimo) VALUES(?,?,?,?,?,?,?)').run(nombre, d.categoria, costo, precio, iva, stock, minimo);
  return { id: Number(r.lastInsertRowid), nombre, categoria: d.categoria, costo, precio, iva, stock, minimo };
}
export function reponer(db, id, cantidad) {
  const n = num(cantidad, 'Cantidad', 0.0001);
  if (db.prepare('UPDATE productos SET stock=stock+? WHERE id=?').run(n, id).changes === 0) throw new HttpError(404, 'Producto no encontrado');
  return plain(db.prepare('SELECT * FROM productos WHERE id=?').get(id));
}
export function delProducto(db, id) {
  if (db.prepare('DELETE FROM productos WHERE id=?').run(id).changes === 0) throw new HttpError(404, 'Producto no encontrado');
}

export const listClientes = db => db.prepare('SELECT * FROM clientes ORDER BY nombre').all().map(plain);
export function addCliente(db, d = {}) {
  const nombre = String(d.nombre ?? '').trim(); if (!nombre) throw new HttpError(400, 'Nombre requerido');
  const tel = String(d.tel ?? '').trim();
  return { id: Number(db.prepare('INSERT INTO clientes(nombre,tel) VALUES(?,?)').run(nombre, tel).lastInsertRowid), nombre, tel };
}

const rowVenta = r => ({ id: r.id, fecha: r.fecha, clienteId: r.cliente_id, lineas: JSON.parse(r.lineas), total: r.total, neto: r.neto, iva: r.iva, ganancia: r.ganancia });
export const listVentas = db => db.prepare('SELECT * FROM ventas ORDER BY id').all().map(rowVenta);

export function crearVenta(db, { clienteId, items } = {}) {
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, 'La venta está vacía');
  if (!db.prepare('SELECT id FROM clientes WHERE id=?').get(Number(clienteId))) throw new HttpError(400, 'Cliente inexistente');
  const merged = new Map(); // unifica renglones repetidos del mismo producto
  for (const i of items) merged.set(Number(i.id), (merged.get(Number(i.id)) || 0) + Number(i.cant));
  const lista = [...merged].map(([id, cant]) => ({ id, cant }));
  const state = { seq: 1, ventas: [], productos: listProductos(db).filter(p => merged.has(p.id)) };
  db.exec('BEGIN');
  try {
    const v = registrarVenta(state, lista, Number(clienteId)); // valida y calcula (reglas de negocio)
    const upd = db.prepare('UPDATE productos SET stock=? WHERE id=?');
    state.productos.forEach(p => upd.run(p.stock, p.id));
    const r = db.prepare('INSERT INTO ventas(fecha,cliente_id,lineas,total,neto,iva,ganancia) VALUES(?,?,?,?,?,?,?)')
      .run(v.fecha, v.clienteId, JSON.stringify(v.lineas), v.total, v.neto, v.iva, v.ganancia);
    db.exec('COMMIT');
    return { ...v, id: Number(r.lastInsertRowid) };
  } catch (e) { db.exec('ROLLBACK'); throw e instanceof HttpError ? e : new HttpError(400, e.message); }
}

export const getResumen = db => ({ resumen: resumen(listVentas(db)), stockBajo: stockBajo({ productos: listProductos(db) }) });
