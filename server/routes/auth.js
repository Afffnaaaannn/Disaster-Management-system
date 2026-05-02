const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, sql, pool } = require('../db');
const JWT_SECRET = process.env.JWT_SECRET;

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  const { email, password, display_name, role = 'operator' } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const existing = await query('SELECT id FROM dbo.users WHERE email = @email', { email });
  if (existing.recordset.length > 0) return res.status(400).json({ error: 'Email already registered' });

  const password_hash = await bcrypt.hash(password, 10);
  const id = require('crypto').randomUUID();
  const displayName = display_name || email.split('@')[0];
  const validRoles = ['admin', 'operator', 'field_officer', 'warehouse', 'finance'];
  const assignedRole = validRoles.includes(role) ? role : 'operator';

  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();

    const req1 = new sql.Request(transaction);
    req1.input('id',   id);
    req1.input('email', email);
    req1.input('hash',  password_hash);
    req1.input('name',  displayName);
    await req1.query(
      `INSERT INTO dbo.users (id, email, password_hash, display_name) VALUES (@id, @email, @hash, @name)`
    );

    const req2 = new sql.Request(transaction);
    req2.input('id',   id);
    req2.input('name', displayName);
    await req2.query(
      `INSERT INTO dbo.profiles (user_id, display_name) VALUES (@id, @name)`
    );

    const req3 = new sql.Request(transaction);
    req3.input('id',   id);
    req3.input('role', assignedRole);
    await req3.query(
      `INSERT INTO dbo.user_roles (user_id, role) VALUES (@id, @role)`
    );

    await transaction.commit();

    const token = jwt.sign({ id, email, role: assignedRole }, JWT_SECRET, { expiresIn: '7d' });
    res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ user: { id, email, display_name: displayName, role: assignedRole } });
  } catch (err) {
    await transaction.rollback().catch(() => {});
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/signin
router.post('/signin', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  try {
    const result = await query(
      `SELECT u.id, u.email, u.password_hash, u.display_name, r.role
       FROM dbo.users u
       LEFT JOIN dbo.user_roles r ON r.user_id = u.id
       WHERE u.email = @email`,
      { email }
    );

    if (!result.recordset.length) return res.status(401).json({ error: 'Invalid credentials' });

    const user = result.recordset[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role || 'operator' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ user: { id: user.id, email: user.email, display_name: user.display_name, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/signout
router.post('/signout', (req, res) => {
  res.clearCookie('token');
  res.json({ success: true });
});

// GET /api/auth/me
router.get('/me', async (req, res) => {
  const token = req.cookies?.token || req.headers?.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const result = await query(
      `SELECT u.id, u.email, u.display_name, r.role
       FROM dbo.users u
       LEFT JOIN dbo.user_roles r ON r.user_id = u.id
       WHERE u.id = @id`,
      { id: decoded.id }
    );
    if (!result.recordset.length) return res.status(404).json({ error: 'User not found' });
    res.json({ user: result.recordset[0] });
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
});

module.exports = router;