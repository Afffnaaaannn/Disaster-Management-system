const router = require('express').Router();
const { sql, pool, poolConnect, query } = require('../db');
const { authMiddleware, checkRole } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.approvals ORDER BY created_at DESC`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authMiddleware, async (req, res) => {
  const { kind, title, description, amount, notes, target_id, target_type } = req.body;
  try {
    const id = require('crypto').randomUUID();
    await query(
      `INSERT INTO dbo.approvals
         (id, kind, title, description, amount, requested_by, notes, target_id, target_type)
       VALUES (@id, @kind, @title, @desc, @amount, @by, @notes, @target_id, @target_type)`,
      {
        id, kind, title,
        desc: description ?? null, amount: amount ?? null, by: req.user.id, notes: notes ?? null,
        target_id: target_id ?? null, target_type: target_type ?? null,
      }
    );
    const result = await query(`SELECT * FROM dbo.approvals WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/:id', authMiddleware, checkRole(['finance', 'warehouse']), async (req, res) => {
  const { status, reason, reviewer_comments } = req.body;

  // Read the target link before opening the transaction
  const lookup = await query(
    `SELECT target_id, target_type FROM dbo.approvals WHERE id = @id`,
    { id: req.params.id }
  );
  if (!lookup.recordset.length) return res.status(404).json({ error: 'Approval not found' });
  const { target_id, target_type } = lookup.recordset[0];

  await poolConnect;
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();

    // Step 1: update approval status
    const approvalReq = new sql.Request(transaction);
    approvalReq.input('status',   status);
    approvalReq.input('by',       req.user.id);
    approvalReq.input('reason',   reason ?? null);
    approvalReq.input('comments', reviewer_comments ?? null);
    approvalReq.input('id',       req.params.id);
    await approvalReq.query(
      `UPDATE dbo.approvals SET
        status = @status,
        decided_by = @by,
        decided_at = GETDATE(),
        reason = @reason,
        reviewer_comments = @comments,
        updated_at = GETDATE()
       WHERE id = @id`
    );

    // Step 2: cascade to the linked resource_allocation or deployment_request.
    // This fires trg_resource_allocation_approved (inventory deduction) or
    // trg_deployment_status_change (team status sync) automatically via DB trigger.
    if (target_id && target_type) {
      const table = target_type === 'resource_allocation'
        ? 'dbo.resource_allocations'
        : 'dbo.deployment_requests';
      const cascadeReq = new sql.Request(transaction);
      cascadeReq.input('status',    status);
      cascadeReq.input('target_id', target_id);
      await cascadeReq.query(
        `UPDATE ${table} SET status = @status, updated_at = GETDATE() WHERE id = @target_id`
      );
    }

    await transaction.commit();

    const result = await query(`SELECT * FROM dbo.approvals WHERE id = @id`, { id: req.params.id });
    res.json(result.recordset[0]);
  } catch (err) {
    try { await transaction.rollback(); } catch (_) {}
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
