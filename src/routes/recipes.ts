import { Router, Response } from 'express';
import { sqlite } from '../db';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireOwner } from '../middleware/rbac';
import { recalculateMenuHpp } from './ingredients';

const router = Router();

// GET /api/recipes/:menuItemId — get recipe for a menu item
router.get('/:menuItemId', authenticateToken, (req: AuthRequest, res: Response) => {
  const { menuItemId } = req.params;

  const menu = sqlite.prepare('SELECT * FROM menu_items WHERE id = ?').get(menuItemId) as any;
  if (!menu) return res.status(404).json({ error: 'Menu tidak ditemukan' });

  const recipes = sqlite.prepare(`
    SELECT r.id, r.menu_item_id, r.quantity_per_portion,
      i.id as ingredient_id, i.name as ingredient_name, i.unit_buy,
      i.price_per_unit_buy, i.unit_use, i.conversion_factor, i.category as ingredient_category,
      ROUND((i.price_per_unit_buy / i.conversion_factor) * r.quantity_per_portion, 2) as hpp_contribution
    FROM recipes r
    JOIN ingredients i ON r.ingredient_id = i.id
    WHERE r.menu_item_id = ?
    ORDER BY i.category, i.name
  `).all(menuItemId) as any[];

  const opex = sqlite.prepare('SELECT * FROM recipe_opex WHERE menu_item_id = ?').get(menuItemId) as any;

  const hppBahan = recipes.reduce((sum: number, r: any) => sum + (r.hpp_contribution || 0), 0);
  const totalOpex = opex
    ? opex.labor_cost_per_portion + opex.utility_cost_per_portion + opex.packaging_cost_per_portion
    : 0;
  const totalHpp = hppBahan + totalOpex;

  return res.json({
    menu,
    recipes,
    opex: opex || { labor_cost_per_portion: 0, utility_cost_per_portion: 0, packaging_cost_per_portion: 0 },
    summary: {
      hppBahan: Math.round(hppBahan),
      totalOpex: Math.round(totalOpex),
      totalHpp: Math.round(totalHpp),
      hargaJual: menu.price,
      labaPerPorsi: Math.round(menu.price - totalHpp),
      marginPersen: totalHpp > 0 ? Math.round(((menu.price - totalHpp) / menu.price) * 100 * 10) / 10 : 0,
    },
  });
});

// POST /api/recipes/:menuItemId/ingredients — tambah bahan ke resep
router.post('/:menuItemId/ingredients', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { menuItemId } = req.params;
  const { ingredientId, quantityPerPortion } = req.body;

  if (!ingredientId || !quantityPerPortion) {
    return res.status(400).json({ error: 'ingredientId dan quantityPerPortion wajib' });
  }

  // Check for duplicate
  const existing = sqlite.prepare('SELECT id FROM recipes WHERE menu_item_id = ? AND ingredient_id = ?').get(menuItemId, ingredientId);
  if (existing) {
    return res.status(400).json({ error: 'Bahan sudah ada di resep ini' });
  }

  const result = sqlite.prepare(`
    INSERT INTO recipes (menu_item_id, ingredient_id, quantity_per_portion) VALUES (?, ?, ?)
  `).run(menuItemId, ingredientId, parseFloat(quantityPerPortion));

  const newHpp = recalculateMenuHpp(parseInt(menuItemId));

  return res.status(201).json({ id: result.lastInsertRowid, newHpp });
});

// PUT /api/recipes/:menuItemId/ingredients/:ingredientId — update jumlah bahan
router.put('/:menuItemId/ingredients/:ingredientId', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { menuItemId, ingredientId } = req.params;
  const { quantityPerPortion } = req.body;

  sqlite.prepare(`
    UPDATE recipes SET quantity_per_portion = ? WHERE menu_item_id = ? AND ingredient_id = ?
  `).run(parseFloat(quantityPerPortion), menuItemId, ingredientId);

  const newHpp = recalculateMenuHpp(parseInt(menuItemId));
  return res.json({ message: 'Resep diperbarui', newHpp });
});

// DELETE /api/recipes/:menuItemId/ingredients/:ingredientId — hapus bahan dari resep
router.delete('/:menuItemId/ingredients/:ingredientId', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { menuItemId, ingredientId } = req.params;

  sqlite.prepare('DELETE FROM recipes WHERE menu_item_id = ? AND ingredient_id = ?').run(menuItemId, ingredientId);

  const newHpp = recalculateMenuHpp(parseInt(menuItemId));
  return res.json({ message: 'Bahan dihapus dari resep', newHpp });
});

// PUT /api/recipes/:menuItemId/opex — update biaya operasional
router.put('/:menuItemId/opex', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { menuItemId } = req.params;
  const { laborCostPerPortion, utilityCostPerPortion, packagingCostPerPortion } = req.body;

  const existing = sqlite.prepare('SELECT id FROM recipe_opex WHERE menu_item_id = ?').get(menuItemId);

  if (existing) {
    sqlite.prepare(`
      UPDATE recipe_opex
      SET labor_cost_per_portion = ?, utility_cost_per_portion = ?, packaging_cost_per_portion = ?,
          updated_at = datetime('now')
      WHERE menu_item_id = ?
    `).run(
      parseFloat(laborCostPerPortion) || 0,
      parseFloat(utilityCostPerPortion) || 0,
      parseFloat(packagingCostPerPortion) || 0,
      menuItemId
    );
  } else {
    sqlite.prepare(`
      INSERT INTO recipe_opex (menu_item_id, labor_cost_per_portion, utility_cost_per_portion, packaging_cost_per_portion)
      VALUES (?, ?, ?, ?)
    `).run(
      menuItemId,
      parseFloat(laborCostPerPortion) || 0,
      parseFloat(utilityCostPerPortion) || 0,
      parseFloat(packagingCostPerPortion) || 0
    );
  }

  const newHpp = recalculateMenuHpp(parseInt(menuItemId));
  return res.json({ message: 'Biaya operasional diperbarui', newHpp });
});

export default router;
