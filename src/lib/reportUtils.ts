/**
 * Report generation utilities for creating CSV, JSON, and PDF exports
 */

export interface ReportGeneratorOptions {
  filename: string;
  data: any[];
  format: "csv" | "json" | "tsv";
}

export function generateCSVReport(options: ReportGeneratorOptions): Blob {
  const { data, filename } = options;

  if (data.length === 0) {
    return new Blob([], { type: "text/csv" });
  }

  const headers = Object.keys(data[0]);
  const rows = data.map((obj) =>
    headers.map((header) => {
      const value = obj[header];
      // Escape values that contain commas, quotes, or newlines
      if (typeof value === "string" && (value.includes(",") || value.includes('"') || value.includes("\n"))) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value ?? "";
    })
  );

  const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
  return new Blob([csv], { type: "text/csv;charset=utf-8;" });
}

export function generateJSONReport(options: ReportGeneratorOptions): Blob {
  const { data } = options;
  const json = JSON.stringify(data, null, 2);
  return new Blob([json], { type: "application/json;charset=utf-8;" });
}

export function generateTSVReport(options: ReportGeneratorOptions): Blob {
  const { data } = options;

  if (data.length === 0) {
    return new Blob([], { type: "text/tab-separated-values" });
  }

  const headers = Object.keys(data[0]);
  const rows = data.map((obj) => headers.map((header) => obj[header] ?? ""));

  const tsv = [headers.join("\t"), ...rows.map((row) => row.join("\t"))].join("\n");
  return new Blob([tsv], { type: "text/tab-separated-values;charset=utf-8;" });
}

export function downloadReport(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateCompleteReport(
  options: ReportGeneratorOptions,
  metadata?: {
    generatedAt?: Date;
    generatedBy?: string;
    title?: string;
    description?: string;
  }
) {
  const timestamp = new Date().toISOString();
  const enrichedData = options.data.map((row) => ({
    ...row,
    _metadata: {
      generatedAt: metadata?.generatedAt || timestamp,
      generatedBy: metadata?.generatedBy,
      reportTitle: metadata?.title,
    },
  }));

  return generateReport({ ...options, data: enrichedData }, options.format);
}

function generateReport(
  options: ReportGeneratorOptions,
  format: "csv" | "json" | "tsv"
): Blob {
  const { data } = options;

  switch (format) {
    case "csv":
      return generateCSVReport(options);
    case "json":
      return generateJSONReport(options);
    case "tsv":
      return generateTSVReport(options);
    default:
      return generateCSVReport(options);
  }
}

export function createLocationHeatmapData(locations: any[]) {
  return locations.map((loc) => ({
    lat: loc.lat,
    lng: loc.lng,
    intensity: Math.min(100, (loc.total_incidents / 100) * 100), // Normalize to 0-100
    label: `${loc.address}: ${loc.total_incidents} incidents`,
    location: loc.address,
    critical: loc.critical_count || 0,
    high: loc.high_count || 0,
    medium: loc.medium_count || 0,
    low: loc.low_count || 0,
    avgResponseHours: Math.round(loc.avg_response_hours || 0),
  }));
}

export function aggregateByPeriod(incidents: any[], periodType: "day" | "week" | "month") {
  const grouped: Record<string, any> = {};

  incidents.forEach((incident) => {
    const date = new Date(incident.reported_at);
    let key: string;

    if (periodType === "day") {
      key = date.toISOString().split("T")[0];
    } else if (periodType === "week") {
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - date.getDay());
      key = weekStart.toISOString().split("T")[0];
    } else {
      key = date.toISOString().slice(0, 7);
    }

    if (!grouped[key]) {
      grouped[key] = {
        period: key,
        total: 0,
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        resolved: 0,
        open: 0,
      };
    }

    grouped[key].total++;
    grouped[key][incident.severity]++;
    if (incident.status === "resolved") grouped[key].resolved++;
    else grouped[key].open++;
  });

  return Object.values(grouped).sort((a, b) => (a.period > b.period ? 1 : -1));
}

