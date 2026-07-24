import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// ─── USERS ────────────────────────────────────────────────────────────────────
export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['owner', 'kasir'] }).notNull().default('kasir'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});

// ─── MENU ITEMS ───────────────────────────────────────────────────────────────
export const menuItems = sqliteTable('menu_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  category: text('category', {
    enum: ['Kopi Panas', 'Kopi Dingin', 'Non-Coffee', 'Snack'],
  }).notNull(),
  price: real('price').notNull(),
  description: text('description'),
  imageUrl: text('image_url'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  hppPerPortion: real('hpp_per_portion').notNull().default(0),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
});

// ─── MENU OPTIONS ─────────────────────────────────────────────────────────────
export const menuOptions = sqliteTable('menu_options', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  menuItemId: integer('menu_item_id').notNull().references(() => menuItems.id),
  optionType: text('option_type').notNull(),
  optionLabel: text('option_label').notNull(),
  optionValues: text('option_values').notNull(), // JSON array
  isRequired: integer('is_required', { mode: 'boolean' }).notNull().default(false),
});

// ─── INGREDIENTS (BAHAN BAKU) ─────────────────────────────────────────────────
export const ingredients = sqliteTable('ingredients', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  category: text('category', {
    enum: ['bahan utama', 'bahan pelengkap', 'kemasan'],
  }).notNull(),
  unitBuy: text('unit_buy').notNull(),
  pricePerUnitBuy: real('price_per_unit_buy').notNull(),
  unitUse: text('unit_use').notNull(),
  conversionFactor: real('conversion_factor').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
});

// ─── RECIPES ──────────────────────────────────────────────────────────────────
export const recipes = sqliteTable('recipes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  menuItemId: integer('menu_item_id').notNull().references(() => menuItems.id),
  ingredientId: integer('ingredient_id').notNull().references(() => ingredients.id),
  quantityPerPortion: real('quantity_per_portion').notNull(),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});

// ─── RECIPE OPEX ─────────────────────────────────────────────────────────────
export const recipeOpex = sqliteTable('recipe_opex', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  menuItemId: integer('menu_item_id').notNull().unique().references(() => menuItems.id),
  laborCostPerPortion: real('labor_cost_per_portion').notNull().default(0),
  utilityCostPerPortion: real('utility_cost_per_portion').notNull().default(0),
  packagingCostPerPortion: real('packaging_cost_per_portion').notNull().default(0),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
});

// ─── ORDERS ───────────────────────────────────────────────────────────────────
export const orders = sqliteTable('orders', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tableNumber: integer('table_number'),
  orderType: text('order_type', { enum: ['dine-in', 'takeaway'] }).notNull().default('dine-in'),
  status: text('status', {
    enum: ['Baru', 'Diproses', 'Siap', 'Selesai'],
  }).notNull().default('Baru'),
  totalPrice: real('total_price').notNull().default(0),
  customerNote: text('customer_note'),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
});

// ─── ORDER ITEMS ──────────────────────────────────────────────────────────────
export const orderItems = sqliteTable('order_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderId: integer('order_id').notNull().references(() => orders.id),
  menuItemId: integer('menu_item_id').notNull().references(() => menuItems.id),
  menuItemName: text('menu_item_name').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: real('unit_price').notNull(),
  hppPerItem: real('hpp_per_item').notNull().default(0),
  selectedOptions: text('selected_options'),
  notes: text('notes'),
});

// ─── TRANSACTIONS ─────────────────────────────────────────────────────────────
export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderId: integer('order_id').notNull().references(() => orders.id),
  paymentMethod: text('payment_method', {
    enum: ['Tunai', 'QRIS', 'Transfer'],
  }).notNull(),
  discountType: text('discount_type', {
    enum: ['percentage', 'nominal', 'none'],
  }).notNull().default('none'),
  discountValue: real('discount_value').notNull().default(0),
  totalBeforeDiscount: real('total_before_discount').notNull(),
  totalAfterDiscount: real('total_after_discount').notNull(),
  totalHpp: real('total_hpp').notNull().default(0),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  createdBy: integer('created_by').references(() => users.id),
});
