const router = require('express').Router();
const { sql, pool, poolConnect, query, queryWithContext } = require('../db');
const { authMiddleware, checkRole } = require('../middleware/auth');

router.get('/transactions', authMiddleware, async (req, res) => {
  try {
    // Uses vw_finance_summary (transactions JOIN users) so the response includes
    // created_by_name/email without an extra round-trip.
    // RLS on dbo.transactions is still enforced through the view via SESSION_CONTEXT.
    const result = await queryWithContext(
      `SELECT * FROM dbo.vw_finance_summary ORDER BY occurred_at DESC`,
      {},
      req.user.id,
      req.user.role
    );
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/transactions', authMiddleware, checkRole(['finance']), async (req, res) => {
  const { type, amount, category, description, reference, disaster_event_id } = req.body;
  const id = require('crypto').randomUUID();

  await poolConnect;
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();

    // Step 1: insert the transaction record
    const insertReq = new sql.Request(transaction);
    insertReq.input('id', id);
    insertReq.input('type', type);
    insertReq.input('amount', amount);
    insertReq.input('category', category);
    insertReq.input('desc', description ?? null);
    insertReq.input('ref', reference ?? null);
    insertReq.input('by', req.user.id);
    await insertReq.query(
      `INSERT INTO dbo.transactions (id, type, amount, category, description, reference, created_by)
       VALUES (@id, @type, @amount, @category, @desc, @ref, @by)`
    );

    // Step 2: if linked to a disaster event, debit its spent total in the same transaction.
    // If the event row doesn't exist the UPDATE affects 0 rows and we rollback, ensuring
    // a transaction is never recorded against a non-existent budget.
    if (disaster_event_id) {
      const eventReq = new sql.Request(transaction);
      eventReq.input('amount', amount);
      eventReq.input('eventId', disaster_event_id);
      const eventResult = await eventReq.query(
        `UPDATE dbo.disaster_events
         SET spent = spent + @amount
         OUTPUT INSERTED.id
         WHERE id = @eventId`
      );
      if (eventResult.recordset.length === 0) {
        await transaction.rollback();
        return res.status(404).json({ error: 'Disaster event not found; transaction rolled back.' });
      }
    }

    await transaction.commit();

    const result = await query(`SELECT * FROM dbo.transactions WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) {
    try { await transaction.rollback(); } catch (_) {}
    res.status(500).json({ error: err.message });
  }
});

router.get('/disaster-events', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.disaster_events ORDER BY start_date DESC`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/disaster-events', authMiddleware, checkRole(['finance']), async (req, res) => {
  const { name, type, description, budget } = req.body;
  try {
    const id = require('crypto').randomUUID();
    await query(
      `INSERT INTO dbo.disaster_events (id, name, type, description, budget)
       VALUES (@id, @name, @type, @desc, @budget)`,
      { id, name, type, desc: description ?? null, budget: budget ?? 0 }
    );
    const result = await query(`SELECT * FROM dbo.disaster_events WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Close a disaster event (admin only). Atomically:
//   - marks status='closed' + closed_at + closed_by (budget frozen — finance.js
//     only updates spent on existing INSERTs; clients can choose to block new
//     transactions against a closed event in their own logic)
//   - resolves any incidents reported on/after the event start_date that are
//     still unresolved
//   - writes an audit_logs row
// All work happens inside dbo.sp_close_disaster_event with UPDLOCK + ROLLBACK
// on any failure (including "not found" or "already closed").
router.post('/disaster-events/:id/close', authMiddleware, checkRole([]), async (req, res) => {
  try {
    const result = await query(
      `EXEC dbo.sp_close_disaster_event @event_id = @id, @actor_id = @actor`,
      { id: req.params.id, actor: req.user.id }
    );
    res.json(result.recordset?.[0] ?? { id: req.params.id, status: 'closed' });
  } catch (err) {
    // Pass through user-facing errors from THROW 50001/50002
    const msg = err.message || 'Failed to close disaster event.';
    const code = /not found/i.test(msg) ? 404 : /already closed/i.test(msg) ? 409 : 500;
    res.status(code).json({ error: msg });
  }
});

module.exports = router;
