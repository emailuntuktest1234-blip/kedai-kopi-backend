const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const sourceDir = 'C:\\Users\\User\\.gemini\\antigravity-ide\\brain\\81b39076-457c-481b-a442-87298ecd07a3';
const targetDir = path.join(__dirname, 'uploads');
const dbPath = path.join(__dirname, 'kedai-kopi.db');

const db = new Database(dbPath);

// Mapping: source image filename (partial) -> menu item name in DB
const imageMap = [
  { file: 'menu_americano_dingin_400ml_1784640573692.png',      dbName: 'Americano' },
  { file: 'menu_americano_honey_lemon_400ml_1784640589303.png', dbName: 'Americano Honey Lemon' },
  { file: 'menu_americano_orange_400ml_1784640602309.png',      dbName: 'Americano Orange' },
  { file: 'menu_coffee_butterscotch_400ml_1784640634963.png',   dbName: 'Coffee Butterscotch' },
  { file: 'menu_coffee_latte_400ml_1784640663148.png',          dbName: 'Coffee Latte' },
  { file: 'menu_kopi_susu_gula_aren_400ml_1784640685148.png',   dbName: 'Kopi Susu Gula Aren' },
  { file: 'menu_matcha_latte_400ml_1784640703471.png',          dbName: 'Matcha Latte' },
  { file: 'menu_mont_blanc_400ml_1784640716719.png',            dbName: 'Mont Blanc' },
];

for (const { file, dbName } of imageMap) {
  const src = path.join(sourceDir, file);
  const dst = path.join(targetDir, file);

  if (!fs.existsSync(src)) {
    console.log(`WARN: Source file not found: ${src}`);
    continue;
  }

  fs.copyFileSync(src, dst);
  console.log(`Copied ${file} -> uploads/`);

  const info = db.prepare(`UPDATE menu_items SET image_url = ? WHERE name = ?`).run(`/uploads/${file}`, dbName);
  if (info.changes > 0) {
    console.log(`  Updated DB: ${dbName}`);
  } else {
    console.log(`  WARN: Item "${dbName}" not found in DB!`);
  }
}

console.log('\nDone! Images updated for Kopi Dingin category.');
