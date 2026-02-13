require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { db, get, run } = require('./config/database');

// Import routes
const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');

// Create Express app
const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Configuration
const PORT = process.env.PORT || 5000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'r911-super-secret-key';

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Session configuration
app.use(session({
  store: new SQLiteStore({
    db: 'sessions.db',
    dir: './instance'
  }),
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production'
  }
}));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Routes
app.get('/', (req, res) => {
  res.render('landing');
});

app.use('/', authRoutes);
app.use('/', orderRoutes);
app.use('/', adminRoutes);

// Socket.IO for real-time tracking
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // Join tracking room for specific order
  socket.on('join-tracking', (orderId) => {
    socket.join(`order-${orderId}`);
    console.log(`Client ${socket.id} joined tracking room for order ${orderId}`);

    // Start drone simulation for this order
    startDroneSimulation(orderId, io);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Drone movement simulator
const activeSimulations = new Map();

function startDroneSimulation(orderId, io) {
  // Check if simulation already running for this order
  if (activeSimulations.has(orderId)) {
    return;
  }

  // Get order details
  const order = get('SELECT * FROM orders WHERE id = ?', [orderId]);

  if (!order || order.status === 'delivered') {
    return;
  }

  // Warehouse location (starting point)
  const warehouseLat = 37.7749;
  const warehouseLng = -122.4194;

  // Destination (use order coordinates or default)
  const destLat = order.latitude || 37.7849;
  const destLng = order.longitude || -122.4094;

  // Calculate total steps for simulation (30 steps over ~60 seconds)
  const totalSteps = 30;
  let currentStep = 0;

  // Simulation interval (2 seconds per step)
  const simulationInterval = setInterval(() => {
    currentStep++;

    // Calculate current position using linear interpolation
    const progress = currentStep / totalSteps;
    const currentLat = warehouseLat + (destLat - warehouseLat) * progress;
    const currentLng = warehouseLng + (destLng - warehouseLng) * progress;

    // Calculate remaining time (in minutes)
    const remainingMinutes = ((totalSteps - currentStep) * 2) / 60;
    const eta = Math.max(1, Math.ceil(remainingMinutes * 15)); // Scale to realistic minutes

    // Update database with drone position
    run(
      'UPDATE orders SET drone_latitude = ?, drone_longitude = ?, estimated_time = ? WHERE id = ?',
      [currentLat, currentLng, eta, orderId]
    );

    // Emit position update to all clients tracking this order
    io.to(`order-${orderId}`).emit('drone-location-update', {
      latitude: currentLat,
      longitude: currentLng,
      progress: progress * 100,
      eta: eta
    });

    // Update order status based on progress
    if (currentStep === 1 && order.status === 'pending') {
      run('UPDATE orders SET status = ? WHERE id = ?', ['dispatched', orderId]);
      io.to(`order-${orderId}`).emit('order-status-change', { status: 'dispatched' });
    } else if (currentStep === Math.floor(totalSteps * 0.3) && order.status === 'dispatched') {
      run('UPDATE orders SET status = ? WHERE id = ?', ['in_flight', orderId]);
      io.to(`order-${orderId}`).emit('order-status-change', { status: 'in_flight' });
    } else if (currentStep >= totalSteps) {
      // Delivery complete
      run('UPDATE orders SET status = ?, estimated_time = 0 WHERE id = ?', ['delivered', orderId]);
      io.to(`order-${orderId}`).emit('order-status-change', { status: 'delivered' });
      io.to(`order-${orderId}`).emit('drone-location-update', {
        latitude: destLat,
        longitude: destLng,
        progress: 100,
        eta: 0
      });

      // Stop simulation
      clearInterval(simulationInterval);
      activeSimulations.delete(orderId);
      console.log(`Drone simulation completed for order ${orderId}`);
    }
  }, 2000); // Update every 2 seconds

  // Store simulation reference
  activeSimulations.set(orderId, simulationInterval);
  console.log(`Drone simulation started for order ${orderId}`);
}

// Admin action to manually update order status
io.on('connection', (socket) => {
  socket.on('admin-update-status', (data) => {
    const { orderId, status } = data;
    run('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [status, orderId]);
    io.to(`order-${orderId}`).emit('order-status-change', { status });
  });
});

// Error handling
app.use((req, res) => {
  res.status(404).send('Page not found');
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something went wrong!');
});

// Start server only if run directly (not imported as module)
if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════╗
║  🚁 R911 Drone Delivery System       ║
║  Node.js/Express Server              ║
╠═══════════════════════════════════════╣
║  Server: http://localhost:${PORT}      ║
║  Environment: ${process.env.NODE_ENV || 'development'}              ║
║  Database: SQLite (instance/r911.db) ║
║  WebSocket: Socket.IO enabled        ║
╚═══════════════════════════════════════╝
    `);
    console.log('✓ Database initialized');
    console.log('✓ Admin user created (admin@r911.com / admin123)');
    console.log('✓ Socket.IO real-time tracking enabled');
    console.log('✓ Ready to accept requests\n');
  });
}

module.exports = { app, server, io };
