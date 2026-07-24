const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const sourceDir = 'C:\\Users\\User\\.gemini\\antigravity-ide\\brain\\81b39076-457c-481b-a442-87298ecd07a3';
const targetDir = path.join(__dirname, 'uploads');
const dbPath = path.join(__dirname, 'kedai-kopi.db');

const db = new Database(dbPath);

const imageMap = [
  // Non-Coffee
  { file: 'nc_chocolate_latte_1784683434094.png', dbName: 'Chocolate Latte',  category: 'Non-Coffee' },
  { file: 'nc_strawberry_milk_1784683444129.png',  dbName: 'Strawberry Milk',  category: 'Non-Coffee' },
  // Snack
  { file: 'sn_banana_cake_1784683453760.png',      dbName: 'Banana Cake',      category: 'Snack' },
  { file: 'sn_choco_cookies_1784683476676.png',    dbName: 'Choco Cookies',    category: 'Snack' },
];

let ok = 0, warn = 0;

for (const { file, dbName, category } of imageMap) {
  const src = path.join(sourceDir, file);
  const dst = path.join(targetDir, file);

  if (!fs.existsSync(src)) {
    console.log(`WARN: Source file not found: ${file}`);
    warn++; continue;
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
