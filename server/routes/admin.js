const router = require('express').Router();
const { query, queryWithContext } = require('../db');
const { authMiddleware } = require('../middleware/auth');

router.get('/users', authMiddleware, async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.email, u.display_name, u.created_at, r.role
       FROM dbo.users u
       LEFT JOIN dbo.user_roles r ON r.user_id = u.id
       ORDER BY u.created_at DESC`
    );
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/users/:id/role', authMiddleware, async (req, res) => {
  const { role } = req.body;
  const validRoles = ['admin', 'operator', 'field_officer', 'warehouse', 'finance'];
  if (!validRoles.includes(role)) return res.status(400).json({ error: 'Invalid role' });
  try {
    await query(`DELETE FROM dbo.user_roles WHERE user_id = @id`, { id: req.params.id });
    await query(`INSERT INTO dbo.user_roles (user_id, role) VALUES (@id, @role)`, { id: req.params.id, role });
    res.json({ success: true, role });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/audit-logs', authMiddleware, async (req, res) => {
  try {
    // RLS: admins see all rows; other roles see only their own entries (fn_rls_audit_logs).
    const result = await queryWithContext(
      `SELECT * FROM dbo.audit_logs ORDER BY created_at DESC`,
      {},
      req.user.id,
      req.user.role
    );
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/profiles', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.profiles ORDER BY created_at DESC`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
