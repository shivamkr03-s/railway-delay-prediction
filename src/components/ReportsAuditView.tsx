import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { AuditLogEntry } from '../types/railway';
import { apiFetch } from '../utils/api';

interface AuditSummary {
  totalActions: number;
  accepted: number;
  rejected: number;
  modified: number;
  delayRecoveredMin: number;
}

export const ReportsAuditView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ logs: AuditLogEntry[]; summary: AuditSummary }>('/api/audit')
      .then((res) => {
        setLogs(res.logs);
        setSummary(res.summary);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Reports & Immutable Audit Trail
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Complete record of operator decisions (who, when, what, and operational reason) with CSV and printable PDF export.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/api/audit/export.csv"
            download="tracksense-audit-log.csv"
            className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Audit Entries</div>
            <div className="text-xl font-bold font-mono mt-1">{summary.totalActions}</div>
          </div>
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Accepted AI Plans</div>
            <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
              {summary.accepted}
            </div>
          </div>
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Modified Plans</div>
            <div className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
              {summary.modified}
            </div>
          </div>
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Rejected Plans</div>
            <div className="text-xl font-bold font-mono text-red-600 dark:text-red-400 mt-1">
              {summary.rejected}
            </div>
          </div>
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Delay Recovered</div>
            <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
              {summary.delayRecoveredMin} min
            </div>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="h-48 animate-pulse bg-slate-100 dark:bg-slate-800" />
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No audit entries recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs" data-testid="audit-log-table">
              <thead className="bg-slate-50 dark:bg-[#0F172A] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Timestamp (UTC/IST)</th>
                  <th className="py-2.5 px-3 font-medium">Operator</th>
                  <th className="py-2.5 px-3 font-medium">Station</th>
                  <th className="py-2.5 px-3 font-medium">Action</th>
                  <th className="py-2.5 px-3 font-medium">Summary</th>
                  <th className="py-2.5 px-4 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(l.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{l.userName}</div>
                      <div className="text-[11px] text-slate-500">{l.userRole}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold">{l.stationCode}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{l.actionType}</td>
                    <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200">{l.summary}</td>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">{l.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
