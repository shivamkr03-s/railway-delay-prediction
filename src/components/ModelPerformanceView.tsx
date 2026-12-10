import React, { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import type { ModelRun, UserRole } from '../types/railway';
import { apiFetch } from '../utils/api';

interface ModelPerformanceViewProps {
  userRole: UserRole;
}

export const ModelPerformanceView: React.FC<ModelPerformanceViewProps> = ({ userRole }) => {
  const [run, setRun] = useState<ModelRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch<ModelRun>('/api/model/performance')
      .then(setRun)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load model metrics'))
      .finally(() => setLoading(false));
  }, []);

  const handleRetrain = async () => {
    setRetraining(true);
    setError(null);
    try {
      const updated = await apiFetch<ModelRun>('/api/model/retrain', { method: 'POST' });
      setRun(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Retrain failed');
    } finally {
      setRetraining(false);
    }
  };

  if (loading && !run) {
    return <div className="h-80 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Delay Prediction Model Performance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Trained on 6 months (2,880 records) of synthetic Bihar winter-fog, rake-link, and freight variance data.
          </p>
        </div>

        {userRole !== 'Admin/Viewer' && (
          <button
            type="button"
            disabled={retraining}
            onClick={handleRetrain}
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retraining ? 'animate-spin' : ''}`} />
            {retraining ? 'Retraining...' : 'Retrain Model'}
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {run && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">GRU-TS Neural MAE</div>
              <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                {run.dlMaeMinutes} min
              </div>
              <div className="text-[11px] text-slate-400">RMSE: {run.dlRmseMinutes}m</div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">LightGBM Baseline MAE</div>
              <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">
                {run.gbdtMaeMinutes} min
              </div>
              <div className="text-[11px] text-slate-400">RMSE: {run.gbdtRmseMinutes}m</div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Explained Variance (R²)</div>
              <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
                {run.r2Score}
              </div>
              <div className="text-[11px] text-slate-400">Held-out 20% split</div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Training Samples</div>
              <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
                {run.datasetSize.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-400">180 days · Bihar fog</div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Last Retrained</div>
              <div className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 mt-2">
                {new Date(run.trainedAt).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Predicted vs Actual Arrival Delay (Test Sample)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={run.samplePredictions}>
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} unit="m" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#334155',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line type="monotone" dataKey="actualDelayMin" name="Actual Delay" stroke="#94A3B8" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="dlPredictedMin" name="GRU-TS Model" stroke="#10B981" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="gbdtPredictedMin" name="LightGBM Baseline" stroke="#F59E0B" strokeWidth={1.5} strokeDasharray="4 4" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Feature Importance (%)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={run.featureImportances} layout="vertical" margin={{ left: 30 }}>
                    <XAxis type="number" stroke="#94A3B8" fontSize={11} unit="%" />
                    <YAxis type="category" dataKey="feature" stroke="#94A3B8" fontSize={11} width={145} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#334155',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="importancePct" name="Importance %" fill="#3B82F6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
