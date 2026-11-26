// Lógica de negocio pura (sin DOM): se usa en el navegador y en los tests.
export const IVA_RATES = [21, 10.5, 0];
export const round = n => Math.round((n + Number.EPSILON) * 100) / 100;

// precio = precio final con IVA incluido; costo = costo neto (sin IVA) por unidad
export function calcLinea({ precio, costo, iva }, cant) {
  const total = round(precio * cant);
  const neto = round(total / (1 + iva / 100));
  return { total, neto, iva: round(total - neto), ganancia: round(neto - costo * cant) };
}

export function calcVenta(state, items) {
  const lineas = items.map(({ id, cant }) => {
    const p = state.productos.find(x => x.id === id);
    if (!p) throw new Error('Producto inexistente');
    return { id, nombre: p.nombre, cant, precio: p.precio, ...calcLinea(p, cant) };
  });
  const sum = k => round(lineas.reduce((a, l) => a + l[k], 0));
  return { lineas, total: sum('total'), neto: sum('neto'), iva: sum('iva'), ganancia: sum('ganancia') };
}

// Valida TODO antes de descontar stock (la operación es atómica).
export function registrarVenta(state, items, clienteId, fecha = new Date().toISOString()) {
  if (!items.length) throw new Error('La venta está vacía');
  for (const { id, cant } of items) {
    const p = state.productos.find(x => x.id === id);
    if (!p) throw new Error('Producto inexistente');
    if (!(cant > 0)) throw new Error('Cantidad inválida');
    if (p.stock < cant) throw new Error(`Stock insuficiente de ${p.nombre} (quedan ${p.stock})`);
  }
  const venta = { id: state.seq++, fecha, clienteId, ...calcVenta(state, items) };
  items.forEach(({ id, cant }) => { state.productos.find(x => x.id === id).stock -= cant; });
  state.ventas.push(venta);
  return venta;
}

export const stockBajo = state => state.productos.filter(p => p.stock <= p.minimo);

export function resumen(ventas) {
  const s = k => round(ventas.reduce((a, v) => a + v[k], 0));
  const total = s('total'), ganancia = s('ganancia');
  return { cantidad: ventas.length, total, neto: s('neto'), iva: s('iva'), ganancia,
    margen: total ? round((ganancia / (total - s('iva'))) * 100) : 0 };
}
