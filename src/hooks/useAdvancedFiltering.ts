import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface FilterCriteria {
  dateRangeStart?: Date;
  dateRangeEnd?: Date;
  severity?: string[];
  status?: string[];
  location?: string;
  team?: string;
  reportType?: string;
  actionType?: string;
  targetType?: string;
}

export function useAdvancedAnalytics(reportType: string, filters: FilterCriteria) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const buildQuery = useCallback(() => {
    let query = supabase.from("incidents").select("*");

    if (filters.dateRangeStart) {
      query = query.gte("reported_at", filters.dateRangeStart.toISOString());
    }
    if (filters.dateRangeEnd) {
      query = query.lte("reported_at", filters.dateRangeEnd.toISOString());
    }
    if (filters.severity && filters.severity.length > 0) {
      query = query.in("severity", filters.severity);
    }
    if (filters.status && filters.status.length > 0) {
      query = query.in("status", filters.status);
    }
    if (filters.location) {
      query = query.ilike("address", `%${filters.location}%`);
    }
    if (filters.team) {
      query = query.eq("assigned_team", filters.team);
    }

    return query;
  }, [filters]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const { data: incidents, error } = await buildQuery();

        if (error) throw error;
        setData(incidents || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch data");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [filters, buildQuery]);

  return { data, loading, error };
}

export function useLocationStatistics() {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchLocationStats = async () => {
      try {
        const { data, error } = await supabase
          .from("location_statistics")
          .select("*")
          .order("total_incidents", { ascending: false });

        if (error) throw error;
        setLocations(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch locations");
      } finally {
        setLoading(false);
      }
    };

    fetchLocationStats();
  }, []);

  return { locations, loading, error };
}

export function usePeriodComparison(weeks: number = 12) {
  const [periods, setPeriods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPeriods = async () => {
      try {
        const { data, error } = await supabase
          .from("period_comparison")
          .select("*")
          .limit(weeks * 5) // approx 5 severity levels per week
          .order("week_start", { ascending: false });

        if (error) throw error;
        setPeriods(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch period data");
      } finally {
        setLoading(false);
      }
    };

    fetchPeriods();
  }, [weeks]);

  return { periods, loading, error };
}

export function useHospitalAnalytics() {
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHospitals = async () => {
      try {
        const { data, error } = await supabase
          .from("hospital_analytics")
          .select("*")
          .order("total_incidents", { ascending: false });

        if (error) throw error;
        setHospitals(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch hospital data");
      } finally {
        setLoading(false);
      }
    };

    fetchHospitals();
  }, []);

  return { hospitals, loading, error };
}

export function useCustomReports(userId: string) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const { data, error } = await supabase
          .from("custom_reports")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });

        if (error) throw error;
        setReports(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch reports");
      } finally {
        setLoading(false);
      }
    };

    if (userId) fetchReports();
  }, [userId]);

  return { reports, loading, error };
}

export function useAuditAnalytics() {
  const [analytics, setAnalytics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const { data, error } = await supabase
          .from("audit_analytics")
          .select("*")
          .order("action_date", { ascending: false })
          .limit(30);

        if (error) throw error;
        setAnalytics(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch audit analytics");
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  return { analytics, loading, error };
}

export function useAuditAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Subscribe to new alerts
    const subscription = supabase
      .from("audit_alerts")
      .on("*", (payload) => {
        setAlerts((prev) => [payload.new, ...prev]);
      })
      .subscribe();

    // Fetch initial alerts
    const fetchAlerts = async () => {
      try {
        const { data, error } = await supabase
          .from("audit_alerts")
          .select("*")
          .eq("is_acknowledged", false)
          .order("created_at", { ascending: false })
          .limit(50);

        if (error) throw error;
        setAlerts(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch alerts");
      } finally {
        setLoading(false);
      }
    };

    fetchAlerts();

    return () => {
      subscription?.unsubscribe();
    };
  }, []);

  const acknowledgeAlert = useCallback(async (alertId: string) => {
    try {
      const { error } = await supabase
        .from("audit_alerts")
        .update({
          is_acknowledged: true,
          acknowledged_by: (await supabase.auth.getUser()).data.user?.id,
          acknowledged_at: new Date().toISOString(),
        })
        .eq("id", alertId);

      if (error) throw error;
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, is_acknowledged: true } : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to acknowledge alert");
    }
  }, []);

  return { alerts, loading, error, acknowledgeAlert };
}

export function useDetailedAuditLogs(filters: FilterCriteria & { limit?: number }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        let query = supabase.from("audit_logs_detailed").select("*");

        if (filters.dateRangeStart) {
          query = query.gte("created_at", filters.dateRangeStart.toISOString());
        }
        if (filters.dateRangeEnd) {
          query = query.lte("created_at", filters.dateRangeEnd.toISOString());
        }
        if (filters.actionType) {
          query = query.eq("action", filters.actionType);
        }
        if (filters.targetType) {
          query = query.eq("target_type", filters.targetType);
        }

        const { data, error } = await query
          .order("created_at", { ascending: false })
          .limit(filters.limit || 100);

        if (error) throw error;
        setLogs(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch audit logs");
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
  }, [filters]);

  return { logs, loading, error };
}

export function useCreateCustomReport(userId: string) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createReport = useCallback(
    async (reportData: {
      name: string;
      description?: string;
      reportType: string;
      filters?: FilterCriteria;
      visualizationType?: string;
      scheduled?: boolean;
      scheduleFrequency?: string;
      scheduleEmail?: string;
    }) => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from("custom_reports")
          .insert([
            {
              user_id: userId,
              name: reportData.name,
              description: reportData.description,
              report_type: reportData.reportType,
              filters: reportData.filters || {},
              visualization_type: reportData.visualizationType || "table",
              scheduled: reportData.scheduled || false,
              schedule_frequency: reportData.scheduleFrequency,
              schedule_email: reportData.scheduleEmail,
            },
          ])
          .select();

        if (error) throw error;
        return data?.[0];
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to create report";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [userId]
  );

  return { createReport, loading, error };
}
