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
