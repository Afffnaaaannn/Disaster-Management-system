const router = require('express').Router();
const { query } = require('../db');
const { authMiddleware } = require('../middleware/auth');

// GET /api/incidents
router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.incidents ORDER BY reported_at DESC`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/incidents
router.post('/', authMiddleware, async (req, res) => {
  const { code, title, type, severity, lat, lng, address, description } = req.body;
  try {
    const id = require('crypto').randomUUID();
    await query(
      `INSERT INTO dbo.incidents (id, code, title, type, severity, lat, lng, address, description, reported_by)
       VALUES (@id, @code, @title, @type, @severity, @lat, @lng, @address, @desc, @by)`,
      { id, code, title, type, severity, lat, lng, address, desc: description, by: req.user.id }
    );
    const result = await query(`SELECT * FROM dbo.incidents WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/incidents/:id
router.patch('/:id', authMiddleware, async (req, res) => {
  const { status, resolved_at, assigned_team_id } = req.body;
  try {
    await query(
      `UPDATE dbo.incidents SET
        status = COALESCE(@status, status),
        resolved_at = COALESCE(@resolved_at, resolved_at),
        assigned_team_id = COALESCE(@team, assigned_team_id),
        updated_at = GETDATE()
       WHERE id = @id`,
      { status: status ?? null, resolved_at: resolved_at ?? null, team: assigned_team_id ?? null, id: req.params.id }
    );
    const result = await query(`SELECT * FROM dbo.incidents WHERE id = @id`, { id: req.params.id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/incidents/:id
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    await query(`DELETE FROM dbo.incidents WHERE id = @id`, { id: req.params.id });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
