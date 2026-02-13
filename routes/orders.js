const express = require('express');
const { query, get, run } = require('../config/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Dashboard - show user orders and stats
router.get('/dashboard', requireAuth, (req, res) => {
  // Get recent orders
  const orders = query(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',
    [req.session.user_id]
  );

  // Get stats
  const totalOrders = get(
    'SELECT COUNT(*) as count FROM orders WHERE user_id = ?',
    [req.session.user_id]
  );

  const activeOrders = get(
    "SELECT COUNT(*) as count FROM orders WHERE user_id = ? AND status != 'delivered'",
    [req.session.user_id]
  );

  const completedOrders = get(
    "SELECT COUNT(*) as count FROM orders WHERE user_id = ? AND status = 'delivered'",
    [req.session.user_id]
  );

  const stats = {
    total: totalOrders.count,
    active: activeOrders.count,
    completed: completedOrders.count
  };

  res.render('dashboard', {
    title: 'Dashboard - R911',
    user_name: req.session.user_name,
    orders,
    stats,
    success: req.session.success,
    error: req.session.error
  });

  delete req.session.success;
  delete req.session.error;
});

// Order page (GET)
router.get('/order', requireAuth, (req, res) => {
  res.render('order', {
    title: 'Place Order - R911',
    user_name: req.session.user_name,
    error: req.session.error
  });
  delete req.session.error;
});

// Place order (POST) - with latitude and longitude
router.post('/order', requireAuth, (req, res) => {
  const { service_type, item_description, delivery_address, latitude, longitude } = req.body;

  // Validate required fields
  if (!service_type || !delivery_address) {
    req.session.error = 'Please fill all required fields';
    return res.redirect('/order');
  }

  // Insert order with coordinates
  const result = run(
    `INSERT INTO orders
    (user_id, service_type, item_description, delivery_address, latitude, longitude)
    VALUES (?, ?, ?, ?, ?, ?)`,
    [
      req.session.user_id,
      service_type,
      item_description || null,
      delivery_address,
      latitude ? parseFloat(latitude) : null,
      longitude ? parseFloat(longitude) : null
    ]
  );

  req.session.success = 'Order placed successfully!';
  res.redirect(`/tracking/${result.lastInsertRowid}`);
});

// Tracking page
router.get('/tracking/:orderId', requireAuth, (req, res) => {
  const orderId = parseInt(req.params.orderId);

  // Get order
  const order = get(
    'SELECT * FROM orders WHERE id = ? AND user_id = ?',
    [orderId, req.session.user_id]
  );

  if (!order) {
    req.session.error = 'Order not found';
    return res.redirect('/dashboard');
  }

  res.render('tracking', {
    title: `Tracking Order #${orderId} - R911`,
    user_name: req.session.user_name,
    order
  });
});

// API endpoint for order status (for AJAX polling if needed)
router.get('/api/order-status/:orderId', requireAuth, (req, res) => {
  const orderId = parseInt(req.params.orderId);

  const order = get(
    'SELECT * FROM orders WHERE id = ? AND user_id = ?',
    [orderId, req.session.user_id]
  );

  if (!order) {
    return res.status(404).json({ error: 'Not found' });
  }

  res.json({
    status: order.status,
    estimated_time: order.estimated_time,
    updated_at: order.updated_at,
    drone_latitude: order.drone_latitude,
    drone_longitude: order.drone_longitude
  });
});

module.exports = router;
