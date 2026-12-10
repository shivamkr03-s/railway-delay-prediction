import type {
  BlockSection,
  PlatformLine,
  Restriction,
  SafetyCheckItem,
  Station,
  TrainScheduleView,
} from '../types/railway.ts';

export interface CandidateMove {
  trainNumber: string;
  platformCode: string;
  arrivalMin: number;
  departureMin: number;
  sectionRunMin?: number;
}

export interface SafetyEvaluationContext {
  station: Station;
  platforms: PlatformLine[];
  blockSections: BlockSection[];
  restrictions: Restriction[];
  schedules: TrainScheduleView[];
}

/**
 * Computes effective maximum permitted speed (km/h) for a train on a block section
 * factoring in active Temporary Speed Restrictions (TSRs) overlapping the run window.
 */
export function getEffectiveMaxSpeedKmph(
  block: BlockSection,
  trainMaxSpeed: number,
  restrictions: Restriction[],
  runStartMin: number,
  runEndMin: number
): { effectiveSpeed: number; activeTsr: Restriction | null } {
  let effective = Math.min(block.maxSpeedKmph, trainMaxSpeed);
  let activeTsr: Restriction | null = null;

  for (const r of restrictions) {
    if (!r.active || r.type !== 'TSR') continue;
    const matchesSection =
      r.blockSectionId === block.id ||
      (r.blockSectionId === null &&
        (r.stationCode === block.fromStation || r.stationCode === block.toStation));
    if (!matchesSection || r.speedLimitKmph === null) continue;

    if (runStartMin < r.endMin && runEndMin > r.startMin) {
      if (r.speedLimitKmph < effective) {
        effective = r.speedLimitKmph;
        activeTsr = r;
      }
    }
  }

  return { effectiveSpeed: effective, activeTsr };
}

/**
 * Evaluates ALL 8 hard railway safety constraints for a target train assignment
 * against the full station schedule and active restrictions.
 * If ANY constraint fails, `allPassed` is false.
 */
