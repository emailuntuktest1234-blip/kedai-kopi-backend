import { Router, Request, Response } from 'express';
import { sqlite } from '../db';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireOwner } from '../middleware/rbac';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();

// Setup multer for image uploads
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// GET /api/menu — public, active items only
router.get('/', (_req: Request, res: Response) => {
  const items = sqlite.prepare(`
    SELECT id, name, category, price, description, image_url, hpp_per_portion
    FROM menu_items WHERE is_active = 1
    ORDER BY category, name
  `).all();

  const options = sqlite.prepare(`
    SELECT * FROM menu_options WHERE menu_item_id IN (
      SELECT id FROM menu_items WHERE is_active = 1
    )
  `).all() as any[];

  const result = (items as any[]).map(item => ({
    ...item,
    options: options
      .filter(o => o.menu_item_id === item.id)
      .map(o => ({ ...o, optionValues: JSON.parse(o.option_values) })),
  }));

  // Group by category
  const grouped: Record<string, any[]> = {};
  for (const item of result) {
    if (!grouped[item.category]) grouped[item.category] = [];
    grouped[item.category].push(item);
  }

  return res.json({ items: result, grouped });
});

// GET /api/menu/all — protected, all items including inactive
router.get('/all', authenticateToken, (_req: AuthRequest, res: Response) => {
  const items = sqlite.prepare(`
    SELECT m.*, 
      (SELECT COUNT(*) FROM recipes r WHERE r.menu_item_id = m.id) as recipe_count
    FROM menu_items m
    ORDER BY m.category, m.name
  `).all();

  return res.json(items);
});

// GET /api/menu/:id
router.get('/:id', (_req: Request, res: Response) => {
  const { id } = _req.params;
  const item = sqlite.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) as any;
  if (!item) return res.status(404).json({ error: 'Menu tidak ditemukan' });

  const options = sqlite.prepare('SELECT * FROM menu_options WHERE menu_item_id = ?').all(id) as any[];
  item.options = options.map(o => ({ ...o, optionValues: JSON.parse(o.option_values) }));

  return res.json(item);
});

// POST /api/menu — owner only
router.post('/', authenticateToken, requireOwner, upload.single('image'), (req: AuthRequest, res: Response) => {
  const { name, category, price, description } = req.body;
  if (!name || !category || !price) {
    return res.status(400).json({ error: 'Nama, kategori, dan harga wajib diisi' });
  }

  const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

  const result = sqlite.prepare(`
    INSERT INTO menu_items (name, category, price, description, image_url)
    VALUES (?, ?, ?, ?, ?)
  `).run(name, category, parseFloat(price), description || null, imageUrl);

  // Add empty opex entry
  sqlite.prepare(`
    INSERT INTO recipe_opex (menu_item_id) VALUES (?)
  `).run(result.lastInsertRowid);

  const item = sqlite.prepare('SELECT * FROM menu_items WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json(item);
});

// PUT /api/menu/:id — owner only
router.put('/:id', authenticateToken, requireOwner, upload.single('image'), (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { name, category, price, description, isActive } = req.body;

  const existing = sqlite.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Menu tidak ditemukan' });

  const imageUrl = req.file ? `/uploads/${req.file.filename}` : existing.image_url;

  sqlite.prepare(`
    UPDATE menu_items
    SET name = ?, category = ?, price = ?, description = ?, image_url = ?,
        is_active = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    name ?? existing.name,
    category ?? existing.category,
    price !== undefined ? parseFloat(price) : existing.price,
    description !== undefined ? description : existing.description,
    imageUrl,
    isActive !== undefined ? (isActive === 'true' || isActive === true ? 1 : 0) : existing.is_active,
    id
  );

  const item = sqlite.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
  return res.json(item);
});

// DELETE /api/menu/:id (non-aktifkan) — owner only
router.delete('/:id', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  sqlite.prepare(`UPDATE menu_items SET is_active = 0, updated_at = datetime('now') WHERE id = ?`).run(id);
  return res.json({ message: 'Menu dinonaktifkan' });
});

// ─── MENU OPTIONS ─────────────────────────────────────────────────────────────

// GET /api/menu/:id/options
router.get('/:id/options', (_req: Request, res: Response) => {
  const options = sqlite.prepare('SELECT * FROM menu_options WHERE menu_item_id = ?').all(_req.params.id) as any[];
  return res.json(options.map(o => ({ ...o, optionValues: JSON.parse(o.option_values) })));
});

// POST /api/menu/:id/options
router.post('/:id/options', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { optionType, optionLabel, optionValues, isRequired } = req.body;
  const result = sqlite.prepare(`
    INSERT INTO menu_options (menu_item_id, option_type, option_label, option_values, is_required)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.params.id, optionType, optionLabel, JSON.stringify(optionValues), isRequired ? 1 : 0);

  return res.status(201).json({ id: result.lastInsertRowid });
});

// DELETE /api/menu/options/:optionId
router.delete('/options/:optionId', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  sqlite.prepare('DELETE FROM menu_options WHERE id = ?').run(req.params.optionId);
  return res.json({ message: 'Opsi dihapus' });
});

export default router;