export function calculateDrilldownData(
  data: any[],
  dimension: "severity" | "status" | "location" | "type"
) {
  const result: Record<string, number> = {};

  data.forEach((item) => {
    const key = item[dimension] || "unknown";
    result[key] = (result[key] || 0) + 1;
  });

  return Object.entries(result)
    .map(([name, value]) => ({
      name,
      value,
      percentage: 0, // Calculated later
    }))
    .sort((a, b) => b.value - a.value);
}

export function enrichDrilldownDataWithPercentages(
  drilldownData: Array<{ name: string; value: number; percentage: number }>
) {
  const total = drilldownData.reduce((sum, item) => sum + item.value, 0);
  return drilldownData.map((item) => ({
    ...item,
    percentage: total > 0 ? Math.round((item.value / total) * 100) : 0,
  }));
}

export function generateComplianceReport(auditLogs: any[], reportPeriod: { start: Date; end: Date }) {
  const actionCounts: Record<string, number> = {};
  const actors: Set<string> = new Set();
  const targetTypes: Set<string> = new Set();
  let deletionCount = 0;
  let roleChangeCount = 0;

  auditLogs
    .filter(
      (log) =>
        new Date(log.created_at) >= reportPeriod.start && new Date(log.created_at) <= reportPeriod.end
    )
    .forEach((log) => {
      actionCounts[log.action] = (actionCounts[log.action] || 0) + 1;
      actors.add(log.actor_id);
      targetTypes.add(log.target_type);

      if (log.action === "DELETE") deletionCount++;
      if (log.target_type === "users" && log.new_values?.role) roleChangeCount++;
    });

  return {
    reportPeriod,
    totalActions: auditLogs.length,
    actionBreakdown: actionCounts,
    uniqueActors: actors.size,
    uniqueTargetTypes: Array.from(targetTypes),
    deletions: deletionCount,
    roleChanges: roleChangeCount,
    complianceStatus: deletionCount < 10 && roleChangeCount < 5 ? "COMPLIANT" : "REVIEW_REQUIRED",
  };
}

export function createAuditTimeline(logs: any[]) {
  return logs
    .sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .map((log, index) => ({
      id: log.id,
      sequence: index + 1,
      timestamp: new Date(log.created_at),
      actor: log.actor_name || log.actor_email || log.actor_id.slice(0, 8),
      action: log.action,
      targetType: log.target_type,
      targetId: log.target_id,
      changes: {
        before: log.old_values,
        after: log.new_values,
      },
      ipAddress: log.ip_address,
      userAgent: log.user_agent,
    }));
}

export function detectAnomalies(auditLogs: any[]) {
  const anomalies: any[] = [];

  // Detect bulk operations
  const actorTimestamps: Record<string, number[]> = {};
  auditLogs.forEach((log) => {
    if (!actorTimestamps[log.actor_id]) actorTimestamps[log.actor_id] = [];
    actorTimestamps[log.actor_id].push(new Date(log.created_at).getTime());
  });

  Object.entries(actorTimestamps).forEach(([actorId, timestamps]) => {
    if (timestamps.length > 100) {
      anomalies.push({
        type: "bulk_operation",
        severity: "high",
        description: `User ${actorId} performed ${timestamps.length} operations`,
        count: timestamps.length,
      });
    }
  });

  // Detect rapid deletions
  const deletionLogs = auditLogs.filter((log) => log.action === "DELETE");
  if (deletionLogs.length > 10) {
    anomalies.push({
      type: "rapid_deletion",
      severity: "critical",
      description: `${deletionLogs.length} deletion operations detected`,
      count: deletionLogs.length,
    });
  }

  // Detect access from unusual locations/agents
  const userAgents: Record<string, number> = {};
  auditLogs.forEach((log) => {
    const agent = log.user_agent || "unknown";
    userAgents[agent] = (userAgents[agent] || 0) + 1;
  });

  Object.entries(userAgents).forEach(([agent, count]) => {
    if (count === 1 && !agent.includes("Mozilla")) {
      anomalies.push({
        type: "unusual_user_agent",
        severity: "medium",
        description: `Unusual user agent detected: ${agent}`,
        userAgent: agent,
      });
    }
  });

  return anomalies;
}
