const express = require('express');
const { query, get, run } = require('../config/database');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Admin dashboard
router.get('/admin', requireAdmin, (req, res) => {
  // Get all orders with user information
  const orders = query(`
    SELECT o.*, u.full_name, u.email
    FROM orders o
    JOIN users u ON o.user_id = u.id
    ORDER BY o.created_at DESC
  `);

  // Get stats
  const totalOrders = get('SELECT COUNT(*) as count FROM orders');
  const pendingOrders = get("SELECT COUNT(*) as count FROM orders WHERE status = 'pending'");
  const inFlightOrders = get("SELECT COUNT(*) as count FROM orders WHERE status IN ('dispatched', 'in_flight')");
  const deliveredOrders = get("SELECT COUNT(*) as count FROM orders WHERE status = 'delivered'");

  const stats = {
    total: totalOrders.count,
    pending: pendingOrders.count,
    in_flight: inFlightOrders.count,
    delivered: deliveredOrders.count
  };

  res.render('admin', {
    title: 'Admin Dashboard - R911',
    user_name: req.session.user_name,
    orders,
    stats
  });
});

// Update order status
router.post('/admin/update-order/:orderId', requireAdmin, (req, res) => {
  const orderId = parseInt(req.params.orderId);
  const { status } = req.body;

  run(
    'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, orderId]
  );

  res.json({ success: true });
});

module.exports = router;
