import React, { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Play } from 'lucide-react';
import type { WhatIfResult } from '../types/railway';
import { apiFetch, formatMinutesIST } from '../utils/api';

interface WhatIfSimulatorProps {
  stationCode: string;
}

export const WhatIfSimulator: React.FC<WhatIfSimulatorProps> = ({ stationCode }) => {
  const [selectedStation, setSelectedStation] = useState(stationCode);
  const [delayTrain, setDelayTrain] = useState('');
  const [extraDelayMin, setExtraDelayMin] = useState('');
  const [enableDelay, setEnableDelay] = useState(true);
  const [enableBlock, setEnableBlock] = useState(false);
  const [blockPlatform, setBlockPlatform] = useState('PF-2');
  const [enableFogTsr, setEnableFogTsr] = useState(true);
  const [fogSpeed, setFogSpeed] = useState('');
  const [result, setResult] = useState<WhatIfResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enableDelay && (!delayTrain.trim() || !extraDelayMin.trim())) {
      setError('Enter a train number and delay minutes, or uncheck Inject Train Delay.');
      return;
    }
    if (enableFogTsr && !fogSpeed.trim()) {
      setError('Enter a fog TSR speed limit (km/h), or uncheck Apply Dense Fog TSR.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<WhatIfResult>('/api/whatif/run', {
        method: 'POST',
        body: JSON.stringify({
          stationCode: selectedStation,
          injectDelay: enableDelay
            ? { trainNumber: delayTrain.trim(), extraDelayMin: Number(extraDelayMin) }
            : null,
          blockPlatform: enableBlock ? { platformCode: blockPlatform, startMin: 380, endMin: 460 } : null,
          applyFogTsr: enableFogTsr
            ? { speedLimitKmph: Number(fogSpeed), startMin: 360, endMin: 480 }
            : null,
        }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result
    ? [
        {
          metric: 'Weighted Delay',
          Baseline: result.baseline.totalWeightedDelay,
          'AI Plan': result.aiPlan.totalWeightedDelay,
        },
        {
          metric: 'Raw Delay (min)',
          Baseline: result.baseline.totalRawDelayMin,
          'AI Plan': result.aiPlan.totalRawDelayMin,
        },
        {
          metric: 'Avg Speed (km/h)',
          Baseline: result.baseline.avgSectionSpeedKmph,
          'AI Plan': result.aiPlan.avgSectionSpeedKmph,
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          What-If Operational Simulator
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Inject delays, block a platform/line, or apply fog speed restrictions to compare Baseline vs AI Plan side by side.
        </p>
      </div>

      <form
        onSubmit={runSimulation}
        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Target Station
            </label>
            <select
              value={selectedStation}
              onChange={(e) => setSelectedStation(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              <option value="HJP">Hajipur Jn (HJP)</option>
              <option value="SEE">Sonpur Jn (SEE)</option>
              <option value="CPR">Chhapra Jn (CPR)</option>
              <option value="SV">Siwan Jn (SV)</option>
              <option value="MFP">Muzaffarpur Jn (MFP)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={enableDelay}
                onChange={(e) => setEnableDelay(e.target.checked)}
              />
              Inject Train Delay
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={delayTrain}
                onChange={(e) => setDelayTrain(e.target.value)}
                disabled={!enableDelay}
                placeholder="e.g. 13019"
                className="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700"
              />
              <input
                type="number"
                value={extraDelayMin}
                onChange={(e) => setExtraDelayMin(e.target.value)}
                disabled={!enableDelay}
                min={1}
                max={120}
                placeholder="min (e.g. 15)"
                className="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={enableBlock}
                onChange={(e) => setEnableBlock(e.target.checked)}
              />
              Block Platform (06:20–07:40)
            </label>
            <select
              value={blockPlatform}
              onChange={(e) => setBlockPlatform(e.target.value)}
              disabled={!enableBlock}
              className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700"
            >
              <option value="PF-1">PF-1</option>
              <option value="PF-2">PF-2</option>
              <option value="PF-3">PF-3</option>
              <option value="LOOP-UP">LOOP-UP</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={enableFogTsr}
                onChange={(e) => setEnableFogTsr(e.target.checked)}
              />
              Apply Dense Fog TSR (km/h)
            </label>
            <input
              type="number"
              value={fogSpeed}
              onChange={(e) => setFogSpeed(e.target.value)}
              disabled={!enableFogTsr}
              min={30}
              max={100}
              placeholder="e.g. 55"
              className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Play className="w-3.5 h-3.5" />
          {loading ? 'Solving...' : 'Run Baseline vs AI Comparison'}
        </button>
      </form>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-4" data-testid="whatif-results">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Baseline Plan (Unassisted)
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div>
                  <div className="text-slate-500">Weighted Delay</div>
                  <div className="text-lg font-bold text-red-600 dark:text-red-400">
                    {result.baseline.totalWeightedDelay}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Avg Section Speed</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {result.baseline.avgSectionSpeedKmph} km/h
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Punctuality</div>
                  <div className="text-base font-semibold">{result.baseline.punctualityPct}%</div>
                </div>
                <div>
                  <div className="text-slate-500">Hard Violations</div>
                  <div className="text-base font-semibold text-red-600 dark:text-red-400">
                    {result.baseline.hardViolations}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-emerald-500/40 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mb-3">
                AI Optimized Plan (CP-SAT)
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div>
                  <div className="text-slate-500">Weighted Delay</div>
                  <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {result.aiPlan.totalWeightedDelay}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Avg Section Speed</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {result.aiPlan.avgSectionSpeedKmph} km/h ({result.speedGainKmph >= 0 ? `+${result.speedGainKmph}` : result.speedGainKmph})
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Delay Recovered</div>
                  <div className="text-base font-semibold text-emerald-600 dark:text-emerald-400">
                    {result.delayRecoveredMin} min
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Hard Violations</div>
                  <div
                    className={`text-base font-semibold ${
                      result.aiPlan.hardViolations === 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {result.aiPlan.hardViolations === 0
                      ? '0 (All Safe)'
                      : `${result.aiPlan.hardViolations} unresolved`}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Baseline vs AI Comparison
            </h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="metric" stroke="#94A3B8" fontSize={12} />
                  <YAxis stroke="#94A3B8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Baseline" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="AI Plan" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {result.recommendations.length > 0 && (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Simulated AI Recovery Actions ({result.recommendations.length})
              </h3>
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {result.recommendations.map((r) => (
                  <li key={r.id} className="py-2 flex items-center justify-between gap-4">
                    <div>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {r.trainNumber}
                      </span>{' '}
                      · <span className="text-slate-600 dark:text-slate-300">{r.plainExplanation}</span>
                    </div>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                      Dep {formatMinutesIST(r.proposedDepartureMin)} IST
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
