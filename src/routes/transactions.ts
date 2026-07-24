import { Router, Response } from 'express';
import { sqlite } from '../db';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = Router();

// POST /api/transactions — kasir proses pembayaran
router.post('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const { orderId, paymentMethod, discountType, discountValue } = req.body;

  if (!orderId || !paymentMethod) {
    return res.status(400).json({ error: 'orderId dan paymentMethod wajib' });
  }

  const order = sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
  if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan' });
  if (order.status === 'Selesai') {
    return res.status(400).json({ error: 'Pesanan sudah selesai' });
  }

  const totalBeforeDiscount = order.total_price;
  let totalAfterDiscount = totalBeforeDiscount;

  const discType = discountType || 'none';
  const discVal = parseFloat(discountValue) || 0;

  if (discType === 'percentage' && discVal > 0) {
    totalAfterDiscount = totalBeforeDiscount * (1 - discVal / 100);
  } else if (discType === 'nominal' && discVal > 0) {
    totalAfterDiscount = Math.max(0, totalBeforeDiscount - discVal);
  }

  // Calculate total HPP from order items
  const hppRows = sqlite.prepare(`
    SELECT SUM(hpp_per_item * quantity) as total_hpp FROM order_items WHERE order_id = ?
  `).get(orderId) as any;

  const totalHpp = hppRows?.total_hpp || 0;

  // Insert transaction
  const txResult = sqlite.prepare(`
    INSERT INTO transactions (order_id, payment_method, discount_type, discount_value,
      total_before_discount, total_after_discount, total_hpp, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    orderId,
    paymentMethod,
    discType,
    discVal,
    totalBeforeDiscount,
    totalAfterDiscount,
    totalHpp,
    req.user?.id || null
  );

  // Update order status to Selesai
  sqlite.prepare(`UPDATE orders SET status = 'Selesai', updated_at = datetime('now') WHERE id = ?`).run(orderId);

  const transaction = sqlite.prepare('SELECT * FROM transactions WHERE id = ?').get(txResult.lastInsertRowid);
  return res.status(201).json(transaction);
});

// GET /api/transactions — owner only (laporan)
router.get('/', authenticateToken, (_req: AuthRequest, res: Response) => {
  const { startDate, endDate, limit } = _req.query;

  let query = `
    SELECT t.*, o.table_number, o.order_type,
      json_group_array(
        json_object(
          'name', oi.menu_item_name,
          'quantity', oi.quantity,
          'unitPrice', oi.unit_price,
          'hpp', oi.hpp_per_item
        )
      ) as items
    FROM transactions t
    JOIN orders o ON o.id = t.order_id
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE 1=1
  `;

  const params: any[] = [];

  if (startDate) {
    query += ' AND date(t.created_at) >= ?';
    params.push(startDate);
  }
  if (endDate) {
    query += ' AND date(t.created_at) <= ?';
    params.push(endDate);
  }

  query += ' GROUP BY t.id ORDER BY t.created_at DESC';

  if (limit) {
    query += ' LIMIT ?';
    params.push(parseInt(limit as string));
  }

  const transactions = sqlite.prepare(query).all(...params) as any[];
  return res.json(transactions.map(t => ({
    ...t,
    items: JSON.parse(t.items),
  })));
});

export default router;
