import React, { useMemo, useState } from 'react';
import { ArrowUpDown, HelpCircle, Search, Zap } from 'lucide-react';
import type {
  AlertItem,
  BlockSection,
  PlanMetrics,
  PlatformLine,
  Recommendation,
  Restriction,
  Station,
  TrainCategory,
  TrainScheduleView,
  UserRole,
  VacantSlot,
} from '../types/railway';
import { apiFetch, categoryShort, formatMinutesIST } from '../utils/api';
import { RecommendationCard } from './RecommendationCard';
import { TimeSpaceDiagram } from './TimeSpaceDiagram';
import { YardSchematic } from './YardSchematic';

export interface StationDashboardData {
  station: Station;
  platforms: PlatformLine[];
  blockSections: BlockSection[];
  restrictions: Restriction[];
  schedules: TrainScheduleView[];
  recommendations: Recommendation[];
  vacantSlots: VacantSlot[];
  alerts: AlertItem[];
  metrics: PlanMetrics;
  recoveredTodayMin: number;
  activeScenario: 'foggy_hajipur' | 'normal_day';
}

interface StationDashboardProps {
  data: StationDashboardData | null;
  loading: boolean;
  error: string | null;
  userRole: UserRole;
  simFeedActive: boolean;
  highlightedSlotId: string | null;
  onRefresh: () => Promise<void>;
  onDecideRecommendation: (params: {
    id: string;
    decision: 'Accepted' | 'Rejected' | 'Modified';
    reason: string;
    modifiedPlatform?: string;
    modifiedDepartureMin?: number;
  }) => Promise<void>;
}

