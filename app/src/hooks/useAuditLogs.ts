import { useCallback, useEffect, useState } from "react";
import { type AuditRow, getAuditLogs } from "../dashboard/api-client";

export function useAuditLogs(limit = 100) {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setLogs(await getAuditLogs(limit));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { logs, loading, error, reload };
}
