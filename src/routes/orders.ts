import { Router, Request, Response } from 'express';
import { sqlite } from '../db';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = Router();

// POST /api/orders — public (dari QR menu pelanggan)
router.post('/', (req: Request, res: Response) => {
  const { tableNumber, orderType, items, customerNote } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Pesanan tidak boleh kosong' });
  }

  // Validate table number for dine-in
  const type = orderType || 'dine-in';
  if (type === 'dine-in' && (!tableNumber || tableNumber < 1 || tableNumber > 10)) {
    return res.status(400).json({ error: 'Nomor meja tidak valid (1-10)' });
  }

  // Calculate total and get menu details
  let totalPrice = 0;
  const enrichedItems: any[] = [];

  for (const item of items) {
    const menu = sqlite.prepare('SELECT * FROM menu_items WHERE id = ? AND is_active = 1').get(item.menuItemId) as any;
    if (!menu) {
      return res.status(400).json({ error: `Menu dengan id ${item.menuItemId} tidak ditemukan` });
    }
    const subtotal = menu.price * item.quantity;
    totalPrice += subtotal;
    enrichedItems.push({
      menuItemId: menu.id,
      menuItemName: menu.name,
      quantity: item.quantity,
      unitPrice: menu.price,
      hppPerItem: menu.hpp_per_portion,
      selectedOptions: item.selectedOptions ? JSON.stringify(item.selectedOptions) : null,
      notes: item.notes || null,
    });
  }

  // Create order
  const orderResult = sqlite.prepare(`
    INSERT INTO orders (table_number, order_type, status, total_price, customer_note)
    VALUES (?, ?, 'Baru', ?, ?)
  `).run(
    type === 'dine-in' ? tableNumber : null,
    type,
    totalPrice,
    customerNote || null
  );

  const orderId = orderResult.lastInsertRowid;

  // Insert order items
  const insertItem = sqlite.prepare(`
    INSERT INTO order_items (order_id, menu_item_id, menu_item_name, quantity, unit_price, hpp_per_item, selected_options, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const item of enrichedItems) {
    insertItem.run(
      orderId,
      item.menuItemId,
      item.menuItemName,
      item.quantity,
      item.unitPrice,
      item.hppPerItem,
      item.selectedOptions,
      item.notes
    );
  }

  const order = sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  return res.status(201).json({ order, message: 'Pesanan berhasil dikirim' });
});

// GET /api/orders — staff only
router.get('/', authenticateToken, (_req: AuthRequest, res: Response) => {
  const { status, date } = _req.query;

  let query = `
    SELECT o.*,
      json_group_array(
        json_object(
          'id', oi.id,
          'menuItemId', oi.menu_item_id,
          'menuItemName', oi.menu_item_name,
          'quantity', oi.quantity,
          'unitPrice', oi.unit_price,
          'hppPerItem', oi.hpp_per_item,
          'selectedOptions', oi.selected_options,
          'notes', oi.notes
        )
      ) as items
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE 1=1
  `;

  const params: any[] = [];

  if (status) {
    query += ' AND o.status = ?';
    params.push(status);
  }
  if (date) {
    query += ' AND date(o.created_at) = ?';
    params.push(date);
  }

  query += ' GROUP BY o.id ORDER BY o.created_at DESC';

  const orders = sqlite.prepare(query).all(...params) as any[];

  return res.json(orders.map(o => ({
    ...o,
    items: JSON.parse(o.items).map((item: any) => ({
      ...item,
      selectedOptions: item.selectedOptions ? JSON.parse(item.selectedOptions) : null,
    })),
  })));
});

// GET /api/orders/active — pesanan aktif (bukan selesai)
router.get('/active', authenticateToken, (_req: AuthRequest, res: Response) => {
  const orders = sqlite.prepare(`
    SELECT o.*,
      json_group_array(
        json_object(
          'id', oi.id,
          'menuItemId', oi.menu_item_id,
          'menuItemName', oi.menu_item_name,
          'quantity', oi.quantity,
          'unitPrice', oi.unit_price,
          'hppPerItem', oi.hpp_per_item,
          'selectedOptions', oi.selected_options,
          'notes', oi.notes
        )
      ) as items
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE o.status != 'Selesai'
    GROUP BY o.id
    ORDER BY o.created_at DESC
  `).all() as any[];

  return res.json(orders.map(o => ({
    ...o,
    items: JSON.parse(o.items).map((item: any) => ({
      ...item,
      selectedOptions: item.selectedOptions ? JSON.parse(item.selectedOptions) : null,
    })),
  })));
});

// GET /api/orders/:id
router.get('/:id', (req: Request, res: Response) => {
  const order = sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as any;
  if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan' });

  const items = sqlite.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id) as any[];
  order.items = items.map(i => ({
    ...i,
    selectedOptions: i.selected_options ? JSON.parse(i.selected_options) : null,
  }));

  return res.json(order);
});

// PATCH /api/orders/:id/status — staff only
router.patch('/:id/status', authenticateToken, (req: AuthRequest, res: Response) => {
  const { status } = req.body;
  const validStatuses = ['Baru', 'Diproses', 'Siap', 'Selesai'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Status tidak valid' });
  }

  sqlite.prepare(`
    UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?
  `).run(status, req.params.id);

  const order = sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  return res.json(order);
});

// POST /api/orders/manual — kasir buat pesanan manual
router.post('/manual', authenticateToken, (req: AuthRequest, res: Response) => {
  const { tableNumber, orderType, items, customerNote } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Pesanan tidak boleh kosong' });
  }

  const type = orderType || 'dine-in';
  let totalPrice = 0;
  const enrichedItems: any[] = [];

  for (const item of items) {
    const menu = sqlite.prepare('SELECT * FROM menu_items WHERE id = ?').get(item.menuItemId) as any;
    if (!menu) {
      return res.status(400).json({ error: `Menu ${item.menuItemId} tidak ditemukan` });
    }
    totalPrice += menu.price * item.quantity;
    enrichedItems.push({
      menuItemId: menu.id,
      menuItemName: menu.name,
      quantity: item.quantity,
      unitPrice: menu.price,
      hppPerItem: menu.hpp_per_portion,
      selectedOptions: item.selectedOptions ? JSON.stringify(item.selectedOptions) : null,
      notes: item.notes || null,
    });
  }

  const orderResult = sqlite.prepare(`
    INSERT INTO orders (table_number, order_type, status, total_price, customer_note)
    VALUES (?, ?, 'Baru', ?, ?)
  `).run(type === 'dine-in' ? (tableNumber || null) : null, type, totalPrice, customerNote || null);

  const orderId = orderResult.lastInsertRowid;
  const insertItem = sqlite.prepare(`
    INSERT INTO order_items (order_id, menu_item_id, menu_item_name, quantity, unit_price, hpp_per_item, selected_options, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const item of enrichedItems) {
    insertItem.run(orderId, item.menuItemId, item.menuItemName, item.quantity, item.unitPrice, item.hppPerItem, item.selectedOptions, item.notes);
  }

  const order = sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  return res.status(201).json(order);
});

export default router;
