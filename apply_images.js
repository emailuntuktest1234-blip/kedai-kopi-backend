const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const sourceDir = 'C:\\Users\\User\\.gemini\\antigravity-ide\\brain\\bf2950ac-ed28-4222-aee6-6238f1f70ef7';
const targetDir = path.join(__dirname, 'uploads');
const dbPath = path.join(__dirname, 'kedai-kopi.db');

const db = new Database(dbPath);

const files = fs.readdirSync(sourceDir).filter(f => f.startsWith('menu_') && f.endsWith('.png'));

// Copy files and update DB
for (const file of files) {
  // e.g. menu_kopi_susu_gula_aren_1784477191227.png
  // Extract base name: "kopi_susu_gula_aren"
  let matchName = file.replace('menu_', '').replace(/_\d+\.png$/, '');
  
  // Format the matchName to actual DB names
  let dbName = '';
  if (matchName === 'kopi_susu_gula_aren') dbName = 'Kopi Susu Gula Aren';
  else if (matchName === 'matcha_latte') dbName = 'Matcha Latte';
  else if (matchName === 'iced_coffee_latte') dbName = 'Coffee Latte';
  else if (matchName === 'iced_coffee_butterscotch') dbName = 'Coffee Butterscotch';
  else if (matchName === 'iced_americano') dbName = 'Americano';
  else if (matchName === 'americano_honey_lemon') dbName = 'Americano Honey Lemon';
  else if (matchName === 'americano_orange') dbName = 'Americano Orange';
  else if (matchName === 'mont_blanc') dbName = 'Mont Blanc';
  else if (matchName === 'espresso') dbName = 'Espresso';
  else if (matchName === 'cafe_latte') dbName = 'Cafe Latte';
  else if (matchName === 'croissant') dbName = 'Croissant Butter';
  else if (matchName === 'iced_macchiato') dbName = 'Iced Caramel Macchiato';

  if (dbName) {
    // Copy the file
    fs.copyFileSync(path.join(sourceDir, file), path.join(targetDir, file));
    console.log(`Copied ${file} -> uploads/`);
    
    // Update DB
    const info = db.prepare(`UPDATE menu_items SET image_url = ? WHERE name = ?`).run(`/uploads/${file}`, dbName);
    if (info.changes > 0) {
      console.log(`Updated DB for ${dbName}`);
    } else {
      console.log(`WARN: Item ${dbName} not found in DB!`);
    }
  }
}

console.log("Done updating images!");
