import bcrypt from 'bcryptjs';
import { initDb, sqlite } from './index';

async function seed() {
  console.log('🌱 Initializing database...');
  initDb();
  console.log('✅ Tables created');

  // ─── USERS ───────────────────────────────────────────────────────────────
  const ownerHash = await bcrypt.hash('owner123', 10);
  const kasirHash = await bcrypt.hash('kasir123', 10);

  sqlite.exec(`DELETE FROM transactions`);
  sqlite.exec(`DELETE FROM order_items`);
  sqlite.exec(`DELETE FROM orders`);
  sqlite.exec(`DELETE FROM recipe_opex`);
  sqlite.exec(`DELETE FROM recipes`);
  sqlite.exec(`DELETE FROM ingredients`);
  sqlite.exec(`DELETE FROM menu_options`);
  sqlite.exec(`DELETE FROM menu_items`);
  sqlite.exec(`DELETE FROM users`);

  const insertUser = sqlite.prepare(`
    INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)
  `);
  insertUser.run('Pak Owner', 'owner@kedaikopi.com', ownerHash, 'owner');
  insertUser.run('Barista Satu', 'kasir@kedaikopi.com', kasirHash, 'kasir');
  console.log('✅ Users seeded');

  // ─── MENU ITEMS ──────────────────────────────────────────────────────────
  const insertMenu = sqlite.prepare(`
    INSERT INTO menu_items (name, category, price, description, is_active) VALUES (?, ?, ?, ?, 1)
  `);

  // Kopi Panas
  const espresso = insertMenu.run('Espresso', 'Kopi Panas', 18000, 'Kopi hitam pekat, kaya aroma arabica single origin Flores');
  const americano = insertMenu.run('Americano', 'Kopi Panas', 22000, 'Espresso dicampur air panas, rasa seimbang dan bersih');
  const cappuccino = insertMenu.run('Cappuccino', 'Kopi Panas', 28000, 'Espresso dengan milk foam lembut, tekstur kaya dan creamy');
  const latteHot = insertMenu.run('Cafe Latte', 'Kopi Panas', 30000, 'Espresso dengan susu segar steamed, lembut dan ringan');
  const flatWhite = insertMenu.run('Flat White', 'Kopi Panas', 32000, 'Ristretto dengan microfoam susu, kuat dan smooth');

  // Kopi Dingin
  const kopiSusuAren = insertMenu.run('Kopi Susu Gula Aren', 'Kopi Dingin', 25000, 'Espresso dengan susu dan manisnya gula aren asli');
  const icedMatchaLatte = insertMenu.run('Matcha Latte', 'Kopi Dingin', 32000, 'Matcha premium Jepang dengan susu segar dan es');
  const icedCoffeeLatte = insertMenu.run('Coffee Latte', 'Kopi Dingin', 30000, 'Espresso dengan susu segar dan es batu');
  const icedCoffeeButterscotch = insertMenu.run('Coffee Butterscotch', 'Kopi Dingin', 35000, 'Latte dengan saus butterscotch yang manis dan gurih');
  const icedAmericano = insertMenu.run('Americano', 'Kopi Dingin', 20000, 'Espresso dengan air dingin dan es batu');
  const americanoHoneyLemon = insertMenu.run('Americano Honey Lemon', 'Kopi Dingin', 28000, 'Americano segar dengan perasan lemon dan madu murni');
  const americanoOrange = insertMenu.run('Americano Orange', 'Kopi Dingin', 28000, 'Perpaduan americano dengan kesegaran sari buah jeruk');
  const montBlanc = insertMenu.run('Mont Blanc', 'Kopi Dingin', 35000, 'Kopi dingin klasik dengan topping sweet cream yang lembut');

  // Non-Coffee
  const matchaLatte = insertMenu.run('Matcha Latte', 'Non-Coffee', 32000, 'Matcha premium Jepang dengan susu segar, earthy dan creamy');
  const chocolateLatte = insertMenu.run('Chocolate Latte', 'Non-Coffee', 28000, 'Belgian cocoa dengan susu segar, kaya dan indulging');
  const strawberryMilk = insertMenu.run('Strawberry Milk', 'Non-Coffee', 28000, 'Susu segar dengan sirup stroberi segar, manis dan fruity');

  // Snack
  const croissant = insertMenu.run('Croissant Butter', 'Snack', 22000, 'Croissant renyah dan buttery dari oven fresh setiap pagi');
  const banana = insertMenu.run('Banana Cake', 'Snack', 18000, 'Kue pisang homemade dengan tekstur moist dan legit');
  const cookies = insertMenu.run('Choco Cookies', 'Snack', 15000, 'Cookies coklat renyah dengan chocolate chips melimpah');

  console.log('✅ Menu items seeded');

  // ─── MENU OPTIONS ────────────────────────────────────────────────────────
  const insertOption = sqlite.prepare(`
    INSERT INTO menu_options (menu_item_id, option_type, option_label, option_values, is_required)
    VALUES (?, ?, ?, ?, ?)
  `);

  // For coffee drinks - temperature, size, sugar level, extra shot
  const coffeeIds = [
    espresso.lastInsertRowid, americano.lastInsertRowid, cappuccino.lastInsertRowid,
    latteHot.lastInsertRowid, flatWhite.lastInsertRowid,
    kopiSusuAren.lastInsertRowid, icedMatchaLatte.lastInsertRowid, icedCoffeeLatte.lastInsertRowid,
    icedCoffeeButterscotch.lastInsertRowid, icedAmericano.lastInsertRowid,
    americanoHoneyLemon.lastInsertRowid, americanoOrange.lastInsertRowid, montBlanc.lastInsertRowid
  ];

  for (const id of coffeeIds) {
    insertOption.run(id, 'size', 'Ukuran', JSON.stringify(['Regular (8oz)', 'Large (12oz)']), 1);
    insertOption.run(id, 'sugar_level', 'Level Gula', JSON.stringify(['Tanpa Gula', 'Less Sweet', 'Normal', 'Extra Sweet']), 0);
    insertOption.run(id, 'extra', 'Tambahan', JSON.stringify(['Extra Shot (+5rb)', 'Oat Milk (+8rb)', 'Vanilla Syrup (+5rb)', 'Hazelnut Syrup (+5rb)']), 0);
  }

  // Non-coffee
  const nonCoffeeIds = [matchaLatte.lastInsertRowid, chocolateLatte.lastInsertRowid, strawberryMilk.lastInsertRowid];
  for (const id of nonCoffeeIds) {
    insertOption.run(id, 'size', 'Ukuran', JSON.stringify(['Regular (8oz)', 'Large (12oz)']), 1);
    insertOption.run(id, 'temperature', 'Suhu', JSON.stringify(['Panas', 'Dingin']), 1);
    insertOption.run(id, 'sugar_level', 'Level Gula', JSON.stringify(['Tanpa Gula', 'Less Sweet', 'Normal', 'Extra Sweet']), 0);
  }

  console.log('✅ Menu options seeded');

  // ─── INGREDIENTS ─────────────────────────────────────────────────────────
  const insertIng = sqlite.prepare(`
    INSERT INTO ingredients (name, category, unit_buy, price_per_unit_buy, unit_use, conversion_factor)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const kopiArabica = insertIng.run('Kopi Arabica Flores', 'bahan utama', 'kg', 120000, 'gram', 1000);
  const susuUHT = insertIng.run('Susu UHT Full Cream', 'bahan utama', 'liter', 20000, 'ml', 1000);
  const gulaPasir = insertIng.run('Gula Pasir', 'bahan pelengkap', 'kg', 14000, 'gram', 1000);
  const sirupVanilla = insertIng.run('Sirup Vanilla', 'bahan pelengkap', 'botol', 45000, 'ml', 750);
  const sirupHazelnut = insertIng.run('Sirup Hazelnut', 'bahan pelengkap', 'botol', 48000, 'ml', 750);
  const sirupKaramel = insertIng.run('Sirup Karamel', 'bahan pelengkap', 'botol', 45000, 'ml', 750);
  const matchaPowder = insertIng.run('Matcha Powder Premium', 'bahan utama', 'kg', 350000, 'gram', 1000);
  const coklat = insertIng.run('Belgian Cocoa Powder', 'bahan utama', 'kg', 95000, 'gram', 1000);
  const sirupStrawberry = insertIng.run('Sirup Strawberry', 'bahan pelengkap', 'botol', 40000, 'ml', 750);
  const cup8oz = insertIng.run('Paper Cup 8oz', 'kemasan', 'pack', 35000, 'pcs', 50);
  const cup12oz = insertIng.run('Paper Cup 12oz', 'kemasan', 'pack', 45000, 'pcs', 50);
  const lid = insertIng.run('Lid / Tutup Cup', 'kemasan', 'pack', 20000, 'pcs', 100);
  const straw = insertIng.run('Sedotan Kertas', 'kemasan', 'pack', 15000, 'pcs', 200);
  const oatMilk = insertIng.run('Oat Milk', 'bahan utama', 'liter', 38000, 'ml', 1000);
  const whippedCream = insertIng.run('Whipped Cream', 'bahan pelengkap', 'kg', 55000, 'gram', 1000);
  const sirupGulaAren = insertIng.run('Gula Aren Cair', 'bahan pelengkap', 'botol', 40000, 'ml', 750);
  const sirupButterscotch = insertIng.run('Sirup Butterscotch', 'bahan pelengkap', 'botol', 55000, 'ml', 750);
  const madu = insertIng.run('Madu Murni', 'bahan pelengkap', 'botol', 60000, 'ml', 500);
  const sirupLemon = insertIng.run('Sirup Lemon', 'bahan pelengkap', 'botol', 45000, 'ml', 750);
  const sirupOrange = insertIng.run('Sirup Orange', 'bahan pelengkap', 'botol', 45000, 'ml', 750);
  const sweetCream = insertIng.run('Sweet Cream', 'bahan pelengkap', 'liter', 45000, 'ml', 1000);

  console.log('✅ Ingredients seeded');

  // ─── RECIPES ─────────────────────────────────────────────────────────────
  const insertRecipe = sqlite.prepare(`
    INSERT INTO recipes (menu_item_id, ingredient_id, quantity_per_portion) VALUES (?, ?, ?)
  `);

  // Espresso: 20g kopi, 30ml air (embedded in machine), cup8oz, lid
  insertRecipe.run(espresso.lastInsertRowid, kopiArabica.lastInsertRowid, 20);
  insertRecipe.run(espresso.lastInsertRowid, cup8oz.lastInsertRowid, 1);
  insertRecipe.run(espresso.lastInsertRowid, lid.lastInsertRowid, 1);

  // Americano: 20g kopi, cup8oz, lid
  insertRecipe.run(americano.lastInsertRowid, kopiArabica.lastInsertRowid, 20);
  insertRecipe.run(americano.lastInsertRowid, cup8oz.lastInsertRowid, 1);
  insertRecipe.run(americano.lastInsertRowid, lid.lastInsertRowid, 1);

  // Cappuccino: 18g kopi, 100ml susu, cup8oz, lid
  insertRecipe.run(cappuccino.lastInsertRowid, kopiArabica.lastInsertRowid, 18);
  insertRecipe.run(cappuccino.lastInsertRowid, susuUHT.lastInsertRowid, 100);
  insertRecipe.run(cappuccino.lastInsertRowid, cup8oz.lastInsertRowid, 1);
  insertRecipe.run(cappuccino.lastInsertRowid, lid.lastInsertRowid, 1);

  // Latte Hot: 18g kopi, 150ml susu, cup8oz, lid
  insertRecipe.run(latteHot.lastInsertRowid, kopiArabica.lastInsertRowid, 18);
  insertRecipe.run(latteHot.lastInsertRowid, susuUHT.lastInsertRowid, 150);
  insertRecipe.run(latteHot.lastInsertRowid, cup8oz.lastInsertRowid, 1);
  insertRecipe.run(latteHot.lastInsertRowid, lid.lastInsertRowid, 1);

  // Flat White: 18g kopi, 120ml susu, cup8oz, lid
  insertRecipe.run(flatWhite.lastInsertRowid, kopiArabica.lastInsertRowid, 18);
  insertRecipe.run(flatWhite.lastInsertRowid, susuUHT.lastInsertRowid, 120);
  insertRecipe.run(flatWhite.lastInsertRowid, cup8oz.lastInsertRowid, 1);
  insertRecipe.run(flatWhite.lastInsertRowid, lid.lastInsertRowid, 1);

  // Kopi Susu Gula Aren
  insertRecipe.run(kopiSusuAren.lastInsertRowid, kopiArabica.lastInsertRowid, 18);
  insertRecipe.run(kopiSusuAren.lastInsertRowid, susuUHT.lastInsertRowid, 150);
  insertRecipe.run(kopiSusuAren.lastInsertRowid, sirupGulaAren.lastInsertRowid, 30);
  insertRecipe.run(kopiSusuAren.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(kopiSusuAren.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(kopiSusuAren.lastInsertRowid, straw.lastInsertRowid, 1);

  // Matcha Latte (Iced)
  insertRecipe.run(icedMatchaLatte.lastInsertRowid, matchaPowder.lastInsertRowid, 8);
  insertRecipe.run(icedMatchaLatte.lastInsertRowid, susuUHT.lastInsertRowid, 200);
  insertRecipe.run(icedMatchaLatte.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(icedMatchaLatte.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(icedMatchaLatte.lastInsertRowid, straw.lastInsertRowid, 1);

  // Coffee Latte
  insertRecipe.run(icedCoffeeLatte.lastInsertRowid, kopiArabica.lastInsertRowid, 18);
  insertRecipe.run(icedCoffeeLatte.lastInsertRowid, susuUHT.lastInsertRowid, 150);
  insertRecipe.run(icedCoffeeLatte.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(icedCoffeeLatte.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(icedCoffeeLatte.lastInsertRowid, straw.lastInsertRowid, 1);

  // Coffee Butterscotch
  insertRecipe.run(icedCoffeeButterscotch.lastInsertRowid, kopiArabica.lastInsertRowid, 18);
  insertRecipe.run(icedCoffeeButterscotch.lastInsertRowid, susuUHT.lastInsertRowid, 150);
  insertRecipe.run(icedCoffeeButterscotch.lastInsertRowid, sirupButterscotch.lastInsertRowid, 30);
  insertRecipe.run(icedCoffeeButterscotch.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(icedCoffeeButterscotch.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(icedCoffeeButterscotch.lastInsertRowid, straw.lastInsertRowid, 1);

  // Americano
  insertRecipe.run(icedAmericano.lastInsertRowid, kopiArabica.lastInsertRowid, 20);
  insertRecipe.run(icedAmericano.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(icedAmericano.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(icedAmericano.lastInsertRowid, straw.lastInsertRowid, 1);

  // Americano Honey Lemon
  insertRecipe.run(americanoHoneyLemon.lastInsertRowid, kopiArabica.lastInsertRowid, 20);
  insertRecipe.run(americanoHoneyLemon.lastInsertRowid, madu.lastInsertRowid, 20);
  insertRecipe.run(americanoHoneyLemon.lastInsertRowid, sirupLemon.lastInsertRowid, 15);
  insertRecipe.run(americanoHoneyLemon.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(americanoHoneyLemon.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(americanoHoneyLemon.lastInsertRowid, straw.lastInsertRowid, 1);

  // Americano Orange
  insertRecipe.run(americanoOrange.lastInsertRowid, kopiArabica.lastInsertRowid, 20);
  insertRecipe.run(americanoOrange.lastInsertRowid, sirupOrange.lastInsertRowid, 30);
  insertRecipe.run(americanoOrange.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(americanoOrange.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(americanoOrange.lastInsertRowid, straw.lastInsertRowid, 1);

  // Mont Blanc
  insertRecipe.run(montBlanc.lastInsertRowid, kopiArabica.lastInsertRowid, 20);
  insertRecipe.run(montBlanc.lastInsertRowid, sweetCream.lastInsertRowid, 50);
  insertRecipe.run(montBlanc.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(montBlanc.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(montBlanc.lastInsertRowid, straw.lastInsertRowid, 1);

  // Matcha Latte: 8g matcha, 200ml susu, cup12oz, lid, straw
  insertRecipe.run(matchaLatte.lastInsertRowid, matchaPowder.lastInsertRowid, 8);
  insertRecipe.run(matchaLatte.lastInsertRowid, susuUHT.lastInsertRowid, 200);
  insertRecipe.run(matchaLatte.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(matchaLatte.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(matchaLatte.lastInsertRowid, straw.lastInsertRowid, 1);

  // Chocolate Latte: 15g cocoa, 200ml susu, 10g gula, cup12oz, lid, straw
  insertRecipe.run(chocolateLatte.lastInsertRowid, coklat.lastInsertRowid, 15);
  insertRecipe.run(chocolateLatte.lastInsertRowid, susuUHT.lastInsertRowid, 200);
  insertRecipe.run(chocolateLatte.lastInsertRowid, gulaPasir.lastInsertRowid, 10);
  insertRecipe.run(chocolateLatte.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(chocolateLatte.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(chocolateLatte.lastInsertRowid, straw.lastInsertRowid, 1);

  // Strawberry Milk: 200ml susu, 30ml sirup stroberi, cup12oz, lid, straw
  insertRecipe.run(strawberryMilk.lastInsertRowid, susuUHT.lastInsertRowid, 200);
  insertRecipe.run(strawberryMilk.lastInsertRowid, sirupStrawberry.lastInsertRowid, 30);
  insertRecipe.run(strawberryMilk.lastInsertRowid, cup12oz.lastInsertRowid, 1);
  insertRecipe.run(strawberryMilk.lastInsertRowid, lid.lastInsertRowid, 1);
  insertRecipe.run(strawberryMilk.lastInsertRowid, straw.lastInsertRowid, 1);

  console.log('✅ Recipes seeded');

  // ─── RECIPE OPEX ─────────────────────────────────────────────────────────
  const insertOpex = sqlite.prepare(`
    INSERT INTO recipe_opex (menu_item_id, labor_cost_per_portion, utility_cost_per_portion, packaging_cost_per_portion)
    VALUES (?, ?, ?, ?)
  `);

  const allMenuIds = [
    espresso.lastInsertRowid, americano.lastInsertRowid, cappuccino.lastInsertRowid,
    latteHot.lastInsertRowid, flatWhite.lastInsertRowid, kopiSusuAren.lastInsertRowid,
    icedMatchaLatte.lastInsertRowid, icedCoffeeLatte.lastInsertRowid, icedCoffeeButterscotch.lastInsertRowid,
    icedAmericano.lastInsertRowid, americanoHoneyLemon.lastInsertRowid, americanoOrange.lastInsertRowid,
    montBlanc.lastInsertRowid, matchaLatte.lastInsertRowid, chocolateLatte.lastInsertRowid, strawberryMilk.lastInsertRowid,
    croissant.lastInsertRowid, banana.lastInsertRowid, cookies.lastInsertRowid
  ];

  for (const id of allMenuIds) {
    insertOpex.run(id, 3000, 1500, 0); // labor 3rb, listrik/gas 1.5rb
  }

  console.log('✅ Recipe opex seeded');

  // ─── RECALCULATE HPP ─────────────────────────────────────────────────────
  // Fetch all recipes and recalculate hpp_per_portion for each menu item
  const menuItemsList = sqlite.prepare('SELECT id FROM menu_items').all() as { id: number }[];

  for (const item of menuItemsList) {
    const recipeRows = sqlite.prepare(`
      SELECT r.quantity_per_portion, i.price_per_unit_buy, i.conversion_factor
      FROM recipes r
      JOIN ingredients i ON r.ingredient_id = i.id
      WHERE r.menu_item_id = ?
    `).all(item.id) as { quantity_per_portion: number; price_per_unit_buy: number; conversion_factor: number }[];

    let hppBahan = 0;
    for (const row of recipeRows) {
      const pricePerUnitUse = row.price_per_unit_buy / row.conversion_factor;
      hppBahan += pricePerUnitUse * row.quantity_per_portion;
    }

    const opex = sqlite.prepare('SELECT * FROM recipe_opex WHERE menu_item_id = ?').get(item.id) as any;
    const totalOpex = opex ? (opex.labor_cost_per_portion + opex.utility_cost_per_portion + opex.packaging_cost_per_portion) : 0;

    const totalHpp = hppBahan + totalOpex;
    sqlite.prepare('UPDATE menu_items SET hpp_per_portion = ? WHERE id = ?').run(totalHpp, item.id);
  }

  console.log('✅ HPP calculated and saved');
  console.log('\n🎉 Seed complete!');
  console.log('📧 Owner: owner@kedaikopi.com / owner123');
  console.log('📧 Kasir: kasir@kedaikopi.com / kasir123');

  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
