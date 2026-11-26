import { openDb } from './db.js';
import { createApp } from './app.js';
const port = process.env.PORT || 3000;
createApp(openDb(process.env.DB_FILE || 'data/negocio.db')).listen(port, () => console.log(`Sistema en http://localhost:${port}`));
