const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET;

function authMiddleware(req, res, next) {
  const token = req.cookies?.token || req.headers?.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// Factory: returns a middleware that 403s unless req.user.role is in allowedRoles.
// Admin always passes. Must be chained AFTER authMiddleware.
function checkRole(allowedRoles) {
  const allow = new Set(allowedRoles);
  return function (req, res, next) {
    const role = req.user?.role;
    if (!role) return res.status(401).json({ error: 'Unauthorized' });
    if (role === 'admin' || allow.has(role)) return next();
    return res.status(403).json({ error: 'Forbidden: insufficient role', required: allowedRoles, actual: role });
  };
}

module.exports = { authMiddleware, checkRole, JWT_SECRET };
