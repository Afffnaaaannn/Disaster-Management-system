-- ============================================================
-- SWIFT DISASTER RESPONSE SYSTEM - SQL SERVER VERSION
-- Run this entire script in SSMS against your database
-- ============================================================

USE master;
GO

-- Create database if it doesn't exist
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = 'SWIFTDB')
BEGIN
    CREATE DATABASE SWIFTDB;
END
GO

USE SWIFTDB;
GO

--SELECT * FROM dbo.users;

-- ============================================================
-- STEP 1: DROP TABLES IF THEY EXIST (COMPLETED clean slate)
-- ============================================================
-- Drop RLS policies and predicate functions before tables (avoids schema-binding conflicts on re-run)
IF EXISTS (SELECT 1 FROM sys.security_policies WHERE name = 'pol_rls_transactions') DROP SECURITY POLICY dbo.pol_rls_transactions;
IF EXISTS (SELECT 1 FROM sys.security_policies WHERE name = 'pol_rls_audit_logs')   DROP SECURITY POLICY dbo.pol_rls_audit_logs;
IF OBJECT_ID('dbo.fn_rls_transactions', 'IF') IS NOT NULL DROP FUNCTION dbo.fn_rls_transactions;
IF OBJECT_ID('dbo.fn_rls_audit_logs',   'IF') IS NOT NULL DROP FUNCTION dbo.fn_rls_audit_logs;

