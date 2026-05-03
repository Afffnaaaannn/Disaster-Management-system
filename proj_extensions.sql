-- ============================================================
-- proj_extensions.sql
-- Idempotent additions for: emergency escalation + disaster closure.
-- Run AFTER proj.sql. Re-runnable.
-- ============================================================
USE SWIFTDB;
GO

-- ------------------------------------------------------------
-- 1. INCIDENT ESCALATION COLUMN
-- ------------------------------------------------------------
-- Additive: avoids editing the incidents.status CHECK constraint.
-- An "escalated" incident is one where escalated_at IS NOT NULL.
IF COL_LENGTH('dbo.incidents', 'escalated_at') IS NULL
BEGIN
    ALTER TABLE dbo.incidents
        ADD escalated_at DATETIME2 NULL,
            escalation_level INT NOT NULL DEFAULT 0;
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'idx_incidents_escalated')
    CREATE INDEX idx_incidents_escalated
        ON dbo.incidents(escalated_at)
        WHERE escalated_at IS NOT NULL;
GO

-- ------------------------------------------------------------
-- 2. DISASTER EVENT CLOSURE COLUMNS
-- ------------------------------------------------------------
IF COL_LENGTH('dbo.disaster_events', 'status') IS NULL
    ALTER TABLE dbo.disaster_events
        ADD status     NVARCHAR(50)     NOT NULL DEFAULT 'active',
            closed_at  DATETIME2        NULL,
            closed_by  UNIQUEIDENTIFIER NULL REFERENCES dbo.users(id) ON DELETE SET NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_disaster_events_status' AND parent_object_id = OBJECT_ID('dbo.disaster_events')
)
    ALTER TABLE dbo.disaster_events
        ADD CONSTRAINT CK_disaster_events_status CHECK (status IN ('active','closed'));
GO

-- ------------------------------------------------------------
-- 3. STORED PROCEDURE: ESCALATE STALE CRITICAL INCIDENTS
-- ------------------------------------------------------------
-- Finds 'critical' incidents that are still unresolved AND older than
-- @stale_minutes AND not already escalated, then flags them.
-- Logs each escalation into audit_logs.
IF OBJECT_ID('dbo.sp_escalate_stale_incidents', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_escalate_stale_incidents;
GO

CREATE PROCEDURE dbo.sp_escalate_stale_incidents
    @stale_minutes INT = 30,
    @actor_id      UNIQUEIDENTIFIER = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @cutoff DATETIME2 = DATEADD(MINUTE, -@stale_minutes, GETDATE());
    DECLARE @escalated TABLE (id UNIQUEIDENTIFIER, code NVARCHAR(50), title NVARCHAR(500));

    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE i WITH (UPDLOCK, ROWLOCK)
            SET escalated_at     = GETDATE(),
                escalation_level = i.escalation_level + 1
            OUTPUT INSERTED.id, INSERTED.code, INSERTED.title INTO @escalated
            FROM dbo.incidents i
            WHERE i.severity     = 'critical'
              AND i.status       <> 'resolved'
              AND i.escalated_at IS NULL
              AND i.reported_at  < @cutoff;

        -- Audit each escalation
        INSERT INTO dbo.audit_logs (actor_id, action, target_type, target_id, metadata)
        SELECT @actor_id,
               'incident.escalated',
               'incident',
               CAST(e.id AS NVARCHAR(255)),
               CONCAT('{"code":"', e.code, '","stale_minutes":', @stale_minutes, '}')
        FROM @escalated e;

        COMMIT TRANSACTION;

        SELECT id, code, title FROM @escalated;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- ------------------------------------------------------------
-- 4. VIEW: ESCALATED INCIDENTS (for dashboards / alerts)
-- ------------------------------------------------------------
IF OBJECT_ID('dbo.vw_escalated_incidents', 'V') IS NOT NULL
    DROP VIEW dbo.vw_escalated_incidents;
GO

CREATE VIEW dbo.vw_escalated_incidents AS
SELECT  i.id,
        i.code,
        i.title,
        i.type,
        i.severity,
        i.status,
        i.lat, i.lng,
        i.address,
        i.reported_at,
        i.escalated_at,
        i.escalation_level,
        DATEDIFF(MINUTE, i.reported_at, GETDATE()) AS minutes_open
FROM    dbo.incidents i
WHERE   i.escalated_at IS NOT NULL;
GO

-- ------------------------------------------------------------
-- 5. STORED PROCEDURE: CLOSE DISASTER EVENT
-- ------------------------------------------------------------
-- Atomically: marks event closed, freezes budget, resolves any
-- still-open incidents linked to the event window.
-- Linkage between incidents and disaster_events is by overlap with
-- start_date (inclusive) — schema has no incident.disaster_event_id FK,
-- so we resolve all unresolved incidents reported on/after the event's
-- start_date that are still open at closure time.
IF OBJECT_ID('dbo.sp_close_disaster_event', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_close_disaster_event;
GO

CREATE PROCEDURE dbo.sp_close_disaster_event
    @event_id  UNIQUEIDENTIFIER,
    @actor_id  UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @start_date DATETIME2;
    DECLARE @current_status NVARCHAR(50);
    DECLARE @resolved_count INT = 0;

    BEGIN TRY
        BEGIN TRANSACTION;

        SELECT @start_date     = start_date,
               @current_status = status
        FROM   dbo.disaster_events WITH (UPDLOCK, ROWLOCK)
        WHERE  id = @event_id;

        IF @start_date IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50001, 'Disaster event not found.', 1;
        END

        IF @current_status = 'closed'
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50002, 'Disaster event is already closed.', 1;
        END

        -- 1. Resolve any still-open incidents reported during this event
        UPDATE dbo.incidents WITH (UPDLOCK)
            SET status = 'resolved',
                updated_at = GETDATE()
            WHERE status <> 'resolved'
              AND reported_at >= @start_date;

        SET @resolved_count = @@ROWCOUNT;

        -- 2. Freeze the disaster event
        UPDATE dbo.disaster_events
            SET status    = 'closed',
                closed_at = GETDATE(),
                closed_by = @actor_id
            WHERE id = @event_id;

        -- 3. Audit
        INSERT INTO dbo.audit_logs (actor_id, action, target_type, target_id, metadata)
        VALUES (@actor_id,
                'disaster.closed',
                'disaster_event',
                CAST(@event_id AS NVARCHAR(255)),
                CONCAT('{"resolved_incidents":', @resolved_count, '}'));

        COMMIT TRANSACTION;

        SELECT @event_id AS id,
               'closed'  AS status,
               @resolved_count AS resolved_incidents;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- ------------------------------------------------------------
-- 6. APPROVAL LINK COLUMNS (target_id / target_type)
-- ------------------------------------------------------------
-- These columns let an approval row point at the resource_allocation
-- or deployment_request it governs. The PATCH /api/approvals/:id
-- handler reads them to cascade the status change to the linked row.
IF COL_LENGTH('dbo.approvals', 'target_id') IS NULL
    ALTER TABLE dbo.approvals
        ADD target_id   UNIQUEIDENTIFIER NULL,
            target_type NVARCHAR(100)    NULL;
GO

PRINT 'proj_extensions.sql applied successfully.';
GO