export const StationDashboard: React.FC<StationDashboardProps> = ({
  data,
  loading,
  error,
  userRole,
  simFeedActive,
  highlightedSlotId,
  onRefresh,
  onDecideRecommendation,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | TrainCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DELAYED' | 'ONTIME'>('ALL');
  const [sortBy, setSortBy] = useState<'arrival' | 'delay' | 'priority'>('arrival');
  const [selectedTrain, setSelectedTrain] = useState<string | null>(null);
  const [explainKey, setExplainKey] = useState<string | null>(null);
  const [injectBusy, setInjectBusy] = useState(false);

  const filteredSchedules = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.schedules
      .filter((s) => {
        if (catFilter !== 'ALL' && s.train.category !== catFilter) return false;
        if (statusFilter === 'DELAYED' && s.live.arrivalDelayMin < 4) return false;
        if (statusFilter === 'ONTIME' && s.live.arrivalDelayMin >= 4) return false;
        if (
          q &&
          !s.train.trainNumber.toLowerCase().includes(q) &&
          !s.train.name.toLowerCase().includes(q) &&
          !s.live.assignedPlatform.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'delay') return b.live.arrivalDelayMin - a.live.arrivalDelayMin;
        if (sortBy === 'priority') return b.train.priorityWeight - a.train.priorityWeight;
        return a.live.predictedArrivalMin - b.live.predictedArrivalMin;
      });
  }, [data, search, catFilter, statusFilter, sortBy]);

  const handlePreviewDrag = async (params: {
    trainNumber: string;
    newArrivalMin: number;
    newPlatform: string;
  }) => {
    if (!data) return null;
    try {
      const res = await apiFetch<{
        trainNumber: string;
        newArrivalMin: number;
        newDepartureMin: number;
        newPlatform: string;
        allSafetyPassed: boolean;
        safetyChecks: Recommendation['safetyChecks'];
        baselineMetrics: PlanMetrics;
        aiMetrics: PlanMetrics;
      }>('/api/whatif/preview-drag', {
        method: 'POST',
        body: JSON.stringify({
          stationCode: data.station.code,
          ...params,
        }),
      });
      return {
        trainNumber: res.trainNumber,
        newArrivalMin: res.newArrivalMin,
        newDepartureMin: res.newDepartureMin,
        newPlatform: res.newPlatform,
        allSafetyPassed: res.allSafetyPassed,
        safetyChecks: res.safetyChecks,
        baselineDelay: res.baselineMetrics.totalWeightedDelay,
        aiDelay: res.aiMetrics.totalWeightedDelay,
      };
    } catch {
      return null;
    }
  };

  const handleInjectSimUpdate = async () => {
    if (!data || userRole === 'Admin/Viewer') return;
    const candidate =
      data.schedules.find((s) => s.train.trainNumber === selectedTrain) ??
      data.schedules.find((s) => s.train.category === 'Mail_Express');
    if (!candidate) return;
    setInjectBusy(true);
    try {
      await apiFetch('/api/simulation/inject-delay', {
        method: 'POST',
        body: JSON.stringify({
          stationCode: data.station.code,
          trainNumber: candidate.train.trainNumber,
          extraDelayMin: 10,
        }),
      });
      await onRefresh();
    } finally {
      setInjectBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-20 rounded-xl bg-slate-200 dark:bg-slate-800/70"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-4 h-96 rounded-xl bg-slate-200 dark:bg-slate-800/70" />
          <div className="xl:col-span-5 h-96 rounded-xl bg-slate-200 dark:bg-slate-800/70" />
          <div className="xl:col-span-3 h-96 rounded-xl bg-slate-200 dark:bg-slate-800/70" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300 flex items-center justify-between">
        <span>Unable to load station dashboard: {error}</span>
        <button
          type="button"
          onClick={() => onRefresh()}
          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const pendingCount = data.recommendations.filter((r) => r.status === 'Pending').length;

  const kpis = [
    {
      key: 'speed',
      label: 'Avg Section Speed',
      value: `${data.metrics.avgSectionSpeedKmph} km/h`,
      explain: 'Computed as sum(Section Distance) ÷ sum(Actual/Predicted Running Time) across all trains at this station.',
    },
    {
      key: 'punctuality',
      label: 'Station Punctuality',
      value: `${data.metrics.punctualityPct}%`,
      explain: 'Percentage of scheduled trains operating within <= 5 minutes of timetable arrival/departure.',
    },
    {
      key: 'delay',
      label: 'Weighted Delay Index',
      value: `${data.metrics.totalWeightedDelay}`,
      explain: 'Sum of (delay minutes × priority weight). Weights: VB/Rajdhani=10, Express=5, MEMU=2, Freight=1.',
    },
    {
      key: 'recovered',
      label: 'Delay Recovered Today',
      value: `${data.recoveredTodayMin} min`,
      explain: 'Cumulative delay minutes recovered through accepted and verified AI recommendations today.',
    },
    {
      key: 'slots',
      label: 'Vacant Slots (6h)',
      value: `${data.vacantSlots.length}`,
      explain: 'Conflict-free platform/loop windows verified against all 8 hard railway safety constraints.',
    },
  ];

  return (
    <div className="space-y-4">
      {/* KPI Strip with Explain links */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {kpis.map((k) => (
          <div
            key={k.key}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 relative"
          >
            <div className="flex items-center justify-between gap-1 text-xs text-slate-500 dark:text-slate-400">
              <span>{k.label}</span>
              <button
                type="button"
                onClick={() => setExplainKey(explainKey === k.key ? null : k.key)}
                className="text-slate-400 hover:text-blue-500 p-0.5"
                aria-label={`Explain ${k.label}`}
                title={k.explain}
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {k.value}
            </div>
            {explainKey === k.key && (
              <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                {k.explain}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Main 3-Column Operational Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT: Arriving / Departing Trains Table */}
        <section className="xl:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Arriving & Departing Trains ({filteredSchedules.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {data.station.name} ({data.station.code}) · 24-hr IST
              </p>
            </div>
            {simFeedActive && userRole !== 'Admin/Viewer' && (
              <button
                type="button"
                disabled={injectBusy}
                onClick={handleInjectSimUpdate}
                className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-amber-100 dark:hover:bg-amber-950/60"
                title="Simulate +10m delay update from NTES/FOIS feed"
              >
                <Zap className="w-3.5 h-3.5" />
                {injectBusy ? 'Updating...' : '+10m Feed Tick'}
              </button>
            )}
          </div>

          {/* Search & Filters */}
          <div className="space-y-2 mb-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search train no., name, platform..."
                aria-label="Search trains"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'ALL' | TrainCategory)}
                aria-label="Filter by train category"
                className="px-2 py-1 text-xs rounded-md bg-slate-50 dark:bg-[#0B111E] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                <option value="ALL">All Categories</option>
                <option value="VandeBharat_Rajdhani">Rajdhani / VB</option>
                <option value="Mail_Express">Mail / Express</option>
                <option value="Passenger_MEMU">MEMU / Pass</option>
                <option value="Freight">Freight</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'DELAYED' | 'ONTIME')}
                aria-label="Filter by delay status"
                className="px-2 py-1 text-xs rounded-md bg-slate-50 dark:bg-[#0B111E] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                <option value="ALL">All Statuses</option>
                <option value="DELAYED">Delayed (&gt;=4m)</option>
                <option value="ONTIME">On Time (&lt;4m)</option>
              </select>

              <button
                type="button"
                onClick={() =>
                  setSortBy((prev) =>
                    prev === 'arrival' ? 'delay' : prev === 'delay' ? 'priority' : 'arrival'
                  )
                }
                className="ml-auto px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowUpDown className="w-3 h-3" />
                Sort: {sortBy}
              </button>
            </div>
          </div>

          {filteredSchedules.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              No trains match the selected filters.
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCatFilter('ALL');
                    setStatusFilter('ALL');
                  }}
                  className="text-blue-600 dark:text-blue-400 font-medium hover:underline"
                >
                  Clear filters
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-[#0F172A] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-2 font-medium">Train</th>
                    <th className="py-2 px-1.5 font-medium">Sch / Pred</th>
                    <th className="py-2 px-1.5 font-medium text-right">Delay</th>
                    <th className="py-2 px-1.5 font-medium">Line</th>
                    <th className="py-2 pl-1.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredSchedules.map((s) => {
                    const isSel = selectedTrain === s.train.trainNumber;
                    const delayClass =
                      s.live.arrivalDelayMin >= 12
                        ? 'text-red-600 dark:text-red-400 font-semibold'
                        : s.live.arrivalDelayMin >= 4
                        ? 'text-amber-600 dark:text-amber-400 font-semibold'
                        : 'text-emerald-600 dark:text-emerald-400';
                    return (
                      <tr
                        key={s.timetable.id}
                        onClick={() => setSelectedTrain(s.train.trainNumber)}
                        className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                          isSel ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                        }`}
                      >
                        <td className="py-2 pr-2">
                          <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {s.train.trainNumber}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[125px]">
                            {s.train.name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {categoryShort(s.train.category)} · P{s.train.priorityWeight} · {s.train.direction}
                          </div>
                        </td>
                        <td className="py-2 px-1.5 font-mono tabular-nums whitespace-nowrap">
                          <div className="text-slate-400">
                            {formatMinutesIST(s.timetable.scheduledArrivalMin)}
                          </div>
                          <div className="text-slate-900 dark:text-slate-100 font-medium">
                            {formatMinutesIST(s.live.predictedArrivalMin)}
                          </div>
                        </td>
                        <td
                          className={`py-2 px-1.5 font-mono tabular-nums text-right whitespace-nowrap ${delayClass}`}
                          title={`DL 90% CI: [${s.live.predictionConfidenceLow}m, ${s.live.predictionConfidenceHigh}m]`}
                        >
                          {s.live.arrivalDelayMin > 0 ? `+${s.live.arrivalDelayMin}m` : '0m'}
                        </td>
                        <td className="py-2 px-1.5 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {s.live.assignedPlatform}
                        </td>
                        <td className="py-2 pl-1.5 whitespace-nowrap">
                          <span className={`text-[11px] ${delayClass}`}>{s.live.status}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* CENTER: Time-Space Gantt + Yard Schematic */}
        <div className="xl:col-span-5 space-y-4">
          <TimeSpaceDiagram
            stationCode={data.station.code}
            platforms={data.platforms}
            schedules={data.schedules}
            restrictions={data.restrictions}
            vacantSlots={data.vacantSlots}
            highlightedSlotId={highlightedSlotId}
            selectedTrainNumber={selectedTrain}
            onSelectTrain={setSelectedTrain}
            onPreviewDrag={handlePreviewDrag}
          />

          <YardSchematic
            station={data.station}
            platforms={data.platforms}
            schedules={data.schedules}
            restrictions={data.restrictions}
            selectedTrainNumber={selectedTrain}
            onSelectTrain={setSelectedTrain}
          />
        </div>

        {/* RIGHT: AI Recommendations Panel */}
        <aside className="xl:col-span-3 space-y-3">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                AI Recommendations
              </h3>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {pendingCount} pending
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Conflict-free actions verified against all 8 hard safety constraints.
            </p>
          </div>

          {data.recommendations.length === 0 ? (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No recovery actions required — all trains at {data.station.code} are currently conflict-free.
            </div>
          ) : (
            data.recommendations.map((rec) => (
              <RecommendationCard
                key={rec.id}
                rec={rec}
                platforms={data.platforms}
                userRole={userRole}
                onDecide={onDecideRecommendation}
              />
            ))
          )}
        </aside>
      </div>
    </div>
  );
};