IF OBJECT_ID('dbo.patients',            'U') IS NOT NULL DROP TABLE dbo.patients;
IF OBJECT_ID('dbo.hospitals',           'U') IS NOT NULL DROP TABLE dbo.hospitals;
IF OBJECT_ID('dbo.disaster_events',      'U') IS NOT NULL DROP TABLE dbo.disaster_events;
IF OBJECT_ID('dbo.deployment_requests', 'U') IS NOT NULL DROP TABLE dbo.deployment_requests;
IF OBJECT_ID('dbo.audit_alerts',         'U') IS NOT NULL DROP TABLE dbo.audit_alerts;
IF OBJECT_ID('dbo.audit_logs',           'U') IS NOT NULL DROP TABLE dbo.audit_logs;
IF OBJECT_ID('dbo.custom_reports',       'U') IS NOT NULL DROP TABLE dbo.custom_reports;
IF OBJECT_ID('dbo.approvals',            'U') IS NOT NULL DROP TABLE dbo.approvals;
IF OBJECT_ID('dbo.transactions',         'U') IS NOT NULL DROP TABLE dbo.transactions;
IF OBJECT_ID('dbo.resource_allocations', 'U') IS NOT NULL DROP TABLE dbo.resource_allocations;
IF OBJECT_ID('dbo.resource_requests',    'U') IS NOT NULL DROP TABLE dbo.resource_requests;
IF OBJECT_ID('dbo.resources',            'U') IS NOT NULL DROP TABLE dbo.resources;
IF OBJECT_ID('dbo.incidents',            'U') IS NOT NULL DROP TABLE dbo.incidents;
IF OBJECT_ID('dbo.teams',                'U') IS NOT NULL DROP TABLE dbo.teams;
IF OBJECT_ID('dbo.user_roles',           'U') IS NOT NULL DROP TABLE dbo.user_roles;
IF OBJECT_ID('dbo.profiles',             'U') IS NOT NULL DROP TABLE dbo.profiles;
IF OBJECT_ID('dbo.users',                'U') IS NOT NULL DROP TABLE dbo.users;
GO
-- ============================================================
-- STEP 2: USERS TABLE 
-- ============================================================
CREATE TABLE dbo.users (
    id            UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    email         NVARCHAR(255)  NOT NULL UNIQUE,
    password_hash NVARCHAR(255)  NOT NULL,
    display_name  NVARCHAR(255),
    created_at    DATETIME2      NOT NULL DEFAULT GETDATE(),
    updated_at    DATETIME2      NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 3: PROFILES
-- ============================================================
CREATE TABLE dbo.profiles (
    id           UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    user_id      UNIQUEIDENTIFIER NOT NULL UNIQUE REFERENCES dbo.users(id) ON DELETE CASCADE,
    display_name NVARCHAR(255),
    avatar_url   NVARCHAR(500),
    phone        NVARCHAR(50),
    badge_number NVARCHAR(50),
    created_at   DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at   DATETIME2 NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 4: USER ROLES
-- ============================================================
CREATE TABLE dbo.user_roles (
    id         UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    user_id    UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.users(id) ON DELETE CASCADE,
    role       NVARCHAR(50)     NOT NULL CHECK (role IN ('admin','operator','field_officer','warehouse','finance')),
    created_at DATETIME2        NOT NULL DEFAULT GETDATE(),
    CONSTRAINT uq_user_role UNIQUE (user_id, role)
);
GO

-- ============================================================
-- STEP 5: TEAMS
-- ============================================================
CREATE TABLE dbo.teams (
    id         UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    name       NVARCHAR(255)  NOT NULL UNIQUE,
    status     NVARCHAR(50)   NOT NULL DEFAULT 'available' CHECK (status IN ('available','deployed','off_duty')),
    members    INT            NOT NULL DEFAULT 0,
    team_type  NVARCHAR(100),
    lat        FLOAT,
    lng        FLOAT,
    created_at DATETIME2      NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2      NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 6: INCIDENTS
-- ============================================================
CREATE TABLE dbo.incidents (
    id               UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    code             NVARCHAR(50)  NOT NULL UNIQUE,
    title            NVARCHAR(500) NOT NULL,
    type             NVARCHAR(50)  NOT NULL CHECK (type IN ('fire','flood','medical','accident','earthquake','structural')),
    severity         NVARCHAR(50)  NOT NULL CHECK (severity IN ('critical','high','medium','low')),
    status           NVARCHAR(50)  NOT NULL DEFAULT 'open' CHECK (status IN ('open','assigned','in_progress','resolved')),
    lat              FLOAT         NOT NULL,
    lng              FLOAT         NOT NULL,
    address          NVARCHAR(500),
    description      NVARCHAR(MAX),
    assigned_team_id UNIQUEIDENTIFIER REFERENCES dbo.teams(id) ON DELETE SET NULL,
    reported_by      UNIQUEIDENTIFIER REFERENCES dbo.users(id) ON DELETE SET NULL,
    reported_at      DATETIME2     NOT NULL DEFAULT GETDATE(),
    resolved_at      DATETIME2,
    created_at       DATETIME2     NOT NULL DEFAULT GETDATE(),
    updated_at       DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 7: RESOURCES
-- ============================================================
CREATE TABLE dbo.resources (
    id         UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    name       NVARCHAR(255) NOT NULL UNIQUE,
    category   NVARCHAR(50)  NOT NULL CHECK (category IN ('water','food','medical','shelter','equipment')),
    quantity   INT           NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    threshold  INT           NOT NULL DEFAULT 0,
    unit       NVARCHAR(50)  NOT NULL DEFAULT 'units',
    created_at DATETIME2     NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 8: RESOURCE REQUESTS
-- ============================================================
CREATE TABLE dbo.resource_requests (
    id           UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    resource_id  UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.resources(id) ON DELETE CASCADE,
    incident_id  UNIQUEIDENTIFIER REFERENCES dbo.incidents(id) ON DELETE SET NULL,
    requested_by UNIQUEIDENTIFIER REFERENCES dbo.users(id) ON DELETE SET NULL,
    quantity     INT          NOT NULL,
    status       NVARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','dispatched','rejected')),
    notes        NVARCHAR(MAX),
    approved_by  UNIQUEIDENTIFIER REFERENCES dbo.users(id),
    approved_at  DATETIME2,
    created_at   DATETIME2    NOT NULL DEFAULT GETDATE(),
    updated_at   DATETIME2    NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 9: RESOURCE ALLOCATIONS
-- ============================================================
CREATE TABLE dbo.resource_allocations (
    id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    resource_id UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.resources(id),
    incident_id UNIQUEIDENTIFIER REFERENCES dbo.incidents(id),
    quantity    INT          NOT NULL,
    status      NVARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','dispatched','rejected','executed')),
    created_by  UNIQUEIDENTIFIER REFERENCES dbo.users(id),
    created_at  DATETIME2    NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 10: TRANSACTIONS
-- ============================================================
CREATE TABLE dbo.transactions (
    id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    type        NVARCHAR(50)    NOT NULL CHECK (type IN ('donation','expense')),
    amount      DECIMAL(12,2)   NOT NULL,
    category    NVARCHAR(255)   NOT NULL,
    description NVARCHAR(MAX),
    reference   NVARCHAR(255),
    created_by  UNIQUEIDENTIFIER REFERENCES dbo.users(id) ON DELETE SET NULL,
    occurred_at DATETIME2       NOT NULL DEFAULT GETDATE(),
    created_at  DATETIME2       NOT NULL DEFAULT GETDATE(),
    updated_at  DATETIME2       NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 11: APPROVALS
-- ============================================================
CREATE TABLE dbo.approvals (
    id               UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    kind             NVARCHAR(50)  NOT NULL CHECK (kind IN ('resource','financial')),
    title            NVARCHAR(500) NOT NULL,
    description      NVARCHAR(MAX),
    amount           DECIMAL(12,2),
    requested_by     UNIQUEIDENTIFIER REFERENCES dbo.users(id) ON DELETE SET NULL,
    status           NVARCHAR(50)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','executed')),
    decided_by       UNIQUEIDENTIFIER REFERENCES dbo.users(id),
    decided_at       DATETIME2,
    reason           NVARCHAR(MAX),
    reviewer_comments NVARCHAR(MAX),
    notes            NVARCHAR(MAX),
    target_id        UNIQUEIDENTIFIER NULL,
    target_type      NVARCHAR(50) NULL CHECK (target_type IN ('resource_allocation','deployment_request')),
    created_at       DATETIME2     NOT NULL DEFAULT GETDATE(),
    updated_at       DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 12: HOSPITALS
-- ============================================================
CREATE TABLE dbo.hospitals (
    id              UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    name            NVARCHAR(255) NOT NULL UNIQUE,
    address         NVARCHAR(500),
    phone           NVARCHAR(50),
    contact_person  NVARCHAR(255),
    status          NVARCHAR(50)  NOT NULL DEFAULT 'operational' CHECK (status IN ('operational','at_capacity','overwhelmed','offline')),
    total_beds      INT           NOT NULL DEFAULT 0,
    available_beds  INT           NOT NULL DEFAULT 0,
    lat             FLOAT,
    lng             FLOAT,
    created_at      DATETIME2     NOT NULL DEFAULT GETDATE(),
    updated_at      DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 13: PATIENTS
-- ============================================================
CREATE TABLE dbo.patients (
    id            UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    name          NVARCHAR(255) NOT NULL,
    age           INT,
    hospital_id   UNIQUEIDENTIFIER REFERENCES dbo.hospitals(id) ON DELETE SET NULL,
    severity      NVARCHAR(50)  NOT NULL DEFAULT 'high' CHECK (severity IN ('critical','high','medium','low')),
    status        NVARCHAR(50)  NOT NULL DEFAULT 'admitted',
    medical_notes NVARCHAR(MAX),
    admitted_at   DATETIME2     NOT NULL DEFAULT GETDATE(),
    created_at    DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 14: DEPLOYMENT REQUESTS
-- ============================================================
CREATE TABLE dbo.deployment_requests (
    id               UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    team_id          UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.teams(id) ON DELETE CASCADE,
    incident_id      UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.incidents(id) ON DELETE CASCADE,
    requested_by     UNIQUEIDENTIFIER REFERENCES dbo.users(id) ON DELETE SET NULL,
    approved_by      UNIQUEIDENTIFIER REFERENCES dbo.users(id),
    status           NVARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','executed')),
    priority         NVARCHAR(50) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','critical')),
    deployment_notes NVARCHAR(MAX),
    rejected_reason  NVARCHAR(MAX),
    created_at       DATETIME2    NOT NULL DEFAULT GETDATE(),
    updated_at       DATETIME2    NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 15: DISASTER EVENTS
-- ============================================================
CREATE TABLE dbo.disaster_events (
    id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    name        NVARCHAR(255)  NOT NULL,
    type        NVARCHAR(100)  NOT NULL,
    description NVARCHAR(MAX),
    start_date  DATETIME2      NOT NULL DEFAULT GETDATE(),
    budget      DECIMAL(12,2)  DEFAULT 0,
    spent       DECIMAL(12,2)  DEFAULT 0,
    created_at  DATETIME2      NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 16: AUDIT LOGS
-- ============================================================
CREATE TABLE dbo.audit_logs (
    id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    actor_id    UNIQUEIDENTIFIER REFERENCES dbo.users(id) ON DELETE SET NULL,
    action      NVARCHAR(255) NOT NULL,
    target_type NVARCHAR(255),
    target_id   NVARCHAR(255),
    metadata    NVARCHAR(MAX),
    created_at  DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 17: CUSTOM REPORTS
-- ============================================================
CREATE TABLE dbo.custom_reports (
    id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    user_id     UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.users(id) ON DELETE CASCADE,
    name        NVARCHAR(255)    NOT NULL,
    description NVARCHAR(MAX),
    filters     NVARCHAR(MAX),
    report_type NVARCHAR(100),
    created_at  DATETIME2        NOT NULL DEFAULT GETDATE(),
    updated_at  DATETIME2        NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- STEP 18: INDEXES FOR PERFORMANCE
-- ============================================================
CREATE INDEX idx_incidents_status         ON dbo.incidents(status);
CREATE INDEX idx_incidents_severity       ON dbo.incidents(severity);
CREATE INDEX idx_incidents_type_severity  ON dbo.incidents(type, severity);
CREATE INDEX idx_incidents_status_date    ON dbo.incidents(status, reported_at DESC);
CREATE INDEX idx_resource_req_status_date ON dbo.resource_requests(status, created_at DESC);
CREATE INDEX idx_approvals_kind_status    ON dbo.approvals(kind, status, created_at DESC);
CREATE INDEX idx_transactions_type_date   ON dbo.transactions(type, occurred_at DESC);
CREATE INDEX idx_audit_logs_created_at    ON dbo.audit_logs(created_at DESC);
CREATE INDEX idx_teams_status             ON dbo.teams(status);
CREATE INDEX idx_resources_quantity       ON dbo.resources(quantity);
CREATE INDEX idx_deployment_status        ON dbo.deployment_requests(status);
CREATE INDEX idx_incidents_location       ON dbo.incidents(address);
CREATE INDEX idx_transactions_category    ON dbo.transactions(category);
CREATE INDEX idx_resources_category       ON dbo.resources(category);
CREATE INDEX idx_audit_logs_actor         ON dbo.audit_logs(actor_id);
GO

-- ============================================================
-- STEP 19: TRIGGERS
-- ============================================================

-- Update updated_at on teams
CREATE OR ALTER TRIGGER trg_teams_updated_at
ON dbo.teams
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.teams
    SET updated_at = GETDATE()
    WHERE id IN (SELECT id FROM inserted);
END;
GO

-- Update updated_at on incidents
CREATE OR ALTER TRIGGER trg_incidents_updated_at
ON dbo.incidents
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.incidents
    SET updated_at = GETDATE()
    WHERE id IN (SELECT id FROM inserted);
END;
GO

-- Update updated_at on resources
CREATE OR ALTER TRIGGER trg_resources_updated_at
ON dbo.resources
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.resources
    SET updated_at = GETDATE()
    WHERE id IN (SELECT id FROM inserted);
END;
GO


-- Update updated_at on approvals
CREATE OR ALTER TRIGGER trg_approvals_updated_at
ON dbo.approvals
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.approvals
    SET updated_at = GETDATE()
    WHERE id IN (SELECT id FROM inserted);
END;
GO

-- Auto update team status when deployment is approved/rejected
CREATE OR ALTER TRIGGER trg_deployment_status_change
ON dbo.deployment_requests
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    -- When approved: set team to deployed
    UPDATE dbo.teams
    SET status = 'deployed', updated_at = GETDATE()
    WHERE id IN (
        SELECT i.team_id FROM inserted i
        JOIN deleted d ON i.id = d.id
        WHERE i.status = 'approved' AND d.status = 'pending'
    );

    -- When rejected: set team back to available
    UPDATE dbo.teams
    SET status = 'available', updated_at = GETDATE()
    WHERE id IN (
        SELECT i.team_id FROM inserted i
        JOIN deleted d ON i.id = d.id
        WHERE i.status = 'rejected' AND d.status = 'pending'
    );

    -- When executed: deployment complete, return team to available
    UPDATE dbo.teams
    SET status = 'available', updated_at = GETDATE()
    WHERE id IN (
        SELECT i.team_id FROM inserted i
        JOIN deleted d ON i.id = d.id
        WHERE i.status = 'executed' AND d.status = 'approved'
    );
END;
GO

-- Prevent negative resource quantity
CREATE OR ALTER TRIGGER trg_prevent_negative_resources
ON dbo.resources
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted WHERE quantity < 0)
    BEGIN
        RAISERROR('Resource quantity cannot be negative.', 16, 1);
        ROLLBACK TRANSACTION;
    END;
END;
GO

-- Auto update resource quantity when allocation is approved
CREATE OR ALTER TRIGGER trg_resource_allocation_approved
ON dbo.resource_allocations
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE r
    SET r.quantity = r.quantity - i.quantity, 
        r.updated_at = GETDATE()
    FROM dbo.resources r
    JOIN inserted i ON r.id = i.resource_id
    JOIN deleted d  ON i.id = d.id
    WHERE i.status = 'approved' AND d.status = 'pending';
END;
GO

-- Audit log trigger for incidents
CREATE OR ALTER TRIGGER trg_audit_incidents
ON dbo.incidents
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'UPDATE', 'incidents', CAST(i.id AS NVARCHAR(36)), 
               '{"title":"' + i.title + '","status":"' + i.status + '"}'
        FROM inserted i;
    ELSE IF EXISTS (SELECT 1 FROM inserted)
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'INSERT', 'incidents', CAST(i.id AS NVARCHAR(36)),
               '{"title":"' + i.title + '","severity":"' + i.severity + '"}'
        FROM inserted i;
    ELSE
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'DELETE', 'incidents', CAST(d.id AS NVARCHAR(36)), NULL
        FROM deleted d;
END;
GO

-- Audit log trigger for approvals
CREATE OR ALTER TRIGGER trg_audit_approvals
ON dbo.approvals
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted)
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'UPDATE', 'approvals', CAST(i.id AS NVARCHAR(36)),
               '{"title":"' + i.title + '","status":"' + i.status + '"}'
        FROM inserted i;
    ELSE
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'INSERT', 'approvals', CAST(i.id AS NVARCHAR(36)),
               '{"title":"' + i.title + '","kind":"' + i.kind + '"}'
        FROM inserted i;
END;
GO

-- Audit log trigger for financial transactions
CREATE OR ALTER TRIGGER trg_audit_transactions
ON dbo.transactions
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted)
        -- UPDATE: capture old amount vs new amount for change tracking
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT
            'UPDATE',
            'transactions',
            CAST(i.id AS NVARCHAR(36)),
            '{"type":"' + i.type
                + '","amount":' + CAST(i.amount AS NVARCHAR(20))
                + ',"category":"' + i.category + '"}'
        FROM inserted i;
    ELSE
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT
            'INSERT',
            'transactions',
            CAST(i.id AS NVARCHAR(36)),
            '{"type":"' + i.type
                + '","amount":' + CAST(i.amount AS NVARCHAR(20))
                + ',"category":"' + i.category + '"}'
        FROM inserted i;
END;
GO

-- Audit log trigger for teams
CREATE OR ALTER TRIGGER trg_audit_teams
ON dbo.teams
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'UPDATE', 'teams', CAST(i.id AS NVARCHAR(36)),
               '{"name":"' + i.name + '","status":"' + i.status + '"}'
        FROM inserted i;
    ELSE IF EXISTS (SELECT 1 FROM inserted)
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'INSERT', 'teams', CAST(i.id AS NVARCHAR(36)),
               '{"name":"' + i.name + '","status":"' + i.status + '"}'
        FROM inserted i;
    ELSE
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'DELETE', 'teams', CAST(d.id AS NVARCHAR(36)), NULL
        FROM deleted d;
END;
GO

-- Audit log trigger for resources
CREATE OR ALTER TRIGGER trg_audit_resources
ON dbo.resources
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'UPDATE', 'resources', CAST(i.id AS NVARCHAR(36)),
               '{"name":"' + i.name + '","quantity":' + CAST(i.quantity AS NVARCHAR(20))
                   + ',"category":"' + i.category + '"}'
        FROM inserted i;
    ELSE IF EXISTS (SELECT 1 FROM inserted)
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'INSERT', 'resources', CAST(i.id AS NVARCHAR(36)),
               '{"name":"' + i.name + '","quantity":' + CAST(i.quantity AS NVARCHAR(20))
                   + ',"category":"' + i.category + '"}'
        FROM inserted i;
    ELSE
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'DELETE', 'resources', CAST(d.id AS NVARCHAR(36)), NULL
        FROM deleted d;
END;
GO

-- Audit log trigger for hospitals
CREATE OR ALTER TRIGGER trg_audit_hospitals
ON dbo.hospitals
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'UPDATE', 'hospitals', CAST(i.id AS NVARCHAR(36)),
               '{"name":"' + i.name + '","status":"' + i.status
                   + '","available_beds":' + CAST(i.available_beds AS NVARCHAR(10)) + '}'
        FROM inserted i;
    ELSE IF EXISTS (SELECT 1 FROM inserted)
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'INSERT', 'hospitals', CAST(i.id AS NVARCHAR(36)),
               '{"name":"' + i.name + '","total_beds":' + CAST(i.total_beds AS NVARCHAR(10)) + '}'
        FROM inserted i;
    ELSE
        INSERT INTO dbo.audit_logs (action, target_type, target_id, metadata)
        SELECT 'DELETE', 'hospitals', CAST(d.id AS NVARCHAR(36)), NULL
        FROM deleted d;
END;
GO

-- ============================================================
-- STEP 20: VIEWS
-- ============================================================

-- Finance view: transactions enriched with creator info (all original columns preserved)
CREATE OR ALTER VIEW dbo.vw_finance_summary AS
SELECT
    t.id,
    t.type,
    t.amount,
    t.category,
    t.description,
    t.reference,
    t.occurred_at,
    t.created_by,
    t.created_at,
    t.updated_at,
    u.email        AS created_by_email,
    u.display_name AS created_by_name
FROM dbo.transactions t
LEFT JOIN dbo.users u ON t.created_by = u.id;
GO

-- Warehouse view: resources with stock status
CREATE OR ALTER VIEW dbo.vw_warehouse_resources AS
SELECT
    r.id,
    r.name,
    r.category,
    r.quantity,
    r.threshold,
    r.unit,
    CASE
        WHEN r.quantity < r.threshold * 0.5 THEN 'critical'
        WHEN r.quantity < r.threshold       THEN 'low'
        ELSE 'stable'
    END AS health_status,
    CAST(
        CASE WHEN r.threshold > 0
             THEN (CAST(r.quantity AS FLOAT) / r.threshold) * 100
             ELSE 0
        END AS DECIMAL(5,1)
    ) AS utilization_pct
FROM dbo.resources r;
GO

-- Field officer view: active incidents
CREATE OR ALTER VIEW dbo.vw_active_incidents AS
SELECT
    i.id,
    i.code,
    i.title,
    i.type,
    i.severity,
    i.status,
    i.address,
    i.lat,
    i.lng,
    i.reported_at,
    t.name AS assigned_team_name,
    t.status AS team_status
FROM dbo.incidents i
LEFT JOIN dbo.teams t ON i.assigned_team_id = t.id
WHERE i.status != 'resolved';
GO

-- Hospital capacity view
CREATE OR ALTER VIEW dbo.vw_hospital_capacity AS
SELECT
    h.id,
    h.name,
    h.status,
    h.total_beds,
    h.available_beds,
    h.total_beds - h.available_beds AS occupied_beds,
    CAST(
        CASE WHEN h.total_beds > 0
             THEN (CAST(h.total_beds - h.available_beds AS FLOAT) / h.total_beds) * 100
             ELSE 0
        END AS DECIMAL(5,1)
    ) AS bed_utilization_pct,
    COUNT(p.id) AS patient_count
FROM dbo.hospitals h
LEFT JOIN dbo.patients p ON h.id = p.hospital_id
GROUP BY h.id, h.name, h.status, h.total_beds, h.available_beds;
GO

-- Approval workflow view
CREATE OR ALTER VIEW dbo.vw_approval_workflow AS
SELECT
    a.id,
    a.kind,
    a.title,
    a.amount,
    a.status,
    a.created_at,
    a.decided_at,
    a.reason,
    u1.email AS requested_by_email,
    u2.email AS decided_by_email,
    DATEDIFF(HOUR, a.created_at, ISNULL(a.decided_at, GETDATE())) AS hours_to_decision
FROM dbo.approvals a
LEFT JOIN dbo.users u1 ON a.requested_by = u1.id
LEFT JOIN dbo.users u2 ON a.decided_by  = u2.id;
GO

-- ============================================================
-- STEP 21: SEED DATA
-- ============================================================

-- Admin user (password: Admin@123)
INSERT INTO dbo.users (id, email, password_hash, display_name)
VALUES ('801D1D09-00BE-445A-B38C-D635D5B4EFD2', 'admin@SWIFT.com', 
        '$2b$10$placeholder_hash_replace_with_real', 'System Admin');

INSERT INTO dbo.user_roles (user_id, role)
VALUES ('801D1D09-00BE-445A-B38C-D635D5B4EFD2', 'admin');

INSERT INTO dbo.profiles (user_id, display_name)
VALUES ('801D1D09-00BE-445A-B38C-D635D5B4EFD2', 'System Admin');

-- Teams
INSERT INTO dbo.teams (name, status, members, lat, lng) VALUES
('Shaheen-1',   'available', 6, 24.8607, 67.0011),
('Ghazi-3',     'available', 5, 24.8830, 67.0640),
('Hilal-2',     'available', 4, 24.8138, 67.0300),
('Markhor-4',   'available', 5, 24.9056, 67.0822),
('Rescue-1122', 'available', 3, 24.8500, 67.0300),
('Bahadur-1',   'available', 6, 24.7950, 66.9750),
('Faisal-2',    'off_duty',  4, 24.9300, 67.1100);

-- Incidents
INSERT INTO dbo.incidents (code, title, type, severity, status, lat, lng, address, description, reported_at) VALUES
('INC-1042', 'Structure fire — apartment block',            'fire',       'critical', 'in_progress', 24.8615, 67.0099, 'Saddar, near Empress Market, Karachi',         '3-alarm fire on 4th floor. Evacuation in progress.',        DATEADD(MINUTE, -6,  GETDATE())),
('INC-1041', 'Multi-vehicle collision on Shahrah-e-Faisal', 'accident',   'high',     'assigned',    24.8700, 67.0680, 'Shahrah-e-Faisal near Nursery, Karachi',       '5 vehicles, multiple injured. Lanes blocked.',              DATEADD(MINUTE, -14, GETDATE())),
('INC-1040', 'Urban flooding in DHA basements',             'flood',      'medium',   'open',        24.8000, 67.0300, 'DHA Phase 5, Karachi',                         'Storm drain backup affecting 4 buildings.',                 DATEADD(MINUTE, -38, GETDATE())),
('INC-1039', 'Medical emergency — cardiac arrest',          'medical',    'high',     'in_progress', 24.8920, 67.0820, 'Gulshan-e-Iqbal Block 6, Karachi',             '60yo male, cardiac arrest. CPR in progress.',               DATEADD(MINUTE, -22, GETDATE())),
('INC-1038', 'Minor structural damage after tremor',        'structural', 'low',      'resolved',    24.9180, 67.0980, 'North Nazimabad, Karachi',                     'Wall cracks after small tremor. Inspected, safe.',          DATEADD(MINUTE, -92, GETDATE())),
('INC-1037', 'Gas leak reported',                           'structural', 'critical', 'open',        24.8470, 67.0010, 'Clifton Block 2, near Sea View, Karachi',      'Strong odor reported by multiple callers. Area cordoned.',  DATEADD(MINUTE, -2,  GETDATE()));

-- Resources
INSERT INTO dbo.resources (name, category, quantity, threshold, unit) VALUES
('Drinking Water (1L bottles)', 'water',      5000, 1000, 'bottles'),
('Emergency Food Packs',        'food',       1200,  300, 'packs'),
('First Aid Kits',              'medical',     300,   80, 'kits'),
('Stretchers',                  'medical',      40,   10, 'units'),
('Tents (4-person)',            'shelter',     150,   30, 'tents'),
('Blankets',                    'shelter',     800,  200, 'units'),
('Generators (5kW)',            'equipment',    20,    5, 'units'),
('Rescue Rope (50m)',           'equipment',    60,   15, 'rolls'),
('Oxygen Cylinders',            'medical',      80,   20, 'units'),
('Sandbags',                    'equipment',  3000,  500, 'bags');

-- Hospitals
INSERT INTO dbo.hospitals (name, address, phone, contact_person, status, total_beds, available_beds) VALUES
('Jinnah Hospital',          'Rafiqui Shaheed Rd, Karachi',     '021-9921-5740', 'Dr. Fatima Khan',   'operational',  500, 120),
('Civil Hospital Karachi',   'Bandar Rd, Karachi',              '021-9921-3270', 'Dr. Ahmed Raza',    'operational',  800, 200),
('Aga Khan Hospital',        'Stadium Rd, Karachi',             '021-3486-2000', 'Dr. Sara Ali',      'at_capacity',  300,  10),
('Liaquat National Hospital','Karachi National Stadium, Karachi','021-3412-7000', 'Dr. Usman Sheikh', 'operational',  400,  90);

-- Transactions (sample financial data)
INSERT INTO dbo.transactions (type, amount, category, description, occurred_at) VALUES
('donation', 500000.00, 'Emergency Fund',   'Government emergency relief allocation',    DATEADD(DAY, -5, GETDATE())),
('donation', 150000.00, 'Medical Supplies', 'NGO donation for medical equipment',        DATEADD(DAY, -4, GETDATE())),
('expense',   45000.00, 'Logistics',        'Fuel and transport for rescue teams',       DATEADD(DAY, -3, GETDATE())),
('expense',   30000.00, 'Medical',          'Emergency medicine procurement',            DATEADD(DAY, -2, GETDATE())),
('donation',  75000.00, 'Food Relief',      'Corporate donation for food supplies',      DATEADD(DAY, -1, GETDATE())),
('expense',   20000.00, 'Equipment',        'Generator rental for flood zone',           GETDATE());

-- Approvals (sample)
INSERT INTO dbo.approvals (kind, title, description, amount, status) VALUES
('financial', 'Emergency fuel procurement',          'Fuel needed for 5 rescue vehicles',   25000.00, 'pending'),
('resource',  'Medical supply dispatch to INC-1042', 'First aid kits and oxygen cylinders',  NULL,     'pending'),
('financial', 'Food pack distribution — DHA',        'Emergency food for 500 families',     50000.00, 'approved'),
('resource',  'Tent allocation for flood victims',   '50 tents needed at DHA Phase 5',       NULL,     'approved');

GO

-- ============================================================
-- STEP 22: VERIFY SETUP
-- ============================================================
SELECT 'users'               AS tbl, COUNT(*) AS rows FROM dbo.users               UNION ALL
SELECT 'teams',                       COUNT(*)         FROM dbo.teams               UNION ALL
SELECT 'incidents',                   COUNT(*)         FROM dbo.incidents           UNION ALL
SELECT 'resources',                   COUNT(*)         FROM dbo.resources           UNION ALL
SELECT 'hospitals',                   COUNT(*)         FROM dbo.hospitals           UNION ALL
SELECT 'transactions',                COUNT(*)         FROM dbo.transactions        UNION ALL
SELECT 'approvals',                   COUNT(*)         FROM dbo.approvals;
GO

-- ============================================================
-- STEP 23: ROW-LEVEL SECURITY (RLS)
-- The backend sets SESSION_CONTEXT(N'user_id') and
-- SESSION_CONTEXT(N'user_role') via sp_set_session_context
-- before every user-facing query.  When context is NULL
-- (direct SSMS / service-account connections) all rows
-- are visible so admin operations are never blocked.
-- ============================================================

-- Finance Officers + Admins see every transaction row.
-- All other authenticated roles see only their own rows.
CREATE OR ALTER FUNCTION dbo.fn_rls_transactions(@created_by UNIQUEIDENTIFIER)
RETURNS TABLE
WITH SCHEMABINDING
AS
RETURN
    SELECT 1 AS granted
    WHERE
        SESSION_CONTEXT(N'user_role') IS NULL
        OR CAST(SESSION_CONTEXT(N'user_role') AS NVARCHAR(50)) IN ('finance', 'admin')
        OR (
            @created_by IS NOT NULL AND
            @created_by = TRY_CAST(SESSION_CONTEXT(N'user_id') AS UNIQUEIDENTIFIER)
        );
GO

-- Admins see every audit-log entry.
-- All other roles see only entries where they are the actor.
CREATE OR ALTER FUNCTION dbo.fn_rls_audit_logs(@actor_id UNIQUEIDENTIFIER)
RETURNS TABLE
WITH SCHEMABINDING
AS
RETURN
    SELECT 1 AS granted
    WHERE
        SESSION_CONTEXT(N'user_role') IS NULL
        OR CAST(SESSION_CONTEXT(N'user_role') AS NVARCHAR(50)) = 'admin'
        OR (
            @actor_id IS NOT NULL AND
            @actor_id = TRY_CAST(SESSION_CONTEXT(N'user_id') AS UNIQUEIDENTIFIER)
        );
GO

CREATE SECURITY POLICY dbo.pol_rls_transactions
    ADD FILTER PREDICATE dbo.fn_rls_transactions(created_by)
    ON dbo.transactions
    WITH (STATE = ON);
GO

CREATE SECURITY POLICY dbo.pol_rls_audit_logs
    ADD FILTER PREDICATE dbo.fn_rls_audit_logs(actor_id)
    ON dbo.audit_logs
    WITH (STATE = ON);
GO

USE SwiftDB;
GO

CREATE OR ALTER TRIGGER trg_resource_allocation_approved
ON dbo.resource_allocations
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE r
    SET r.quantity = r.quantity - i.quantity,
        r.updated_at = GETDATE()
    FROM dbo.resources r
    JOIN inserted i ON r.id = i.resource_id
    JOIN deleted d  ON i.id = d.id
    WHERE i.status = 'approved' AND d.status = 'pending';
END;
GO

/* EXEC sys.sp_configure N'remote access', 1;
RECONFIGURE WITH OVERRIDE; */