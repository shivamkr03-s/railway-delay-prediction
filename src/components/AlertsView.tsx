import React, { useEffect, useState } from 'react';
import { AlertOctagon, AlertTriangle, Info, ArrowRight } from 'lucide-react';
import type { AlertItem } from '../types/railway';
import { apiFetch, formatMinutesIST } from '../utils/api';

interface AlertsViewProps {
  onOpenStation: (stationCode: string) => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({ onOpenStation }) => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ alerts: AlertItem[] }>('/api/alerts')
      .then((res) => setAlerts(res.alerts))
      .finally(() => setLoading(false));
  }, []);

  const filtered = alerts.filter((a) => (filter === 'all' ? true : a.severity === filter));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Operational Alerts & Conflict Radar
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Predicted platform clashes, rake-link propagation risks, yard capacity warnings, and active TSRs.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200 dark:bg-slate-800">
          {(['all', 'critical', 'warning', 'info'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setFilter(sev)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                filter === sev
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
          No active alerts in this category.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((a) => (
            <div
              key={a.id}
              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                {a.severity === 'critical' ? (
                  <AlertOctagon className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                ) : a.severity === 'warning' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {a.stationCode} · {a.type.replace(/_/g, ' ')} · {formatMinutesIST(a.timeMin)} IST
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {a.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {a.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenStation(a.stationCode)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-blue-500 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 shrink-0"
              >
                Open {a.stationCode} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
