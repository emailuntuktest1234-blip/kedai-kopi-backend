const db = require('better-sqlite3')('kedai-kopi.db');
const rows = db.prepare("SELECT name, category FROM menu_items WHERE is_active=1 ORDER BY category, name").all();
console.log(JSON.stringify(rows, null, 2));
