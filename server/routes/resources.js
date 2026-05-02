const router = require('express').Router();
const { sql, pool, poolConnect, query } = require('../db');
const { authMiddleware } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.resources ORDER BY name`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authMiddleware, async (req, res) => {
  const { name, category, quantity, threshold, unit = 'units' } = req.body;
  try {
    const id = require('crypto').randomUUID();
    await query(
      `INSERT INTO dbo.resources (id, name, category, quantity, threshold, unit)
       VALUES (@id, @name, @category, @quantity, @threshold, @unit)`,
      { id, name, category, quantity, threshold, unit }
    );
    const result = await query(`SELECT * FROM dbo.resources WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/:id', authMiddleware, async (req, res) => {
  const { quantity } = req.body;
  try {
    await query(
      `UPDATE dbo.resources SET quantity = @quantity, updated_at = GETDATE() WHERE id = @id`,
      { quantity, id: req.params.id }
    );
    const result = await query(`SELECT * FROM dbo.resources WHERE id = @id`, { id: req.params.id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Resource requests
router.get('/requests', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.resource_requests ORDER BY created_at DESC`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/requests', authMiddleware, async (req, res) => {
  const { resource_id, incident_id, quantity, notes } = req.body;
  try {
    const id = require('crypto').randomUUID();
    await query(
      `INSERT INTO dbo.resource_requests (id, resource_id, incident_id, quantity, requested_by, notes)
       VALUES (@id, @resource_id, @incident_id, @quantity, @by, @notes)`,
      { id, resource_id, incident_id: incident_id ?? null, quantity, by: req.user.id, notes: notes ?? null }
    );
    const result = await query(`SELECT * FROM dbo.resource_requests WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Resource allocations
router.get('/allocations', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.resource_allocations ORDER BY created_at DESC`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/allocations', authMiddleware, async (req, res) => {
  const { resource_id, incident_id, quantity } = req.body;
  const id = require('crypto').randomUUID();

  await poolConnect;
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();

    // Step 1: acquire an update lock on the resource row to block concurrent
    // allocations from reading stale stock — prevents over-allocation race conditions.
    const checkReq = new sql.Request(transaction);
    checkReq.input('resource_id', resource_id);
    const check = await checkReq.query(
      `SELECT quantity FROM dbo.resources WITH (UPDLOCK) WHERE id = @resource_id`
    );

    if (!check.recordset.length) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Resource not found.' });
    }

    if (check.recordset[0].quantity < quantity) {
      await transaction.rollback();
      return res.status(409).json({
        error: `Insufficient stock. Available: ${check.recordset[0].quantity}, Requested: ${quantity}.`
      });
    }

    // Step 2: create the allocation record; trg_resource_allocation_approved will
    // deduct inventory when this allocation is later approved.
    const insertReq = new sql.Request(transaction);
    insertReq.input('id', id);
    insertReq.input('resource_id', resource_id);
    insertReq.input('incident_id', incident_id ?? null);
    insertReq.input('quantity', quantity);
    insertReq.input('by', req.user.id);
    await insertReq.query(
      `INSERT INTO dbo.resource_allocations (id, resource_id, incident_id, quantity, created_by)
       VALUES (@id, @resource_id, @incident_id, @quantity, @by)`
    );

    await transaction.commit();

    const result = await query(`SELECT * FROM dbo.resource_allocations WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) {
    try { await transaction.rollback(); } catch (_) {}
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
