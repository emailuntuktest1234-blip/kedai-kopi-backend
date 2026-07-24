const db = require('better-sqlite3')('kedai-kopi.db');
db.exec(`CREATE TABLE IF NOT EXISTS shop_settings (key TEXT PRIMARY KEY, value TEXT)`);
const ins = db.prepare(`INSERT OR IGNORE INTO shop_settings (key, value) VALUES (?, ?)`);
ins.run('shop_name', 'Kedai Kopi');
ins.run('tagline', 'Semarang ☕');
ins.run('logo_url', null);
console.log('shop_settings seeded:');
console.log(db.prepare('SELECT * FROM shop_settings').all());
