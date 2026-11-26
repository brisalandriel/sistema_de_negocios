import { IVA_RATES, calcVenta, registrarVenta, stockBajo, resumen } from './logic.js';
const CATS = ['Almacén', 'Lácteos', 'Fiambres', 'Carnes', 'Limpieza', 'Bebidas', 'Verdulería', 'Otros'];
const api = async (url, method = 'GET', data) => {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Error del servidor'); return j;
};
let S = { productos: [], clientes: [], ventas: [] }, tab = 'dash', cart = [], msg = null, filtro = '';
const load = async () => { const [productos, clientes, ventas] = await Promise.all([api('/api/productos'), api('/api/clientes'), api('/api/ventas')]); S = { productos, clientes, ventas }; };
const m = n => '$' + Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const opt = (arr, sel) => arr.map(x => `<option ${x == sel ? 'selected' : ''}>${x}</option>`).join('');
const cli = id => (S.clientes.find(c => c.id === id) || {}).nombre || '-';
const TABS = { dash: 'Resumen', prod: 'Productos', vta: 'Nueva venta', cli: 'Clientes', hist: 'Historial' };
const table = (head, rows) => `<div class="tw"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows}</table></div>`;

const views = {
  dash() {
    const r = resumen(S.ventas), low = stockBajo(S);
    const k = (t, v) => `<div class="card kpi"><small>${t}</small><b>${v}</b></div>`;
    return `<div class="grid">${k('Ventas', r.cantidad)}${k('Total vendido', m(r.total))}${k('IVA a pagar', m(r.iva))}${k('Ganancia neta', m(r.ganancia))}${k('Margen', r.margen + '%')}</div>
    <div class="card"><h2>⚠️ Stock bajo (${low.length})</h2>${low.length ? table(['Producto', 'Stock', 'Mínimo'], low.map(p => `<tr><td>${esc(p.nombre)}</td><td class="low">${p.stock}</td><td>${p.minimo}</td></tr>`).join('')) : 'Todo el stock está en orden.'}</div>
    <div class="card"><h2>Ganancia por categoría</h2>${table(['Categoría', 'Vendido', 'Ganancia'], CATS.map(c => { const v = S.ventas.flatMap(x => x.lineas).filter(l => (S.productos.find(p => p.id === l.id) || {}).categoria === c); return v.length ? `<tr><td>${c}</td><td>${m(v.reduce((a, l) => a + l.total, 0))}</td><td>${m(v.reduce((a, l) => a + l.ganancia, 0))}</td></tr>` : ''; }).join(''))}</div>`;
  },
  prod() {
    const list = S.productos.filter(p => !filtro || p.categoria === filtro);
    return `<div class="card"><h2>Nuevo producto</h2><form data-f="prod">
      <label>Nombre<input name="nombre" required></label><label>Categoría<select name="categoria">${opt(CATS)}</select></label>
      <label>Costo neto<input name="costo" type="number" step="0.01" min="0" required></label><label>Precio final (con IVA)<input name="precio" type="number" step="0.01" min="0" required></label>
      <label>IVA %<select name="iva">${opt(IVA_RATES)}</select></label><label>Stock<input name="stock" type="number" min="0" required></label>
      <label>Mínimo<input name="minimo" type="number" min="0" value="5" required></label><button class="pri">Agregar</button></form></div>
    <div class="card"><h2>Inventario</h2><select data-a="filtro"><option value="">Todas las categorías</option>${opt(CATS, filtro)}</select>
    ${table(['Producto', 'Categoría', 'Costo', 'Precio', 'IVA', 'Margen', 'Stock', ''], list.map(p => `<tr><td>${esc(p.nombre)}</td><td>${p.categoria}</td><td>${m(p.costo)}</td><td>${m(p.precio)}</td><td>${p.iva}%</td>
      <td>${Math.round((1 - p.costo / (p.precio / (1 + p.iva / 100))) * 100)}%</td><td class="${p.stock <= p.minimo ? 'low' : ''}">${p.stock}</td>
      <td><button data-a="repo" data-id="${p.id}">+ Stock</button> <button class="del" data-a="delp" data-id="${p.id}">✕</button></td></tr>`).join(''))}</div>`;
  },
  vta() {
    const t = cart.length ? calcVenta(S, cart) : null;
    return `<div class="card"><h2>Nueva venta</h2><form data-f="add">
      <label>Producto<select name="id">${S.productos.map(p => `<option value="${p.id}">${esc(p.nombre)} — ${m(p.precio)} (stock ${p.stock})</option>`).join('')}</select></label>
      <label>Cantidad<input name="cant" type="number" min="0.01" step="0.01" value="1" required></label><button class="pri">Agregar</button></form></div>
    <div class="card"><h2>Carrito</h2>${t ? table(['Producto', 'Cant.', 'Total', ''], t.lineas.map((l, i) => `<tr><td>${esc(l.nombre)}</td><td>${l.cant}</td><td>${m(l.total)}</td><td><button class="del" data-a="quit" data-id="${i}">✕</button></td></tr>`).join('')) +
      `<p>Neto ${m(t.neto)} · IVA ${m(t.iva)} · <b>Total ${m(t.total)}</b></p>
      <form data-f="vender"><label>Cliente<select name="cliente">${S.clientes.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select></label><button class="pri">Confirmar venta</button></form>` : 'El carrito está vacío.'}</div>`;
  },
  cli() {
    return `<div class="card"><h2>Nuevo cliente</h2><form data-f="cli"><label>Nombre<input name="nombre" required></label><label>Teléfono<input name="tel"></label><button class="pri">Agregar</button></form></div>
    <div class="card"><h2>Clientes</h2>${table(['Cliente', 'Teléfono', 'Compras', 'Total comprado'], S.clientes.map(c => { const v = S.ventas.filter(x => x.clienteId === c.id); return `<tr><td>${esc(c.nombre)}</td><td>${esc(c.tel)}</td><td>${v.length}</td><td>${m(v.reduce((a, x) => a + x.total, 0))}</td></tr>`; }).join(''))}</div>`;
  },
  hist() {
    return `<div class="card"><h2>Historial de ventas</h2>${table(['N°', 'Fecha', 'Cliente', 'Detalle', 'IVA', 'Ganancia', 'Total'], [...S.ventas].reverse().map(v => `<tr><td>${v.id}</td><td>${new Date(v.fecha).toLocaleString('es-AR')}</td><td>${esc(cli(v.clienteId))}</td><td>${v.lineas.map(l => `${esc(l.nombre)} ×${l.cant}`).join(', ')}</td><td>${m(v.iva)}</td><td>${m(v.ganancia)}</td><td>${m(v.total)}</td></tr>`).join(''))}
    <p><button data-a="export">⬇ Exportar respaldo</button></p></div>`;
  }
};
function render() {
  document.getElementById('nav').innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-a="tab" data-id="${k}" class="${k === tab ? 'on' : ''}">${v}</button>`).join('');
  document.getElementById('app').innerHTML = (msg ? `<div class="msg ${msg.err ? 'err' : ''}">${esc(msg.t)}</div>` : '') + views[tab](); msg = null;
}
const act = async (fn, ok) => { try { await fn(); await load(); if (ok) msg = { t: ok }; } catch (e) { msg = { t: e.message, err: true }; } render(); };
document.addEventListener('submit', e => {
  e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), f = e.target.dataset.f;
  if (f === 'prod') act(() => api('/api/productos', 'POST', d), 'Producto agregado');
  if (f === 'cli') act(() => api('/api/clientes', 'POST', d), 'Cliente agregado');
  if (f === 'add') { const id = +d.id, c = cart.find(x => x.id === id); c ? c.cant += +d.cant : cart.push({ id, cant: +d.cant }); render(); }
  if (f === 'vender') act(async () => { await api('/api/ventas', 'POST', { clienteId: +d.cliente, items: cart }); cart = []; }, 'Venta registrada ✔');
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT') return; const id = +b.dataset.id, a = b.dataset.a;
  if (a === 'tab') { tab = b.dataset.id; render(); }
  if (a === 'quit') { cart.splice(id, 1); render(); }
  if (a === 'repo') { const n = +prompt('¿Cuántas unidades ingresan?', '10'); if (n > 0) act(() => api(`/api/productos/${id}/stock`, 'POST', { cantidad: n }), 'Stock actualizado'); }
  if (a === 'delp' && confirm('¿Eliminar producto?')) act(() => api(`/api/productos/${id}`, 'DELETE'), 'Producto eliminado');
  if (a === 'export') { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })); l.download = 'respaldo-negocio.json'; l.click(); }
});
document.addEventListener('change', e => { if (e.target.dataset.a === 'filtro') { filtro = e.target.value; render(); } });
act(() => { });
