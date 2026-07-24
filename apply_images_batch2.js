const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const sourceDir = 'C:\\Users\\User\\.gemini\\antigravity-ide\\brain\\81b39076-457c-481b-a442-87298ecd07a3';
const targetDir = path.join(__dirname, 'uploads');
const dbPath = path.join(__dirname, 'kedai-kopi.db');

const db = new Database(dbPath);

// Kopi Dingin - no lid injection cup images (batch 2)
const imageMap = [
  // Already generated (3 items)
  { file: 'kd_americano_1784641356983.png',           dbName: 'Americano',           category: 'Kopi Dingin' },
  { file: 'kd_americano_honey_lemon_1784641402917.png', dbName: 'Americano Honey Lemon', category: 'Kopi Dingin' },
  { file: 'kd_americano_orange_1784641435480.png',    dbName: 'Americano Orange',    category: 'Kopi Dingin' },
];

for (const { file, dbName, category } of imageMap) {
  const src = path.join(sourceDir, file);
  const dst = path.join(targetDir, file);

  if (!fs.existsSync(src)) {
    console.log(`WARN: Source file not found: ${src}`);
    continue;
  }

  fs.copyFileSync(src, dst);
  console.log(`Copied ${file} -> uploads/`);

  // Update by name AND category to avoid ambiguity (e.g. Americano exists in both Kopi Dingin & Kopi Panas)
  const info = db.prepare(
    `UPDATE menu_items SET image_url = ? WHERE name = ? AND category = ?`
  ).run(`/uploads/${file}`, dbName, category);

  if (info.changes > 0) {
    console.log(`  Updated DB: ${dbName} (${category})`);
  } else {
    console.log(`  WARN: Item "${dbName}" in "${category}" not found in DB!`);
  }
}

console.log('\nDone! Batch 2 images applied.');
