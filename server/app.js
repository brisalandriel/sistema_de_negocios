// Servidor HTTP sin dependencias: API REST en /api + archivos de la web.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from './db.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATIC = { '/': ['index.html', 'text/html; charset=utf-8'], '/src/app.js': ['src/app.js', 'text/javascript'], '/src/logic.js': ['src/logic.js', 'text/javascript'] };

const body = req => new Promise((ok, fail) => {
  let s = ''; req.on('data', c => { s += c; if (s.length > 1e6) { fail(new S.HttpError(413, 'Cuerpo muy grande')); req.destroy(); } });
  req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { fail(new S.HttpError(400, 'JSON inválido')); } });
});

export function createApp(db) {
  return http.createServer(async (req, res) => {
    const send = (code, data, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type }); res.end(type === 'application/json' ? JSON.stringify(data) : data); };
    try {
      const { pathname } = new URL(req.url, 'http://x'), m = req.method;
      if (m === 'GET' && STATIC[pathname]) return send(200, fs.readFileSync(path.join(ROOT, STATIC[pathname][0])), STATIC[pathname][1]);
      let r;
      if (pathname === '/api/health' && m === 'GET') return send(200, { ok: true });
      if (pathname === '/api/productos' && m === 'GET') return send(200, S.listProductos(db));
      if (pathname === '/api/productos' && m === 'POST') return send(201, S.addProducto(db, await body(req)));
      if ((r = pathname.match(/^\/api\/productos\/(\d+)\/stock$/)) && m === 'POST') return send(200, S.reponer(db, +r[1], (await body(req)).cantidad));
      if ((r = pathname.match(/^\/api\/productos\/(\d+)$/)) && m === 'DELETE') { S.delProducto(db, +r[1]); return send(200, { ok: true }); }
      if (pathname === '/api/clientes' && m === 'GET') return send(200, S.listClientes(db));
      if (pathname === '/api/clientes' && m === 'POST') return send(201, S.addCliente(db, await body(req)));
      if (pathname === '/api/ventas' && m === 'GET') return send(200, S.listVentas(db));
      if (pathname === '/api/ventas' && m === 'POST') return send(201, S.crearVenta(db, await body(req)));
      if (pathname === '/api/resumen' && m === 'GET') return send(200, S.getResumen(db));
      send(404, { error: 'No encontrado' });
    } catch (e) {
      if (e instanceof S.HttpError) return send(e.status, { error: e.message });
      console.error(e); send(500, { error: 'Error interno' });
    }
  });
}
