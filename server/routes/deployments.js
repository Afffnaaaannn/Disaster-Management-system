const router = require('express').Router();
const { query } = require('../db');
const { authMiddleware } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.deployment_requests ORDER BY created_at DESC`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authMiddleware, async (req, res) => {
  const { team_id, incident_id, priority = 'normal', deployment_notes } = req.body;
  try {
    const id = require('crypto').randomUUID();
    await query(
      `INSERT INTO dbo.deployment_requests (id, team_id, incident_id, priority, deployment_notes, requested_by)
       VALUES (@id, @team, @incident, @priority, @notes, @by)`,
      { id, team: team_id, incident: incident_id, priority, notes: deployment_notes ?? null, by: req.user.id }
    );
    const result = await query(`SELECT * FROM dbo.deployment_requests WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/:id', authMiddleware, async (req, res) => {
  const { status, rejected_reason } = req.body;
  try {
    await query(
      `UPDATE dbo.deployment_requests SET
        status = @status,
        approved_by = @by,
        rejected_reason = @reason,
        updated_at = GETDATE()
       WHERE id = @id`,
      { status, by: req.user.id, reason: rejected_reason ?? null, id: req.params.id }
    );
    const result = await query(`SELECT * FROM dbo.deployment_requests WHERE id = @id`, { id: req.params.id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
