import { Router, Response } from 'express';
import { sqlite } from '../db';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireOwner } from '../middleware/rbac';

const router = Router();

// GET /api/ingredients
router.get('/', authenticateToken, (_req: AuthRequest, res: Response) => {
  const items = sqlite.prepare('SELECT * FROM ingredients ORDER BY category, name').all();
  return res.json(items);
});

// GET /api/ingredients/:id
router.get('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const item = sqlite.prepare('SELECT * FROM ingredients WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Bahan tidak ditemukan' });
  return res.json(item);
});

// POST /api/ingredients — owner only
router.post('/', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { name, category, unitBuy, pricePerUnitBuy, unitUse, conversionFactor } = req.body;

  if (!name || !category || !unitBuy || !pricePerUnitBuy || !unitUse || !conversionFactor) {
    return res.status(400).json({ error: 'Semua field wajib diisi' });
  }

  const result = sqlite.prepare(`
    INSERT INTO ingredients (name, category, unit_buy, price_per_unit_buy, unit_use, conversion_factor)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name, category, unitBuy, parseFloat(pricePerUnitBuy), unitUse, parseFloat(conversionFactor));

  const item = sqlite.prepare('SELECT * FROM ingredients WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json(item);
});

// PUT /api/ingredients/:id — owner only
router.put('/:id', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { name, category, unitBuy, pricePerUnitBuy, unitUse, conversionFactor, isActive } = req.body;

  const existing = sqlite.prepare('SELECT * FROM ingredients WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Bahan tidak ditemukan' });

  sqlite.prepare(`
    UPDATE ingredients
    SET name = ?, category = ?, unit_buy = ?, price_per_unit_buy = ?,
        unit_use = ?, conversion_factor = ?, is_active = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    name ?? existing.name,
    category ?? existing.category,
    unitBuy ?? existing.unit_buy,
    pricePerUnitBuy !== undefined ? parseFloat(pricePerUnitBuy) : existing.price_per_unit_buy,
    unitUse ?? existing.unit_use,
    conversionFactor !== undefined ? parseFloat(conversionFactor) : existing.conversion_factor,
    isActive !== undefined ? (isActive ? 1 : 0) : existing.is_active,
    id
  );

  // Recalculate HPP for menus using this ingredient
  recalculateHppForIngredient(parseInt(id));

  const item = sqlite.prepare('SELECT * FROM ingredients WHERE id = ?').get(id);
  return res.json(item);
});

// DELETE (deactivate) /api/ingredients/:id — owner only
router.delete('/:id', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  sqlite.prepare(`UPDATE ingredients SET is_active = 0, updated_at = datetime('now') WHERE id = ?`).run(req.params.id);
  return res.json({ message: 'Bahan dinonaktifkan' });
});

function recalculateHppForIngredient(ingredientId: number) {
  // Find all menu items using this ingredient
  const affectedMenus = sqlite.prepare(`
    SELECT DISTINCT menu_item_id FROM recipes WHERE ingredient_id = ?
  `).all(ingredientId) as { menu_item_id: number }[];

  for (const menu of affectedMenus) {
    recalculateMenuHpp(menu.menu_item_id);
  }
}

export function recalculateMenuHpp(menuItemId: number) {
  const recipeRows = sqlite.prepare(`
    SELECT r.quantity_per_portion, i.price_per_unit_buy, i.conversion_factor
    FROM recipes r
    JOIN ingredients i ON r.ingredient_id = i.id
    WHERE r.menu_item_id = ?
  `).all(menuItemId) as any[];

  let hppBahan = 0;
  for (const row of recipeRows) {
    const pricePerUnitUse = row.price_per_unit_buy / row.conversion_factor;
    hppBahan += pricePerUnitUse * row.quantity_per_portion;
  }

  const opex = sqlite.prepare('SELECT * FROM recipe_opex WHERE menu_item_id = ?').get(menuItemId) as any;
  const totalOpex = opex
    ? opex.labor_cost_per_portion + opex.utility_cost_per_portion + opex.packaging_cost_per_portion
    : 0;

  sqlite.prepare(`UPDATE menu_items SET hpp_per_portion = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(hppBahan + totalOpex, menuItemId);

  return hppBahan + totalOpex;
}

export default router;
