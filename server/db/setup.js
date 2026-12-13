// Optional: the server creates the database by itself on first start
import db, { DB_PATH } from './index.js';

console.log(`✅ SQLite database ready at ${DB_PATH}`);
db.close();
