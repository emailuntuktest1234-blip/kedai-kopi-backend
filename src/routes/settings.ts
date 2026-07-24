import { Router, Request, Response } from 'express';
import { sqlite } from '../db';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireOwner } from '../middleware/rbac';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();

// Setup multer for logo upload
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = 'logo_' + Date.now();
    cb(null, unique + path.extname(file.originalname));
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// ─── GET /api/settings — public ───────────────────────────────────────────────
router.get('/', (_req: Request, res: Response) => {
  const rows = sqlite.prepare('SELECT key, value FROM shop_settings').all() as { key: string; value: string | null }[];
  const settings: Record<string, string | null> = {};
  for (const row of rows) settings[row.key] = row.value;
  return res.json({
    shopName: settings['shop_name'] ?? 'Kedai Kopi',
    tagline:  settings['tagline']   ?? 'Semarang ☕',
    logoUrl:  settings['logo_url']  ?? null,
  });
});

// ─── PUT /api/settings — owner only ───────────────────────────────────────────
router.put('/', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { shopName, tagline } = req.body;

  const upsert = sqlite.prepare(
    `INSERT INTO shop_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );

  if (shopName !== undefined) upsert.run('shop_name', shopName);
  if (tagline  !== undefined) upsert.run('tagline', tagline);

  const rows = sqlite.prepare('SELECT key, value FROM shop_settings').all() as { key: string; value: string | null }[];
  const settings: Record<string, string | null> = {};
  for (const row of rows) settings[row.key] = row.value;

  return res.json({
    shopName: settings['shop_name'] ?? 'Kedai Kopi',
    tagline:  settings['tagline']   ?? 'Semarang ☕',
    logoUrl:  settings['logo_url']  ?? null,
  });
});

// ─── POST /api/settings/logo — owner only, upload logo ────────────────────────
router.post('/logo', authenticateToken, requireOwner, upload.single('logo'), (req: AuthRequest, res: Response) => {
  if (!req.file) return res.status(400).json({ error: 'File logo tidak ditemukan' });

  const logoUrl = `/uploads/${req.file.filename}`;

  // Remove old logo file if it's a local upload
  const oldRow = sqlite.prepare(`SELECT value FROM shop_settings WHERE key = 'logo_url'`).get() as { value: string | null } | undefined;
  if (oldRow?.value && oldRow.value.startsWith('/uploads/logo_')) {
    const oldPath = path.join(__dirname, '../../', oldRow.value);
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }

  sqlite.prepare(
    `INSERT INTO shop_settings (key, value) VALUES ('logo_url', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(logoUrl);

  return res.json({ logoUrl });
});

// ─── DELETE /api/settings/logo — owner only, hapus logo ──────────────────────
router.delete('/logo', authenticateToken, requireOwner, (_req: AuthRequest, res: Response) => {
  const oldRow = sqlite.prepare(`SELECT value FROM shop_settings WHERE key = 'logo_url'`).get() as { value: string | null } | undefined;
  if (oldRow?.value && oldRow.value.startsWith('/uploads/logo_')) {
    const oldPath = path.join(__dirname, '../../', oldRow.value);
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }
  sqlite.prepare(`UPDATE shop_settings SET value = NULL WHERE key = 'logo_url'`).run();
  return res.json({ logoUrl: null });
});

export default router;
