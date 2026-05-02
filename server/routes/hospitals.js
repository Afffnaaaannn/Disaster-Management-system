const router = require('express').Router();
const { query } = require('../db');
const { authMiddleware } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.hospitals ORDER BY name`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', authMiddleware, async (req, res) => {
  const { name, address, phone, contact_person, total_beds } = req.body;
  try {
    const id = require('crypto').randomUUID();
    await query(
      `INSERT INTO dbo.hospitals (id, name, address, phone, contact_person, total_beds, available_beds)
       VALUES (@id, @name, @address, @phone, @contact, @total, @available)`,
      { id, name, address: address ?? null, phone: phone ?? null, contact: contact_person ?? null, total: total_beds ?? 0, available: total_beds ?? 0 }
    );
    const result = await query(`SELECT * FROM dbo.hospitals WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/:id', authMiddleware, async (req, res) => {
  const { available_beds, status } = req.body;
  try {
    await query(
      `UPDATE dbo.hospitals SET
        available_beds = COALESCE(@beds, available_beds),
        status = COALESCE(@status, status),
        updated_at = GETDATE()
       WHERE id = @id`,
      { beds: available_beds ?? null, status: status ?? null, id: req.params.id }
    );
    const result = await query(`SELECT * FROM dbo.hospitals WHERE id = @id`, { id: req.params.id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/patients', authMiddleware, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM dbo.patients ORDER BY admitted_at DESC`);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/patients', authMiddleware, async (req, res) => {
  const { name, age, hospital_id, severity, medical_notes } = req.body;
  try {
    const id = require('crypto').randomUUID();
    await query(
      `INSERT INTO dbo.patients (id, name, age, hospital_id, severity, medical_notes)
       VALUES (@id, @name, @age, @hospital, @severity, @notes)`,
      { id, name, age: age ?? null, hospital: hospital_id, severity, notes: medical_notes ?? null }
    );
    // Decrement available beds
    await query(
      `UPDATE dbo.hospitals SET available_beds = available_beds - 1, updated_at = GETDATE()
       WHERE id = @hospital AND available_beds > 0`,
      { hospital: hospital_id }
    );
    const result = await query(`SELECT * FROM dbo.patients WHERE id = @id`, { id });
    res.json(result.recordset[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
