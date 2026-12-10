import React from 'react';
import type { PlatformLine, Restriction, Station, TrainScheduleView } from '../types/railway';
import { formatMinutesIST } from '../utils/api';

interface YardSchematicProps {
  station: Station;
  platforms: PlatformLine[];
  schedules: TrainScheduleView[];
  restrictions: Restriction[];
  selectedTrainNumber?: string | null;
  onSelectTrain?: (trainNumber: string) => void;
}

export const YardSchematic: React.FC<YardSchematicProps> = ({
  station,
  platforms,
  schedules,
  restrictions,
  selectedTrainNumber,
  onSelectTrain,
}) => {
  // Show trains active in the current morning peak window (360-480) or earliest per platform
  const activePerPlatform = new Map<string, TrainScheduleView[]>();
  for (const p of platforms) {
    activePerPlatform.set(
      p.code,
      schedules.filter((s) => s.live.assignedPlatform === p.code && s.live.predictedArrivalMin <= 540)
    );
  }

  const width = 900;
  const topY = 44;
  const trackGap = 38;
  const height = topY + platforms.length * trackGap + 24;

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Station Yard Schematic · {station.name} ({station.code})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live track occupancy, loop lines, crossover throat points, and active engineering blocks.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
          Throat Clearance ≥ {station.throatConflictMin}m · Headway ≥ {station.minHeadwayMin}m
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          data-testid="yard-schematic"
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[700px]"
        >
          {/* Left & Right Throat Main Line Corridors */}
          <text x={24} y={24} className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
            WEST THROAT (SEE / CPR)
          </text>
          <text x={width - 150} y={24} className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
            EAST THROAT (MFP / BJU)
          </text>

          {/* Ladder crossover tracks */}
          {platforms.length > 1 && (
            <>
              <line
                x1={115}
                y1={topY}
                x2={175}
                y2={topY + (platforms.length - 1) * trackGap}
                stroke="currentColor"
                className="text-slate-400 dark:text-slate-600"
                strokeWidth={2}
              />
              <line
                x1={width - 175}
                y1={topY + (platforms.length - 1) * trackGap}
                x2={width - 115}
                y2={topY}
                stroke="currentColor"
                className="text-slate-400 dark:text-slate-600"
                strokeWidth={2}
              />
            </>
          )}

          {platforms.map((plat, idx) => {
            const y = topY + idx * trackGap;
            const platTrains = activePerPlatform.get(plat.code) ?? [];
            const isBlocked = restrictions.some(
              (r) =>
                r.active &&
                r.stationCode === station.code &&
                r.platformCode === plat.code &&
                (r.type === 'EngineeringBlock' || r.type === 'TrafficBlock')
            );
            const hasConflict = platTrains.some((a, i) =>
              platTrains.some(
                (b, j) =>
                  i !== j &&
                  a.live.predictedArrivalMin < b.live.predictedDepartureMin &&
                  a.live.predictedDepartureMin > b.live.predictedArrivalMin
              )
            );

            return (
              <g key={plat.id}>
                {/* Track rail line */}
                <line
                  x1={40}
                  y1={y}
                  x2={width - 40}
                  y2={y}
                  stroke={hasConflict ? '#EF4444' : isBlocked ? '#94A3B8' : '#334155'}
                  strokeWidth={plat.lineType === 'platform' ? 4 : 2.5}
                  strokeDasharray={isBlocked ? '8 4' : undefined}
                />

                {/* Platform apron */}
                {plat.lineType === 'platform' && (
                  <rect
                    x={210}
                    y={y + 6}
                    width={480}
                    height={10}
                    rx={2}
                    className="fill-slate-200 dark:fill-slate-800"
                  />
                )}

                {/* Label */}
                <text
                  x={42}
                  y={y - 8}
                  className="fill-slate-800 dark:fill-slate-200 text-[11px] font-mono font-semibold"
                >
                  {plat.code} ({plat.lengthMeters}m)
                </text>

                {/* Points / Switches */}
                <circle cx={145} cy={y} r={3.5} className="fill-amber-500" />
                <circle cx={width - 145} cy={y} r={3.5} className="fill-amber-500" />

                {/* Train rakes positioned along the track */}
                {platTrains.slice(0, 2).map((s, tIdx) => {
                  const tx = 230 + tIdx * 230;
                  const isSel = selectedTrainNumber === s.train.trainNumber;
                  const rakeFill =
                    s.train.category === 'Freight'
                      ? '#475569'
                      : s.live.arrivalDelayMin >= 12
                      ? '#DC2626'
                      : s.live.arrivalDelayMin >= 4
                      ? '#D97706'
                      : '#059669';
                  return (
                    <g
                      key={s.timetable.id}
                      onClick={() => onSelectTrain?.(s.train.trainNumber)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={tx}
                        y={y - 12}
                        width={180}
                        height={22}
                        rx={4}
                        fill={rakeFill}
                        stroke={isSel ? '#38BDF8' : '#0F172A'}
                        strokeWidth={isSel ? 2 : 1}
                      />
                      <text
                        x={tx + 8}
                        y={y + 3}
                        fill="#FFFFFF"
                        className="text-[10px] font-mono font-semibold"
                      >
                        {s.train.direction === 'UP' ? '→' : '←'} {s.train.trainNumber} ·{' '}
                        {formatMinutesIST(s.live.predictedArrivalMin)}
                        {s.live.arrivalDelayMin > 0 ? ` (+${s.live.arrivalDelayMin}m)` : ''}
                      </text>
                    </g>
                  );
                })}

                {platTrains.length === 0 && !isBlocked && (
                  <text
                    x={390}
                    y={y - 6}
                    className="fill-teal-600 dark:fill-teal-400 text-[10px] font-mono"
                  >
                    CLEAR / VACANT LINE
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
