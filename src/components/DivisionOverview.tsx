import React from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import type { BlockSectionCongestion, DivisionStationSummary } from '../types/railway';

interface DivisionOverviewProps {
  data: {
    stations: DivisionStationSummary[];
    blockSections: BlockSectionCongestion[];
    kpis: {
      avgSpeedKmph: number;
      punctualityPct: number;
      totalDelayMin: number;
      delayRecoveredMin: number;
      platformUtilizationPct: number;
      vacantSlotsNext4h: number;
    };
  } | null;
  loading: boolean;
  onSelectStation: (stationCode: string) => void;
}

export const DivisionOverview: React.FC<DivisionOverviewProps> = ({
  data,
  loading,
  onSelectStation,
}) => {
  if (loading && !data) {
    return <div className="h-96 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />;
  }
  if (!data) return null;

  const congestionStroke = (c: 'green' | 'amber' | 'red') =>
    c === 'red' ? '#EF4444' : c === 'amber' ? '#F59E0B' : '#10B981';

  const congestionText = (c: 'green' | 'amber' | 'red') =>
    c === 'red'
      ? 'text-red-600 dark:text-red-400'
      : c === 'amber'
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-emerald-600 dark:text-emerald-400';

  const kpiCards = [
    { label: 'Division Avg Speed', value: `${data.kpis.avgSpeedKmph} km/h`, note: 'Distance ÷ Running Time' },
    { label: 'Punctuality (<=5m)', value: `${data.kpis.punctualityPct}%`, note: 'Across 5 stations' },
    { label: 'Active Delay Minutes', value: `${data.kpis.totalDelayMin} min`, note: 'Unrecovered delay load' },
    { label: 'Recovered Today', value: `${data.kpis.delayRecoveredMin} min`, note: 'Accepted AI actions' },
    { label: 'Platform Utilization', value: `${data.kpis.platformUtilizationPct}%`, note: 'Morning peak window' },
    { label: 'Vacant Slots (Next 4h)', value: `${data.kpis.vacantSlotsNext4h}`, note: 'Verified safe insertions' },
  ];

  const stationByCode = new Map(data.stations.map((s) => [s.station.code, s]));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Sonpur Division Corridor Overview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            East Central Railway · Schematic congestion monitor (verify station & block list against current division WTT)
          </p>
        </div>
      </div>

      {/* 6 Division KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map((k) => (
          <div
            key={k.label}
            title={k.note}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{k.label}</div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {k.value}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">{k.note}</div>
          </div>
        ))}
      </div>

      {/* Schematic Corridor Map SVG */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Division Schematic Map (Click any station to open its Control Dashboard)
          </h3>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1.5 bg-emerald-500 inline-block" /> Fluid
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1.5 bg-amber-500 inline-block" /> Caution / TSR
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1.5 bg-red-500 inline-block" /> Congested / Conflict
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <svg
            data-testid="division-schematic-map"
            viewBox="0 0 900 320"
            className="w-full min-w-[700px]"
          >
            {/* Block sections */}
            {data.blockSections.map((b, idx) => {
              const from = stationByCode.get(b.section.fromStation)?.station;
              const to = stationByCode.get(b.section.toStation)?.station;
              if (!from || !to) return null;
              const offset = b.section.id === 'BLK-HJP-BJU' ? 36 : 0;
              const mx = (from.x + to.x) / 2;
              const my = (from.y + to.y) / 2 + offset;
              const badgeShiftY = b.section.id === 'BLK-HJP-BJU' ? 18 : idx % 2 === 0 ? -34 : 18;
              return (
                <g key={b.section.id}>
                  <path
                    d={`M ${from.x} ${from.y} Q ${mx} ${my + offset} ${to.x} ${to.y}`}
                    fill="none"
                    stroke={congestionStroke(b.congestion)}
                    strokeWidth={b.section.trackType === 'double' ? 6 : 3.5}
                    strokeDasharray={b.section.trackType === 'single' ? '6 4' : undefined}
                  />
                  <rect
                    x={mx - 50}
                    y={my + badgeShiftY}
                    width={100}
                    height={26}
                    rx={4}
                    className="fill-slate-100 dark:fill-[#0B111E] stroke-slate-300 dark:stroke-slate-700"
                  />
                  <text
                    x={mx}
                    y={my + badgeShiftY + 11}
                    textAnchor="middle"
                    className="fill-slate-800 dark:fill-slate-200 text-[10px] font-mono font-semibold"
                  >
                    {b.section.distanceKm}km · {b.avgSpeedKmph} km/h
                  </text>
                  <text
                    x={mx}
                    y={my + badgeShiftY + 22}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                  >
                    {b.section.trackType === 'single' ? 'SL' : 'DL'}{b.hasActiveTsr ? ' · TSR' : ''}
                  </text>
                </g>
              );
            })}

            {/* Station Nodes */}
            {data.stations.map((st) => {
              const stroke = congestionStroke(st.congestion);
              return (
                <g
                  key={st.station.code}
                  onClick={() => onSelectStation(st.station.code)}
                  className="cursor-pointer group"
                >
                  <circle
                    cx={st.station.x}
                    cy={st.station.y}
                    r={22}
                    className="fill-white dark:fill-[#111827]"
                    stroke={stroke}
                    strokeWidth={4}
                  />
                  <text
                    x={st.station.x}
                    y={st.station.y + 4}
                    textAnchor="middle"
                    className="fill-slate-900 dark:fill-white text-[11px] font-mono font-bold"
                  >
                    {st.station.code}
                  </text>
                  <text
                    x={st.station.x}
                    y={st.station.y + 38}
                    textAnchor="middle"
                    className="fill-slate-900 dark:fill-slate-100 text-[12px] font-semibold"
                  >
                    {st.station.name}
                  </text>
                  <text
                    x={st.station.x}
                    y={st.station.y + 52}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                  >
                    {st.punctualityPct}% OT · {st.vacantSlotsNext4h} slots
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Station Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
        {data.stations.map((st) => (
          <button
            key={st.station.code}
            type="button"
            onClick={() => onSelectStation(st.station.code)}
            className="text-left bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-xl p-4 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                {st.station.code}
              </span>
              <span className={`text-xs font-semibold uppercase ${congestionText(st.congestion)}`}>
                {st.congestion === 'red' ? 'Congested' : st.congestion === 'amber' ? 'Caution' : 'Nominal'}
              </span>
            </div>
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300 mt-0.5">
              {st.station.name}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500">Speed</span>
                <span className="text-slate-900 dark:text-slate-100">{st.avgSpeedKmph} km/h</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Delay</span>
                <span className="text-slate-900 dark:text-slate-100">{st.totalDelayMin}m</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vacant Slots</span>
                <span className="text-teal-600 dark:text-teal-400">{st.vacantSlotsNext4h}</span>
              </div>
            </div>
            {st.activeConflicts > 0 && (
              <div className="mt-2.5 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                {st.activeConflicts} conflict(s) detected
              </div>
            )}
            <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
              Open Station <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
