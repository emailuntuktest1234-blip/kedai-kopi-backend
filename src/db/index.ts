import Database from 'better-sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';

const dbPath = process.env.DATABASE_URL || path.join(__dirname, '../../kedai-kopi.db');
export const sqlite: Database.Database = new Database(dbPath);

// Enable WAL mode for better performance
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

// Create tables if they don't exist (DDL)
export function initDb() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'kasir' CHECK(role IN ('owner', 'kasir')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Kopi Panas', 'Kopi Dingin', 'Non-Coffee', 'Snack')),
      price REAL NOT NULL,
      description TEXT,
      image_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      hpp_per_portion REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS menu_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
      option_type TEXT NOT NULL,
      option_label TEXT NOT NULL,
      option_values TEXT NOT NULL,
      is_required INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('bahan utama', 'bahan pelengkap', 'kemasan')),
      unit_buy TEXT NOT NULL,
      price_per_unit_buy REAL NOT NULL,
      unit_use TEXT NOT NULL,
      conversion_factor REAL NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
      ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
      quantity_per_portion REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recipe_opex (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      menu_item_id INTEGER NOT NULL UNIQUE REFERENCES menu_items(id),
      labor_cost_per_portion REAL NOT NULL DEFAULT 0,
      utility_cost_per_portion REAL NOT NULL DEFAULT 0,
      packaging_cost_per_portion REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_number INTEGER,
      order_type TEXT NOT NULL DEFAULT 'dine-in' CHECK(order_type IN ('dine-in', 'takeaway')),
      status TEXT NOT NULL DEFAULT 'Baru' CHECK(status IN ('Baru', 'Diproses', 'Siap', 'Selesai')),
      total_price REAL NOT NULL DEFAULT 0,
      customer_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
      menu_item_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      hpp_per_item REAL NOT NULL DEFAULT 0,
      selected_options TEXT,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      payment_method TEXT NOT NULL CHECK(payment_method IN ('Tunai', 'QRIS', 'Transfer')),
      discount_type TEXT NOT NULL DEFAULT 'none' CHECK(discount_type IN ('percentage', 'nominal', 'none')),
      discount_value REAL NOT NULL DEFAULT 0,
      total_before_discount REAL NOT NULL,
      total_after_discount REAL NOT NULL,
      total_hpp REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_by INTEGER REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS shop_settings (
      key   TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  // Seed default shop settings if not exist
  const insertSetting = sqlite.prepare(
    `INSERT OR IGNORE INTO shop_settings (key, value) VALUES (?, ?)`
  );
  insertSetting.run('shop_name', 'Kedai Kopi');
  insertSetting.run('tagline', 'Semarang ☕');
  insertSetting.run('logo_url', null);

  // Auto-seed initial default users if users table is empty
  const userCount = (sqlite.prepare('SELECT COUNT(*) as count FROM users').get() as any).count;
  if (userCount === 0) {
    console.log('🌱 Seeding default users & menu to cloud database...');
    const ownerHash = bcrypt.hashSync('owner123', 10);
    const kasirHash = bcrypt.hashSync('kasir123', 10);

    const insertUser = sqlite.prepare(
      `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`
    );
    insertUser.run('Pak Owner', 'owner@kedaikopi.com', ownerHash, 'owner');
    insertUser.run('Barista Satu', 'kasir@kedaikopi.com', kasirHash, 'kasir');

    // Seed default menu items
    const insertMenu = sqlite.prepare(
      `INSERT INTO menu_items (name, category, price, description, is_active) VALUES (?, ?, ?, ?, 1)`
    );
    insertMenu.run('Espresso', 'Kopi Panas', 18000, 'Kopi hitam pekat, kaya aroma arabica single origin Flores');
    insertMenu.run('Americano', 'Kopi Panas', 22000, 'Espresso dicampur air panas, rasa seimbang dan bersih');
    insertMenu.run('Cappuccino', 'Kopi Panas', 28000, 'Espresso dengan milk foam lembut, tekstur kaya dan creamy');
    insertMenu.run('Cafe Latte', 'Kopi Panas', 30000, 'Espresso dengan susu segar steamed, lembut dan ringan');
    insertMenu.run('Kopi Susu Gula Aren', 'Kopi Dingin', 25000, 'Espresso dengan susu dan manisnya gula aren asli');
    insertMenu.run('Matcha Latte', 'Kopi Dingin', 32000, 'Matcha premium Jepang dengan susu segar dan es');
    insertMenu.run('Coffee Butterscotch', 'Kopi Dingin', 35000, 'Latte dengan saus butterscotch yang manis dan gurih');
    insertMenu.run('Americano Honey Lemon', 'Kopi Dingin', 28000, 'Americano segar dengan perasan lemon dan madu murni');
    insertMenu.run('Americano Orange', 'Kopi Dingin', 28000, 'Perpaduan americano dengan kesegaran sari buah jeruk');
    insertMenu.run('Mont Blanc', 'Kopi Dingin', 35000, 'Kopi dingin klasik dengan topping sweet cream yang lembut');
    insertMenu.run('Matcha Latte', 'Non-Coffee', 32000, 'Matcha premium Jepang dengan susu segar, earthy dan creamy');
    insertMenu.run('Chocolate Latte', 'Non-Coffee', 28000, 'Belgian cocoa dengan susu segar, kaya dan indulging');
    insertMenu.run('Strawberry Milk', 'Non-Coffee', 28000, 'Susu segar dengan sirup stroberi segar, manis dan fruity');
    insertMenu.run('Croissant Butter', 'Snack', 22000, 'Croissant renyah dan buttery dari oven fresh setiap pagi');
    insertMenu.run('Choco Cookies', 'Snack', 15000, 'Cookies coklat renyah dengan chocolate chips melimpah');
    console.log('✅ Cloud database initial seed complete!');
  }
}