export function evaluateTrainHardConstraints(
  target: TrainScheduleView,
  ctx: SafetyEvaluationContext,
  overrideMap?: Map<string, CandidateMove>
): { allPassed: boolean; checks: SafetyCheckItem[] } {
  const ov = overrideMap?.get(target.train.trainNumber);
  const platformCode = ov ? ov.platformCode : target.live.assignedPlatform;
  const arrMin = ov ? ov.arrivalMin : target.live.predictedArrivalMin;
  const depMin = ov ? ov.departureMin : target.live.predictedDepartureMin;
  const blockId = target.timetable.blockSectionId;

  const platform = ctx.platforms.find(
    (p) => p.stationCode === ctx.station.code && p.code === platformCode
  );
  const block = ctx.blockSections.find((b) => b.id === blockId);

  const runMin =
    ov?.sectionRunMin ??
    Math.max(
      1,
      target.live.predictedSectionRunMin ||
        (block ? Math.ceil((block.distanceKm / Math.min(block.maxSpeedKmph, target.train.maxSpeedKmph)) * 60) : 18)
    );
  const blockExitMin = depMin + runMin;

  // 1. One train per platform / line at a time (minimum 1 min clearance)
  let lineConflictDetail = `Clear on ${platformCode} during [${arrMin}-${depMin}]`;
  let linePassed = true;
  if (!platform) {
    linePassed = false;
    lineConflictDetail = `Platform/line ${platformCode} does not exist at ${ctx.station.code}`;
  } else {
    for (const other of ctx.schedules) {
      if (other.train.trainNumber === target.train.trainNumber) continue;
      const oOv = overrideMap?.get(other.train.trainNumber);
      const oPlat = oOv ? oOv.platformCode : other.live.assignedPlatform;
      if (oPlat !== platformCode) continue;
      const oArr = oOv ? oOv.arrivalMin : other.live.predictedArrivalMin;
      const oDep = oOv ? oOv.departureMin : other.live.predictedDepartureMin;
      // Overlap if intervals [arrMin, depMin] and [oArr, oDep] overlap
      if (arrMin < oDep && depMin > oArr) {
        linePassed = false;
        lineConflictDetail = `Overlaps ${other.train.trainNumber} on ${platformCode} ([${oArr}-${oDep}])`;
        break;
      }
    }
  }

  // 2. Minimum headway & single-train-per-block-section
  let headwayPassed = true;
  let headwayDetail = block
    ? `>= ${block.minHeadwayMin} min headway maintained on ${block.name}`
    : `>= ${ctx.station.minHeadwayMin} min station headway maintained`;

  for (const other of ctx.schedules) {
    if (other.train.trainNumber === target.train.trainNumber) continue;
    if (other.timetable.blockSectionId !== blockId) continue;

    const oOv = overrideMap?.get(other.train.trainNumber);
    const oDep = oOv ? oOv.departureMin : other.live.predictedDepartureMin;
    const oRun =
      oOv?.sectionRunMin ??
      Math.max(1, other.live.predictedSectionRunMin || 18);
    const oExit = oDep + oRun;
    const reqHeadway = block ? block.minHeadwayMin : ctx.station.minHeadwayMin;

    if (block && block.trackType === 'single') {
      // Single line: strictly one train in block section at any time
      if (depMin < oExit + reqHeadway && blockExitMin + reqHeadway > oDep) {
        headwayPassed = false;
        headwayDetail = `Single-line block occupancy clash with ${other.train.trainNumber} on ${block.name}`;
        break;
      }
    } else if (other.train.direction === target.train.direction) {
      // Double line same direction: minimum departure headway + no overtaking inside block
      const depGap = Math.abs(depMin - oDep);
      if (depGap < reqHeadway) {
        headwayPassed = false;
        headwayDetail = `Headway ${depGap} min < ${reqHeadway} min with ${other.train.trainNumber} on ${block?.name ?? blockId}`;
        break;
      }
      // Cannot overtake inside same block section
      if ((depMin < oDep && blockExitMin > oExit) || (oDep < depMin && oExit > blockExitMin)) {
        headwayPassed = false;
        headwayDetail = `Mid-section overtake conflict with ${other.train.trainNumber} on ${block?.name ?? blockId}`;
        break;
      }
    }
  }

  // 3. Platform / loop length vs rake length
  let lengthPassed = false;
  let lengthDetail = 'Unknown platform length';
  if (platform) {
    lengthPassed = platform.lengthMeters >= target.train.rakeLengthMeters;
    lengthDetail = lengthPassed
      ? `${platform.code} (${platform.lengthMeters}m) >= rake (${target.train.rakeLengthMeters}m)`
      : `${platform.code} (${platform.lengthMeters}m) shorter than rake (${target.train.rakeLengthMeters}m)`;
  }

  // 4. Minimum dwell time
  const actualDwell = depMin - arrMin;
  const dwellPassed = actualDwell >= target.train.minDwellMin;
  const dwellDetail = dwellPassed
    ? `Dwell ${actualDwell} min >= min ${target.train.minDwellMin} min`
    : `Dwell ${actualDwell} min < min ${target.train.minDwellMin} min`;

  // 5. No conflicting routes through the same points/throat at the same time
  let pointPassed = true;
  let pointDetail = `Throat clearance >= ${ctx.station.throatConflictMin} min verified`;
  for (const other of ctx.schedules) {
    if (other.train.trainNumber === target.train.trainNumber) continue;
    const oOv = overrideMap?.get(other.train.trainNumber);
    const oArr = oOv ? oOv.arrivalMin : other.live.predictedArrivalMin;
    const oDep = oOv ? oOv.departureMin : other.live.predictedDepartureMin;
    const oPlatCode = oOv ? oOv.platformCode : other.live.assignedPlatform;
    const oPlat = ctx.platforms.find(
      (p) => p.stationCode === ctx.station.code && p.code === oPlatCode
    );

    // Opposite-direction movements or cross-over to loop share points at throat
    const sharesThroat =
      target.train.direction !== other.train.direction ||
      (platform && oPlat && (platform.throatGroup === oPlat.throatGroup || platform.throatGroup === 'SHARED' || oPlat.throatGroup === 'SHARED'));

    if (sharesThroat && oPlatCode !== platformCode) {
      // Arrival-to-departure or opposite-direction crossing at same minute range
      const arrivalConflict = Math.abs(arrMin - oDep) < ctx.station.throatConflictMin && target.train.direction !== other.train.direction;
      const departureConflict = Math.abs(depMin - oArr) < ctx.station.throatConflictMin && target.train.direction !== other.train.direction;
      if (arrivalConflict || departureConflict) {
        pointPassed = false;
        pointDetail = `Point/throat route conflict with ${other.train.trainNumber} within ${ctx.station.throatConflictMin} min`;
        break;
      }
    }
  }

  // 6. Engineering / Traffic blocks
  let blockWindowPassed = true;
  let blockWindowDetail = 'No engineering or traffic blocks overlapped';
  for (const r of ctx.restrictions) {
    if (!r.active || (r.type !== 'TrafficBlock' && r.type !== 'EngineeringBlock')) continue;
    const affectsPlatform =
      r.stationCode === ctx.station.code && r.platformCode === platformCode && arrMin < r.endMin && depMin > r.startMin;
    const affectsBlock =
      r.blockSectionId !== null && r.blockSectionId === blockId && depMin < r.endMin && blockExitMin > r.startMin;
    if (affectsPlatform || affectsBlock) {
      blockWindowPassed = false;
      blockWindowDetail = `Blocked by ${r.title} (${r.type})`;
      break;
    }
  }

  // 7. Temporary Speed Restrictions (TSR)
  let tsrPassed = true;
  let tsrDetail = 'No active TSR violated';
  if (block) {
    const { effectiveSpeed, activeTsr } = getEffectiveMaxSpeedKmph(
      block,
      target.train.maxSpeedKmph,
      ctx.restrictions,
      depMin,
      blockExitMin
    );
    const minTsrRunMin = Math.ceil((block.distanceKm / effectiveSpeed) * 60);
    if (activeTsr) {
      tsrPassed = runMin >= minTsrRunMin;
      tsrDetail = tsrPassed
        ? `${activeTsr.title}: ${effectiveSpeed} km/h cap respected (${runMin} min >= ${minTsrRunMin} min)`
        : `${activeTsr.title}: run ${runMin} min violates ${effectiveSpeed} km/h TSR (needs >= ${minTsrRunMin} min)`;
    }
  }

  // 8. Maximum permitted speed per section
  let maxSpeedPassed = true;
  let maxSpeedDetail = 'Section max speed respected';
  if (block) {
    const capSpeed = Math.min(block.maxSpeedKmph, target.train.maxSpeedKmph);
    const minRunMin = Math.ceil((block.distanceKm / capSpeed) * 60);
    maxSpeedPassed = runMin >= minRunMin;
    const impliedSpeed = Math.round((block.distanceKm / (runMin / 60)) * 10) / 10;
    maxSpeedDetail = maxSpeedPassed
      ? `${impliedSpeed} km/h <= ${capSpeed} km/h limit`
      : `${impliedSpeed} km/h exceeds ${capSpeed} km/h limit`;
  }

  const checks: SafetyCheckItem[] = [
    {
      constraintKey: 'ONE_TRAIN_PER_LINE',
      label: 'One train per platform/line',
      passed: linePassed,
      detail: lineConflictDetail,
    },
    {
      constraintKey: 'MIN_HEADWAY',
      label: 'Block section & headway separation',
      passed: headwayPassed,
      detail: headwayDetail,
    },
    {
      constraintKey: 'PLATFORM_LENGTH',
      label: 'Platform/loop length >= rake length',
      passed: lengthPassed,
      detail: lengthDetail,
    },
    {
      constraintKey: 'MIN_DWELL',
      label: 'Minimum dwell time',
      passed: dwellPassed,
      detail: dwellDetail,
    },
    {
      constraintKey: 'POINT_CONFLICT',
      label: 'No conflicting point/throat routes',
      passed: pointPassed,
      detail: pointDetail,
    },
    {
      constraintKey: 'TRAFFIC_BLOCK',
      label: 'Engineering & traffic block clearance',
      passed: blockWindowPassed,
      detail: blockWindowDetail,
    },
    {
      constraintKey: 'TSR_SPEED',
      label: 'Temporary speed restrictions (TSR)',
      passed: tsrPassed,
      detail: tsrDetail,
    },
    {
      constraintKey: 'MAX_SECTION_SPEED',
      label: 'Max permitted section speed',
      passed: maxSpeedPassed,
      detail: maxSpeedDetail,
    },
  ];

  return {
    allPassed: checks.every((c) => c.passed),
    checks,
  };
}

/**
 * Counts total hard constraint violations across all trains at a station.
 */
export function countScheduleViolations(
  ctx: SafetyEvaluationContext,
  overrideMap?: Map<string, CandidateMove>
): number {
  let violations = 0;
  for (const s of ctx.schedules) {
    const res = evaluateTrainHardConstraints(s, ctx, overrideMap);
    violations += res.checks.filter((c) => !c.passed).length;
  }
  return violations;
}
