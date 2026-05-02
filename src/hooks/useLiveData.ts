import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api-client";

// Map table names to API calls
const TABLE_FETCHERS: Record<string, () => Promise<any[]>> = {
  incidents:            () => api.incidents.list(),
  teams:                () => api.teams.list(),
  resources:            () => api.resources.list(),
  resource_requests:    () => api.resources.listRequests(),
  resource_allocations: () => api.resources.listAllocations(),
  approvals:            () => api.approvals.list(),
  transactions:         () => api.finance.listTransactions(),
  disaster_events:      () => api.finance.listDisasterEvents(),
  hospitals:            () => api.hospitals.list(),
  patients:             () => api.hospitals.listPatients(),
  deployment_requests:  () => api.deployments.list(),
  audit_logs:           () => api.admin.listAuditLogs(),
  profiles:             () => api.admin.listProfiles(),
  user_roles:           async () => [],
  custom_reports:       async () => [],
};

type TableName = keyof typeof TABLE_FETCHERS;

export function useLiveTable(
  table: TableName,
  options?: { orderBy?: string; ascending?: boolean }
) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const fetcher = TABLE_FETCHERS[table];
    if (!fetcher) { setLoading(false); return; }
    try {
      let rows = await fetcher();
      // Client-side sort if orderBy specified
      if (options?.orderBy && Array.isArray(rows)) {
        const key = options.orderBy;
        rows = [...rows].sort((a, b) => {
          if (a[key] < b[key]) return options.ascending ? -1 : 1;
          if (a[key] > b[key]) return options.ascending ? 1 : -1;
          return 0;
        });
      }
      setData(rows);
    } catch (err) {
      console.warn(`useLiveTable error on "${table}":`, err);
    } finally {
      setLoading(false);
    }
  }, [table]);

  useEffect(() => {
    load();
    // Poll every 5 seconds for near-realtime updates
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [load]);

  return { data, loading, refetch: load };
}
