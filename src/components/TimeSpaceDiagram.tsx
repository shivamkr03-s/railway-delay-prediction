import React, { useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, MoveHorizontal } from 'lucide-react';
import type {
  PlatformLine,
  Restriction,
  SafetyCheckItem,
  TrainScheduleView,
  VacantSlot,
} from '../types/railway';
import { formatMinutesIST } from '../utils/api';

interface DragPreviewState {
  trainNumber: string;
  newArrivalMin: number;
  newDepartureMin: number;
  newPlatform: string;
  allSafetyPassed: boolean;
  safetyChecks: SafetyCheckItem[];
  baselineDelay: number;
  aiDelay: number;
}

interface TimeSpaceDiagramProps {
  stationCode: string;
  platforms: PlatformLine[];
  schedules: TrainScheduleView[];
  restrictions: Restriction[];
  vacantSlots: VacantSlot[];
  highlightedSlotId?: string | null;
  selectedTrainNumber?: string | null;
  onSelectTrain?: (trainNumber: string) => void;
  onPreviewDrag: (params: {
    trainNumber: string;
    newArrivalMin: number;
    newPlatform: string;
  }) => Promise<DragPreviewState | null>;
}

export const TimeSpaceDiagram: React.FC<TimeSpaceDiagramProps> = ({
  platforms,
  schedules,
  restrictions,
  vacantSlots,
  highlightedSlotId,
  selectedTrainNumber,
  onSelectTrain,
  onPreviewDrag,
}) => {
  const [zoom, setZoom] = useState(1);
  const [windowStart, setWindowStart] = useState(350); // 05:50 IST default for 6h window
  const windowSpan = Math.round(360 / zoom); // 6 hours at 1x
  const windowEnd = windowStart + windowSpan;

  const [dragState, setDragState] = useState<{
    trainNumber: string;
    startX: number;
    startY: number;
    origArrMin: number;
    origPlatIdx: number;
    curArrMin: number;
    curPlatCode: string;
  } | null>(null);
  const [dragPreview, setDragPreview] = useState<DragPreviewState | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const labelColW = 128;
  const chartW = 860;
  const rowH = 54;
  const topPad = 42;
  const totalW = labelColW + chartW + 24;
  const totalH = topPad + platforms.length * rowH + 28;

  const minToX = (min: number) =>
    labelColW + ((min - windowStart) / Math.max(1, windowSpan)) * chartW;
  const xToDeltaMin = (dx: number) => Math.round((dx / chartW) * windowSpan);

  // Detect platform overlap conflicts for visual red markers
  const conflicts = useMemo(() => {
    const list: Array<{ platformCode: string; min: number; trains: string }> = [];
    for (let i = 0; i < schedules.length; i++) {
      for (let j = i + 1; j < schedules.length; j++) {
        const a = schedules[i];
        const b = schedules[j];
        if (
          a.live.assignedPlatform === b.live.assignedPlatform &&
          a.live.predictedArrivalMin < b.live.predictedDepartureMin &&
          a.live.predictedDepartureMin > b.live.predictedArrivalMin
        ) {
          list.push({
            platformCode: a.live.assignedPlatform,
            min: Math.max(a.live.predictedArrivalMin, b.live.predictedArrivalMin),
            trains: `${a.train.trainNumber} / ${b.train.trainNumber}`,
          });
        }
      }
    }
    return list;
  }, [schedules]);

  const timeTicks = useMemo(() => {
    const step = zoom >= 1.5 ? 15 : 30;
    const first = Math.ceil(windowStart / step) * step;
    const ticks: number[] = [];
    for (let m = first; m <= windowEnd; m += step) {
      ticks.push(m);
    }
    return ticks;
  }, [windowStart, windowEnd, zoom]);

  const barColors = (s: TrainScheduleView) => {
    if (s.train.category === 'Freight') {
      return {
        fill: '#334155',
        stroke: '#64748B',
        text: '#F8FAFC',
      };
    }
    if (s.live.arrivalDelayMin >= 12) {
      return {
        fill: '#B91C1C',
        stroke: '#FCA5A5',
        text: '#FFFFFF',
      };
    }
    if (s.live.arrivalDelayMin >= 4) {
      return {
        fill: '#B45309',
        stroke: '#FCD34D',
        text: '#FFFFFF',
      };
    }
    return {
      fill: '#047857',
      stroke: '#6EE7B7',
      text: '#FFFFFF',
    };
  };

  const handlePointerDown = (
    e: React.PointerEvent,
    s: TrainScheduleView,
    platIdx: number
  ) => {
    e.stopPropagation();
    onSelectTrain?.(s.train.trainNumber);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDragState({
      trainNumber: s.train.trainNumber,
      startX: e.clientX,
      startY: e.clientY,
      origArrMin: s.live.predictedArrivalMin,
      origPlatIdx: platIdx,
      curArrMin: s.live.predictedArrivalMin,
      curPlatCode: s.live.assignedPlatform,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = totalW / rect.width;
    const scaleY = totalH / rect.height;
    const dx = (e.clientX - dragState.startX) * scaleX;
    const dy = (e.clientY - dragState.startY) * scaleY;
    const deltaMin = xToDeltaMin(dx);
    const rowShift = Math.round(dy / rowH);
    const nextIdx = Math.max(0, Math.min(platforms.length - 1, dragState.origPlatIdx + rowShift));

    setDragState((prev) =>
      prev
        ? {
            ...prev,
            curArrMin: Math.max(0, Math.min(1400, prev.origArrMin + deltaMin)),
            curPlatCode: platforms[nextIdx]?.code ?? prev.curPlatCode,
          }
        : null
    );
  };

  const handlePointerUp = async () => {
    if (!dragState) return;
    const moved =
      Math.abs(dragState.curArrMin - dragState.origArrMin) >= 2 ||
      dragState.curPlatCode !== platforms[dragState.origPlatIdx]?.code;
    const snapshot = { ...dragState };
    setDragState(null);
    if (moved) {
      const result = await onPreviewDrag({
        trainNumber: snapshot.trainNumber,
        newArrivalMin: snapshot.curArrMin,
        newPlatform: snapshot.curPlatCode,
      });
      if (result) setDragPreview(result);
    }
  };

  const fogTsrs = restrictions.filter((r) => r.active && r.type === 'TSR');
  const engBlocks = restrictions.filter(
    (r) => r.active && (r.type === 'TrafficBlock' || r.type === 'EngineeringBlock')
  );

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Time-Space & Platform Occupancy (6-Hour Window)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Drag any train bar horizontally or across platforms to preview live optimizer impact.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWindowStart((w) => Math.max(0, w - 60))}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            aria-label="Pan earlier 1 hour"
          >
            -1h
          </button>
          <button
            type="button"
            onClick={() => setWindowStart((w) => Math.min(1080, w + 60))}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            aria-label="Pan later 1 hour"
          >
            +1h
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            aria-label="Zoom in timeline"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            aria-label="Zoom out timeline"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setWindowStart(350);
              setDragPreview(null);
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            aria-label="Reset timeline zoom and preview"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Legend (unboxed clean inline text with swatches) */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 mb-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-xs bg-emerald-700 inline-block" /> On Time
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-xs bg-amber-700 inline-block" /> Minor Delay
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-xs bg-red-700 inline-block" /> Major Delay
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-xs bg-slate-700 inline-block" /> Freight
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-xs bg-teal-500/40 border border-teal-400 inline-block" /> Vacant Slot
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-xs bg-slate-500/40 border border-slate-400 inline-block" /> TSR / Block
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Conflict
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          ref={svgRef}
          data-testid="time-space-diagram"
          viewBox={`0 0 ${totalW} ${totalH}`}
          className="w-full min-w-[760px] select-none touch-none"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <defs>
            <pattern id="vacantHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#14B8A6" strokeWidth="2" strokeOpacity="0.45" />
            </pattern>
            <pattern id="blockHatch" width="8" height="8" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#94A3B8" strokeWidth="2" strokeOpacity="0.35" />
            </pattern>
          </defs>

          {/* TSR Window shading across chart */}
          {fogTsrs.map((tsr) => {
            const x1 = Math.max(labelColW, minToX(tsr.startMin));
            const x2 = Math.min(labelColW + chartW, minToX(tsr.endMin));
            if (x2 <= x1) return null;
            return (
              <g key={tsr.id}>
                <rect
                  x={x1}
                  y={topPad}
                  width={x2 - x1}
                  height={platforms.length * rowH}
                  fill="rgba(148, 163, 184, 0.12)"
                />
                <text
                  x={x1 + 6}
                  y={topPad - 20}
                  className="fill-slate-400 text-[9px] font-mono"
                >
                  TSR {tsr.speedLimitKmph} km/h
                </text>
              </g>
            );
          })}

          {/* Vertical time grid & header ticks */}
          {timeTicks.map((tick) => {
            const x = minToX(tick);
            return (
              <g key={tick}>
                <line
                  x1={x}
                  y1={topPad}
                  x2={x}
                  y2={topPad + platforms.length * rowH}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeDasharray="3 3"
                />
                <text
                  x={x}
                  y={topPad - 6}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {formatMinutesIST(tick)}
                </text>
              </g>
            );
          })}

          {/* Platform / Loop swimlanes */}
          {platforms.map((plat, idx) => {
            const y = topPad + idx * rowH;
            return (
              <g key={plat.id}>
                <rect
                  x={0}
                  y={y}
                  width={totalW - 12}
                  height={rowH}
                  fill={idx % 2 === 0 ? 'rgba(148,163,184,0.04)' : 'transparent'}
                />
                <line
                  x1={0}
                  y1={y + rowH}
                  x2={totalW - 12}
                  y2={y + rowH}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                />
                <text
                  x={8}
                  y={y + 21}
                  className="fill-slate-900 dark:fill-slate-100 text-[12px] font-semibold font-mono"
                >
                  {plat.code}
                </text>
                <text
                  x={8}
                  y={y + 36}
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {plat.lengthMeters}m · {plat.direction}
                </text>
              </g>
            );
          })}

          {/* Vacant slots (teal hatched blocks) */}
          {vacantSlots.map((slot) => {
            const idx = platforms.findIndex((p) => p.code === slot.platformCode);
            if (idx === -1) return null;
            const x1 = Math.max(labelColW, minToX(slot.startMin));
            const x2 = Math.min(labelColW + chartW, minToX(slot.endMin));
            if (x2 - x1 < 8) return null;
            const y = topPad + idx * rowH + 8;
            const isHi = highlightedSlotId === slot.id;
            return (
              <g key={slot.id}>
                <rect
                  x={x1}
                  y={y}
                  width={x2 - x1}
                  height={rowH - 16}
                  rx={4}
                  fill="url(#vacantHatch)"
                  stroke={isHi ? '#2DD4BF' : '#14B8A6'}
                  strokeWidth={isHi ? 2 : 1}
                  strokeDasharray="4 2"
                />
                {x2 - x1 > 74 && (
                  <text
                    x={x1 + 6}
                    y={y + 18}
                    className="fill-teal-600 dark:fill-teal-300 text-[9px] font-mono font-semibold"
                  >
                    VACANT {slot.durationMin}m
                  </text>
                )}
              </g>
            );
          })}

          {/* Engineering / Traffic blocks */}
          {engBlocks.map((blk) => {
            const idx = platforms.findIndex((p) => p.code === blk.platformCode);
            if (idx === -1) return null;
            const x1 = Math.max(labelColW, minToX(blk.startMin));
            const x2 = Math.min(labelColW + chartW, minToX(blk.endMin));
            if (x2 <= x1) return null;
            const y = topPad + idx * rowH + 6;
            return (
              <g key={blk.id}>
                <rect
                  x={x1}
                  y={y}
                  width={x2 - x1}
                  height={rowH - 12}
                  rx={4}
                  fill="url(#blockHatch)"
                  stroke="#94A3B8"
                  strokeWidth={1}
                />
                <text
                  x={x1 + 5}
                  y={y + 21}
                  className="fill-slate-500 dark:fill-slate-300 text-[9px] font-mono"
                >
                  BLOCK
                </text>
              </g>
            );
          })}

          {/* Train Occupancy Bars */}
          {schedules.map((s) => {
            const idx = platforms.findIndex((p) => p.code === s.live.assignedPlatform);
            if (idx === -1) return null;
            const arr = s.live.predictedArrivalMin;
            const dep = Math.max(arr + 4, s.live.predictedDepartureMin);
            if (dep < windowStart || arr > windowEnd) return null;

            const x1 = Math.max(labelColW, minToX(arr));
            const x2 = Math.min(labelColW + chartW, minToX(dep));
            const w = Math.max(24, x2 - x1);
            const y = topPad + idx * rowH + 9;
            const colors = barColors(s);
            const isSelected = selectedTrainNumber === s.train.trainNumber;

            return (
              <g
                key={s.timetable.id}
                onPointerDown={(e) => handlePointerDown(e, s, idx)}
                className="cursor-grab active:cursor-grabbing"
              >
                <rect
                  x={x1}
                  y={y}
                  width={w}
                  height={rowH - 18}
                  rx={5}
                  fill={colors.fill}
                  stroke={isSelected ? '#38BDF8' : colors.stroke}
                  strokeWidth={isSelected ? 2.5 : 1}
                />
                <text
                  x={x1 + 5}
                  y={y + 14}
                  fill={colors.text}
                  className="text-[10px] font-mono font-semibold pointer-events-none"
                >
                  {s.train.trainNumber}
                </text>
                {w > 54 && (
                  <text
                    x={x1 + 5}
                    y={y + 25}
                    fill={colors.text}
                    fillOpacity={0.85}
                    className="text-[9px] font-mono pointer-events-none"
                  >
                    {s.live.arrivalDelayMin > 0 ? `+${s.live.arrivalDelayMin}m` : 'OT'}
                  </text>
                )}
              </g>
            );
          })}

          {/* Ghost Drag Bar while dragging */}
          {dragState && (() => {
            const idx = platforms.findIndex((p) => p.code === dragState.curPlatCode);
            if (idx === -1) return null;
            const x = Math.max(labelColW, minToX(dragState.curArrMin));
            const y = topPad + idx * rowH + 7;
            return (
              <g>
                <rect
                  x={x}
                  y={y}
                  width={36}
                  height={rowH - 14}
                  rx={5}
                  fill="rgba(59, 130, 246, 0.35)"
                  stroke="#60A5FA"
                  strokeWidth={2}
                  strokeDasharray="4 2"
                />
                <text
                  x={x + 4}
                  y={y + 19}
                  className="fill-blue-300 text-[10px] font-mono font-semibold"
                >
                  {formatMinutesIST(dragState.curArrMin)}
                </text>
              </g>
            );
          })()}

          {/* Conflict Markers */}
          {conflicts.map((c, k) => {
            const idx = platforms.findIndex((p) => p.code === c.platformCode);
            if (idx === -1) return null;
            const x = minToX(c.min);
            if (x < labelColW || x > labelColW + chartW) return null;
            const y = topPad + idx * rowH + 7;
            const labelY = k % 2 === 0 ? y - 2 : topPad + idx * rowH + rowH - 3;
            return (
              <g key={`${c.platformCode}-${k}`}>
                <circle cx={x} cy={y} r={4.5} fill="#EF4444" stroke="#FFFFFF" strokeWidth={1.5} />
                <text
                  x={x + 7}
                  y={labelY}
                  className="fill-red-500 text-[8.5px] font-mono font-bold"
                >
                  CONFLICT {c.trains}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live Drag Preview Banner */}
      {dragPreview && (
        <div
          data-testid="drag-preview-result"
          className="mt-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B111E] flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5">
            <MoveHorizontal className="w-4 h-4 text-blue-500 shrink-0" />
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                What-If Drag Preview · {dragPreview.trainNumber} → {dragPreview.newPlatform} at{' '}
                {formatMinutesIST(dragPreview.newArrivalMin)} IST
              </span>
              <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                {dragPreview.allSafetyPassed
                  ? 'All 8 hard safety constraints satisfied'
                  : `Safety block: ${dragPreview.safetyChecks.filter((c) => !c.passed).map((c) => c.label).join(', ')}`}{' '}
                · Weighted delay (Baseline {dragPreview.baselineDelay} → AI {dragPreview.aiDelay})
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`font-semibold font-mono ${
                dragPreview.allSafetyPassed ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {dragPreview.allSafetyPassed ? 'SAFE PREVIEW' : 'UNSAFE MOVE'}
            </span>
            <button
              type="button"
              onClick={() => setDragPreview(null)}
              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
