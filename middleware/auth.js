// Middleware to check if user is authenticated
function requireAuth(req, res, next) {
  if (!req.session.user_id) {
    return res.redirect('/login');
  }
  next();
}

// Middleware to check if user is admin
function requireAdmin(req, res, next) {
  if (!req.session.user_id || !req.session.is_admin) {
    return res.redirect('/login');
  }
  next();
}

// Middleware to redirect authenticated users away from auth pages
function redirectIfAuth(req, res, next) {
  if (req.session.user_id) {
    if (req.session.is_admin) {
      return res.redirect('/admin');
    }
    return res.redirect('/dashboard');
  }
  next();
}

module.exports = {
  requireAuth,
  requireAdmin,
  redirectIfAuth
};
