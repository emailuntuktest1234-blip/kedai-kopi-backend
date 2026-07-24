const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const sourceDir = 'C:\\Users\\User\\.gemini\\antigravity-ide\\brain\\81b39076-457c-481b-a442-87298ecd07a3';
const targetDir = path.join(__dirname, 'uploads');
const dbPath = path.join(__dirname, 'kedai-kopi.db');

const db = new Database(dbPath);

const imageMap = [
  // Kopi Dingin - injection cup 400ml, NO LID
  { file: 'kd_coffee_butterscotch_1784683249357.png',  dbName: 'Coffee Butterscotch',  category: 'Kopi Dingin' },
  { file: 'kd_coffee_latte_1784683259569.png',          dbName: 'Coffee Latte',          category: 'Kopi Dingin' },
  { file: 'kd_kopi_susu_gula_aren_1784683271391.png',   dbName: 'Kopi Susu Gula Aren',   category: 'Kopi Dingin' },
  { file: 'kd_matcha_latte_1784683294671.png',          dbName: 'Matcha Latte',          category: 'Kopi Dingin' },
  { file: 'kd_mont_blanc_1784683304582.png',            dbName: 'Mont Blanc',            category: 'Kopi Dingin' },

  // Kopi Panas - paper cup 8oz, NO LID
  { file: 'kp_espresso_1784683314255.png',              dbName: 'Espresso',              category: 'Kopi Panas' },
  { file: 'kp_americano_1784683331666.png',             dbName: 'Americano',             category: 'Kopi Panas' },
  { file: 'kp_cafe_latte_1784683341358.png',            dbName: 'Cafe Latte',            category: 'Kopi Panas' },
  { file: 'kp_cappuccino_1784683351088.png',            dbName: 'Cappuccino',            category: 'Kopi Panas' },
  { file: 'kp_flat_white_1784683365994.png',            dbName: 'Flat White',            category: 'Kopi Panas' },
];

let ok = 0, warn = 0;

for (const { file, dbName, category } of imageMap) {
  const src = path.join(sourceDir, file);
  const dst = path.join(targetDir, file);

  if (!fs.existsSync(src)) {
    console.log(`WARN: Source file not found: ${file}`);
    warn++;
    continue;
  }

  fs.copyFileSync(src, dst);

  const info = db.prepare(
    `UPDATE menu_items SET image_url = ? WHERE name = ? AND category = ?`
  ).run(`/uploads/${file}`, dbName, category);

  if (info.changes > 0) {
    console.log(`✅  ${dbName} (${category})`);
    ok++;
  } else {
    console.log(`⚠️  NOT FOUND: "${dbName}" in "${category}"`);
    warn++;
  }
}

console.log(`\nDone! ${ok} updated, ${warn} warnings.`);
