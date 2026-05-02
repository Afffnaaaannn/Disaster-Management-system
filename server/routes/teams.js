const router = require('express').Router();
const { query } = require('../db');
const { authMiddleware } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.teams ORDER BY name`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authMiddleware, async (req, res) => {
  const { name, status = 'available', members = 0, lat, lng, team_type } = req.body;
  try {
    const id = require('crypto').randomUUID();
    await query(
      `INSERT INTO dbo.teams (id, name, status, members, lat, lng, team_type)
       VALUES (@id, @name, @status, @members, @lat, @lng, @type)`,
      { id, name, status, members, lat: lat ?? null, lng: lng ?? null, type: team_type ?? null }
    );
    const result = await query(`SELECT * FROM dbo.teams WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/:id', authMiddleware, async (req, res) => {
  const { status } = req.body;
  try {
    await query(
      `UPDATE dbo.teams SET status = @status, updated_at = GETDATE() WHERE id = @id`,
      { status, id: req.params.id }
    );
    const result = await query(`SELECT * FROM dbo.teams WHERE id = @id`, { id: req.params.id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
