import { Router, Response } from 'express';
import { sqlite } from '../db';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireOwner } from '../middleware/rbac';

const router = Router();

// GET /api/reports — laporan omzet, HPP, laba
router.get('/', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { startDate, endDate } = req.query;

  let dateFilter = '';
  const params: any[] = [];

  if (startDate && endDate) {
    dateFilter = 'AND date(t.created_at) BETWEEN ? AND ?';
    params.push(startDate, endDate);
  } else if (startDate) {
    dateFilter = 'AND date(t.created_at) >= ?';
    params.push(startDate);
  } else if (endDate) {
    dateFilter = 'AND date(t.created_at) <= ?';
    params.push(endDate);
  }

  // Summary stats
  const summary = sqlite.prepare(`
    SELECT
      COUNT(DISTINCT t.id) as total_transaksi,
      SUM(t.total_after_discount) as total_omzet,
      SUM(t.total_hpp) as total_hpp,
      SUM(t.total_after_discount - t.total_hpp) as total_laba_kotor,
      AVG(t.total_after_discount) as avg_transaksi
    FROM transactions t
    WHERE 1=1 ${dateFilter}
  `).get(...params) as any;

  const totalOmzet = summary?.total_omzet || 0;
  const totalHpp = summary?.total_hpp || 0;
  const totalLaba = summary?.total_laba_kotor || 0;
  const marginRata = totalOmzet > 0 ? (totalLaba / totalOmzet) * 100 : 0;

  // Menu terlaris
  const menuTerlaris = sqlite.prepare(`
    SELECT oi.menu_item_name, oi.menu_item_id,
      SUM(oi.quantity) as total_qty,
      SUM(oi.unit_price * oi.quantity) as total_omzet,
      SUM(oi.hpp_per_item * oi.quantity) as total_hpp,
      SUM((oi.unit_price - oi.hpp_per_item) * oi.quantity) as total_laba
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN transactions t ON t.order_id = o.id
    WHERE 1=1 ${dateFilter}
    GROUP BY oi.menu_item_id, oi.menu_item_name
    ORDER BY total_qty DESC
    LIMIT 10
  `).all(...params);

  // Menu paling profitable
  const menuProfitable = sqlite.prepare(`
    SELECT oi.menu_item_name, oi.menu_item_id,
      SUM(oi.quantity) as total_qty,
      SUM(oi.unit_price * oi.quantity) as total_omzet,
      SUM(oi.hpp_per_item * oi.quantity) as total_hpp,
      SUM((oi.unit_price - oi.hpp_per_item) * oi.quantity) as total_laba
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN transactions t ON t.order_id = o.id
    WHERE 1=1 ${dateFilter}
    GROUP BY oi.menu_item_id, oi.menu_item_name
    ORDER BY total_laba DESC
    LIMIT 10
  `).all(...params);

  // Transaksi per hari (untuk chart)
  const dailyData = sqlite.prepare(`
    SELECT date(t.created_at) as tanggal,
      COUNT(t.id) as jumlah_transaksi,
      SUM(t.total_after_discount) as omzet,
      SUM(t.total_hpp) as hpp,
      SUM(t.total_after_discount - t.total_hpp) as laba
    FROM transactions t
    WHERE 1=1 ${dateFilter}
    GROUP BY date(t.created_at)
    ORDER BY tanggal
  `).all(...params);

  // Breakdown by payment method
  const paymentBreakdown = sqlite.prepare(`
    SELECT t.payment_method,
      COUNT(t.id) as jumlah,
      SUM(t.total_after_discount) as total
    FROM transactions t
    WHERE 1=1 ${dateFilter}
    GROUP BY t.payment_method
  `).all(...params);

  return res.json({
    summary: {
      totalTransaksi: summary?.total_transaksi || 0,
      totalOmzet: Math.round(totalOmzet),
      totalHpp: Math.round(totalHpp),
      totalLabaKotor: Math.round(totalLaba),
      marginRata: Math.round(marginRata * 10) / 10,
      avgTransaksi: Math.round(summary?.avg_transaksi || 0),
    },
    menuTerlaris,
    menuProfitable,
    dailyData,
    paymentBreakdown,
  });
});

// GET /api/reports/export — export CSV
router.get('/export', authenticateToken, requireOwner, (req: AuthRequest, res: Response) => {
  const { startDate, endDate, type } = req.query;

  let dateFilter = '';
  const params: any[] = [];

  if (startDate && endDate) {
    dateFilter = 'AND date(t.created_at) BETWEEN ? AND ?';
    params.push(startDate, endDate);
  }

  if (type === 'transactions') {
    const rows = sqlite.prepare(`
      SELECT t.id, t.created_at, o.table_number, o.order_type,
        t.payment_method, t.discount_type, t.discount_value,
        t.total_before_discount, t.total_after_discount, t.total_hpp,
        ROUND(t.total_after_discount - t.total_hpp, 2) as laba
      FROM transactions t
      JOIN orders o ON o.id = t.order_id
      WHERE 1=1 ${dateFilter}
      ORDER BY t.created_at DESC
    `).all(...params) as any[];

    const csvRows = rows.map(r => [
      r.id, r.created_at, r.table_number || 'Takeaway', r.order_type,
      r.payment_method, r.discount_type, r.discount_value,
      r.total_before_discount, r.total_after_discount, r.total_hpp, r.laba
    ].join(','));

    const headers = 'ID,Waktu,Meja,Tipe,Metode Bayar,Tipe Diskon,Diskon,Total Sebelum Diskon,Total Setelah Diskon,HPP,Laba';
    const csv = [headers, ...csvRows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-transaksi.csv"');
    return res.send(csv);
  }

  // Default: menu summary
  const rows = sqlite.prepare(`
    SELECT oi.menu_item_name,
      SUM(oi.quantity) as total_qty,
      ROUND(SUM(oi.unit_price * oi.quantity), 0) as total_omzet,
      ROUND(SUM(oi.hpp_per_item * oi.quantity), 0) as total_hpp,
      ROUND(SUM((oi.unit_price - oi.hpp_per_item) * oi.quantity), 0) as total_laba
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN transactions t ON t.order_id = o.id
    WHERE 1=1 ${dateFilter}
    GROUP BY oi.menu_item_name
    ORDER BY total_omzet DESC
  `).all(...params) as any[];

  const csvRows = rows.map(r => [
    r.menu_item_name, r.total_qty, r.total_omzet, r.total_hpp, r.total_laba
  ].join(','));

  const headers = 'Menu,Qty Terjual,Total Omzet,Total HPP,Total Laba';
  const csv = [headers, ...csvRows].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="laporan-menu.csv"');
  return res.send(csv);
});

export default router;
