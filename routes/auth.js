const express = require('express');
const bcrypt = require('bcrypt');
const { query, get, run } = require('../config/database');
const { redirectIfAuth } = require('../middleware/auth');

const router = express.Router();

// Register page (GET)
router.get('/register', redirectIfAuth, (req, res) => {
  res.render('register', {
    title: 'Register - R911',
    error: req.session.error,
    success: req.session.success
  });
  delete req.session.error;
  delete req.session.success;
});

// Register (POST)
router.post('/register', async (req, res) => {
  const { email, password, full_name, phone } = req.body;

  // Validate required fields
  if (!email || !password || !full_name) {
    req.session.error = 'Please fill all required fields';
    return res.redirect('/register');
  }

  try {
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    run(
      'INSERT INTO users (email, password, full_name, phone) VALUES (?, ?, ?, ?)',
      [email, hashedPassword, full_name, phone || null]
    );

    req.session.success = 'Registration successful! Please login.';
    res.redirect('/login');
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      req.session.error = 'Email already exists';
    } else {
      req.session.error = 'Registration failed. Please try again.';
    }
    res.redirect('/register');
  }
});

// Login page (GET)
router.get('/login', redirectIfAuth, (req, res) => {
  res.render('login', {
    title: 'Login - R911',
    error: req.session.error,
    success: req.session.success
  });
  delete req.session.error;
  delete req.session.success;
});

// Login (POST)
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  // Get user from database
  const user = get('SELECT * FROM users WHERE email = ?', [email]);

  if (!user) {
    req.session.error = 'Invalid credentials';
    return res.redirect('/login');
  }

  // Verify password
  const passwordMatch = await bcrypt.compare(password, user.password);

  if (!passwordMatch) {
    req.session.error = 'Invalid credentials';
    return res.redirect('/login');
  }

  // Set session
  req.session.user_id = user.id;
  req.session.user_name = user.full_name;
  req.session.is_admin = user.is_admin;

  // Redirect based on role
  if (user.is_admin) {
    res.redirect('/admin');
  } else {
    res.redirect('/dashboard');
  }
});

// Logout
router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

module.exports = router;
