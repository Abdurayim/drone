const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'instance', 'r911.db');

// Ensure instance directory exists
const instanceDir = path.dirname(DB_PATH);
if (!fs.existsSync(instanceDir)) {
  fs.mkdirSync(instanceDir, { recursive: true });
}

// Initialize database connection
const db = new Database(DB_PATH);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Initialize database schema
function initDatabase() {
  // Create users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      is_admin INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create orders table with new latitude/longitude columns
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      service_type TEXT NOT NULL,
      item_description TEXT,
      delivery_address TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      drone_latitude REAL,
      drone_longitude REAL,
      status TEXT DEFAULT 'pending',
      estimated_time INTEGER DEFAULT 15,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id)
    )
  `);

  // Create admin user if not exists
  const adminExists = db.prepare('SELECT * FROM users WHERE email = ?').get('admin@r911.com');

  if (!adminExists) {
    const adminPassword = bcrypt.hashSync('admin123', 10);
    db.prepare(`
      INSERT INTO users (email, password, full_name, is_admin)
      VALUES (?, ?, ?, ?)
    `).run('admin@r911.com', adminPassword, 'R911 Admin', 1);

    console.log('Admin user created: admin@r911.com / admin123');
  }

  console.log('Database initialized successfully');
}

// Helper function to run queries
function query(sql, params = []) {
  return db.prepare(sql).all(params);
}

// Helper function to get single row
function get(sql, params = []) {
  return db.prepare(sql).get(params);
}

// Helper function to run insert/update/delete
function run(sql, params = []) {
  return db.prepare(sql).run(params);
}

// Initialize database on module load
initDatabase();

module.exports = {
  db,
  query,
  get,
  run
};
