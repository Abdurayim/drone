#!/usr/bin/env node

/**
 * R911 Drone Delivery System - Production Startup
 * This file is used for production deployment
 */

require('dotenv').config();
const { server } = require('./app');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

// Handle production errors
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Start server
server.listen(PORT, HOST, () => {
  console.log(`
╔═══════════════════════════════════════╗
║  🚁 R911 Production Server           ║
╠═══════════════════════════════════════╣
║  Port: ${PORT}
║  Host: ${HOST}
║  Environment: ${process.env.NODE_ENV || 'development'}
║  Process ID: ${process.pid}
╚═══════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});
