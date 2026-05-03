require('dotenv').config({ path: require('path').join(__dirname, '.env') });

if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Add it to server/.env');
  process.exit(1);
}

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes        = require('./routes/auth');
const incidentRoutes    = require('./routes/incidents');
const teamRoutes        = require('./routes/teams');
const resourceRoutes    = require('./routes/resources');
const approvalRoutes    = require('./routes/approvals');
const deploymentRoutes  = require('./routes/deployments');
const financeRoutes     = require('./routes/finance');
const hospitalRoutes    = require('./routes/hospitals');
const adminRoutes       = require('./routes/admin');

const app = express();

app.use(cors({ origin: ['http://localhost:3000', 'http://localhost:3001'], credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth',        authRoutes);
app.use('/api/incidents',   incidentRoutes);
app.use('/api/teams',       teamRoutes);
app.use('/api/resources',   resourceRoutes);
app.use('/api/approvals',   approvalRoutes);
app.use('/api/deployments', deploymentRoutes);
app.use('/api/finance',     financeRoutes);
app.use('/api/hospitals',   hospitalRoutes);
app.use('/api/admin',       adminRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

const PORT = 4000;
app.listen(PORT, () => console.log(`Disaster Alert System API running on http://localhost:${PORT}`));

// Background job: every 5 minutes, escalate critical incidents that have been
// open for >30 minutes without resolution. Idempotent — sp only flags incidents
// that are not already escalated. Failures are logged but do not crash the server.
const { query } = require('./db');
const ESCALATION_INTERVAL_MS = 5 * 60 * 1000;
const ESCALATION_STALE_MINUTES = 30;
setInterval(async () => {
  try {
    const result = await query(
      `EXEC dbo.sp_escalate_stale_incidents @stale_minutes = @sm, @actor_id = NULL`,
      { sm: ESCALATION_STALE_MINUTES }
    );
    const count = result.recordset?.length ?? 0;
    if (count > 0) console.log(`[escalation] flagged ${count} stale critical incident(s).`);
  } catch (err) {
    console.error('[escalation] sweep failed:', err.message);
  }
}, ESCALATION_INTERVAL_MS);
