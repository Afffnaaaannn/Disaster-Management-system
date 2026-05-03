const router = require('express').Router();
const { sql, pool, poolConnect, query } = require('../db');
const { authMiddleware, checkRole } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.resources ORDER BY name`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authMiddleware, checkRole(['warehouse']), async (req, res) => {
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

router.patch('/:id', authMiddleware, checkRole(['warehouse']), async (req, res) => {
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

router.post('/allocations', authMiddleware, checkRole(['warehouse', 'operator']), async (req, res) => {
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

// Batch allocations: process an array of {resource_id, incident_id, quantity}
// in a SINGLE ACID transaction. UPDLOCK held on each resource for the whole
// transaction. If any single allocation fails (resource missing or insufficient
// stock), the entire batch is rolled back and no allocation rows are created.
router.post('/allocations/batch', authMiddleware, checkRole(['warehouse', 'operator']), async (req, res) => {
  const { allocations } = req.body;
  if (!Array.isArray(allocations) || allocations.length === 0) {
    return res.status(400).json({ error: 'allocations must be a non-empty array.' });
  }

  // Aggregate per-resource demand BEFORE locking, so two line items hitting the
  // same resource in one batch don't bypass the stock check.
  const demand = new Map();
  for (const a of allocations) {
    if (!a.resource_id || !Number.isFinite(a.quantity) || a.quantity <= 0) {
      return res.status(400).json({ error: 'Each allocation needs resource_id and positive numeric quantity.' });
    }
    demand.set(a.resource_id, (demand.get(a.resource_id) || 0) + a.quantity);
  }

  await poolConnect;
  const transaction = new sql.Transaction(pool);
  const created = [];

  try {
    await transaction.begin();

    // 1. Lock and validate every distinct resource once, comparing against aggregated demand.
    for (const [resource_id, totalNeeded] of demand) {
      const r = new sql.Request(transaction);
      r.input('resource_id', resource_id);
      const check = await r.query(
        `SELECT id, name, quantity FROM dbo.resources WITH (UPDLOCK) WHERE id = @resource_id`
      );
      if (!check.recordset.length) {
        await transaction.rollback();
        return res.status(404).json({ error: `Resource ${resource_id} not found.` });
      }
      const available = check.recordset[0].quantity;
      if (available < totalNeeded) {
        await transaction.rollback();
        return res.status(409).json({
          error: `Insufficient stock for resource ${check.recordset[0].name}. Available: ${available}, Requested: ${totalNeeded}.`,
          resource_id,
        });
      }
    }

    // 2. Insert every allocation row.
    for (const a of allocations) {
      const id = require('crypto').randomUUID();
      const ins = new sql.Request(transaction);
      ins.input('id', id);
      ins.input('resource_id', a.resource_id);
      ins.input('incident_id', a.incident_id ?? null);
      ins.input('quantity', a.quantity);
      ins.input('by', req.user.id);
      await ins.query(
        `INSERT INTO dbo.resource_allocations (id, resource_id, incident_id, quantity, created_by)
         VALUES (@id, @resource_id, @incident_id, @quantity, @by)`
      );
      created.push(id);
    }

    await transaction.commit();

    const placeholders = created.map((_, i) => `@id${i}`).join(',');
    const params = Object.fromEntries(created.map((id, i) => [`id${i}`, id]));
    const result = await query(
      `SELECT * FROM dbo.resource_allocations WHERE id IN (${placeholders}) ORDER BY created_at DESC`,
      params
    );
    res.json({ count: created.length, allocations: result.recordset });
  } catch (err) {
    try { await transaction.rollback(); } catch (_) {}
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
