import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEED_BLOCK_SECTIONS,
  SEED_PLATFORMS,
  SEED_RESTRICTIONS,
  SEED_STATIONS,
  createSeedSchedules,
} from '../data/seedData';
import {
  evaluateTrainHardConstraints,
  type SafetyEvaluationContext,
} from './constraints';
import { findVacantSlots, optimizeStationSchedule, runWhatIfComparison } from './optimizer';
import { getDelayModelRun, predictTrainDelay } from './delayModel';

function getHjpContext(foggy = true): SafetyEvaluationContext {
  const station = SEED_STATIONS.find((s) => s.code === 'HJP')!;
  const schedules = createSeedSchedules(foggy).filter((s) => s.timetable.stationCode === 'HJP');
  return {
    station,
    platforms: SEED_PLATFORMS.filter((p) => p.stationCode === 'HJP'),
    blockSections: SEED_BLOCK_SECTIONS,
    restrictions: SEED_RESTRICTIONS,
    schedules,
  };
}

test('Hard constraint: rejects overlapping trains on same platform', () => {
  const ctx = getHjpContext(true);
  const t13019 = ctx.schedules.find((s) => s.train.trainNumber === '13019')!;
  // In foggy seed, 13019 (388-400) overlaps G-4521 (384-397) on PF-1
  const res = evaluateTrainHardConstraints(t13019, ctx);
  const lineCheck = res.checks.find((c) => c.constraintKey === 'ONE_TRAIN_PER_LINE')!;
  assert.equal(lineCheck.passed, false);
});

test('Hard constraint: rejects platform shorter than rake length', () => {
  const ctx = getHjpContext(true);
  const freight = ctx.schedules.find((s) => s.train.trainNumber === 'G-4521')!; // 690m rake
  const overrides = new Map([
    [
      'G-4521',
      {
        trainNumber: 'G-4521',
        platformCode: 'PF-3', // 650m < 690m
        arrivalMin: 760,
        departureMin: 770,
      },
    ],
  ]);
  const res = evaluateTrainHardConstraints(freight, ctx, overrides);
  const lenCheck = res.checks.find((c) => c.constraintKey === 'PLATFORM_LENGTH')!;
  assert.equal(lenCheck.passed, false);
});

test('Hard constraint: rejects violation of minimum dwell time', () => {
  const ctx = getHjpContext(true);
  const t13019 = ctx.schedules.find((s) => s.train.trainNumber === '13019')!; // minDwell 4
  const overrides = new Map([
    [
      '13019',
      {
        trainNumber: '13019',
        platformCode: 'PF-3',
        arrivalMin: 388,
        departureMin: 390, // 2 min < 4 min
      },
    ],
  ]);
  const res = evaluateTrainHardConstraints(t13019, ctx, overrides);
  const dwellCheck = res.checks.find((c) => c.constraintKey === 'MIN_DWELL')!;
  assert.equal(dwellCheck.passed, false);
});

test('Hard constraint: rejects single-line block section occupancy clash and minimum headway', () => {
  const ctx = getHjpContext(false);
  // Put two trains on single-line BLK-HJP-BJU overlapping in time
  const cloneA = structuredClone(ctx.schedules[0]);
  cloneA.train.trainNumber = 'TEST-A';
  cloneA.timetable.blockSectionId = 'BLK-HJP-BJU';
  cloneA.live.predictedArrivalMin = 800;
  cloneA.live.predictedDepartureMin = 805;
  cloneA.live.predictedSectionRunMin = 25;

  const cloneB = structuredClone(ctx.schedules[1]);
  cloneB.train.trainNumber = 'TEST-B';
  cloneB.train.direction = 'DN';
  cloneB.timetable.blockSectionId = 'BLK-HJP-BJU';
  cloneB.live.predictedArrivalMin = 808;
  cloneB.live.predictedDepartureMin = 812; // inside [805..830]
  cloneB.live.predictedSectionRunMin = 25;

  const testCtx: SafetyEvaluationContext = {
    ...ctx,
    schedules: [cloneA, cloneB],
  };
  const res = evaluateTrainHardConstraints(cloneB, testCtx);
  const hwCheck = res.checks.find((c) => c.constraintKey === 'MIN_HEADWAY')!;
  assert.equal(hwCheck.passed, false);
});

test('Hard constraint: rejects engineering/traffic block overlap and TSR/max-speed violations', () => {
  const ctx = getHjpContext(true);
  const freight = ctx.schedules.find((s) => s.train.trainNumber === 'G-4905')!;
  // RES-HJP-ENG-BLK blocks LOOP-DN during [560, 610]
  const overrides = new Map([
    [
      'G-4905',
      {
        trainNumber: 'G-4905',
        platformCode: 'LOOP-DN',
        arrivalMin: 570,
        departureMin: 585,
        sectionRunMin: 2, // impossibly fast -> violates max speed & TSR
      },
    ],
  ]);
  const res = evaluateTrainHardConstraints(freight, ctx, overrides);
  assert.equal(res.checks.find((c) => c.constraintKey === 'TRAFFIC_BLOCK')!.passed, false);
  assert.equal(res.checks.find((c) => c.constraintKey === 'MAX_SECTION_SPEED')!.passed, false);

  // Test TSR check on 13019 during fog TSR [360..480] (60 km/h on 54km = >=54 min if strictly inside, or 10 min violates TSR)
  const t13019 = ctx.schedules.find((s) => s.train.trainNumber === '13019')!;
  const tsrOverride = new Map([
    [
      '13019',
      {
        trainNumber: '13019',
        platformCode: 'PF-3',
        arrivalMin: 388,
        departureMin: 393,
        sectionRunMin: 32, // 54km in 32min = 101 km/h > 60 km/h TSR
      },
    ],
  ]);
  const tsrRes = evaluateTrainHardConstraints(t13019, ctx, tsrOverride);
  assert.equal(tsrRes.checks.find((c) => c.constraintKey === 'TSR_SPEED')!.passed, false);
});

test('Hard constraint: rejects opposite-direction point/throat route conflict within throatConflictMin', () => {
  const ctx = getHjpContext(false);
  const upTrain = structuredClone(ctx.schedules[0]);
  upTrain.train.trainNumber = 'UP-1';
  upTrain.train.direction = 'UP';
  upTrain.live.assignedPlatform = 'PF-3';
  upTrain.live.predictedArrivalMin = 900;
  upTrain.live.predictedDepartureMin = 905;

  const dnTrain = structuredClone(ctx.schedules[1]);
  dnTrain.train.trainNumber = 'DN-1';
  dnTrain.train.direction = 'DN';
  dnTrain.live.assignedPlatform = 'PF-2';
  dnTrain.live.predictedArrivalMin = 904; // within 3 min of UP-1 departure 905
  dnTrain.live.predictedDepartureMin = 910;

  const res = evaluateTrainHardConstraints(dnTrain, { ...ctx, schedules: [upTrain, dnTrain] });
  assert.equal(res.checks.find((c) => c.constraintKey === 'POINT_CONFLICT')!.passed, false);
});

test('Optimizer on Foggy Morning at Hajipur beats baseline with ZERO hard-constraint violations', () => {
  const ctx = getHjpContext(true);
  const result = optimizeStationSchedule(
    ctx.station,
    ctx.schedules,
    SEED_PLATFORMS,
    SEED_BLOCK_SECTIONS,
    SEED_RESTRICTIONS
  );

  assert.ok(result.recommendations.length >= 3, 'Expected at least 3 recovery recommendations for delayed expresses');
  for (const rec of result.recommendations) {
    assert.equal(rec.allSafetyPassed, true, `Recommendation ${rec.id} must pass all 8 safety checks`);
    assert.equal(rec.knockOnDelayMin, 0, 'Delayed expresses recover with 0 passenger knock-on delay');
  }
  assert.ok(
    result.aiMetrics.totalWeightedDelay < result.baselineMetrics.totalWeightedDelay,
    'AI Plan must strictly reduce total weighted delay vs baseline'
  );
  assert.ok(
    result.aiMetrics.avgSectionSpeedKmph >= result.baselineMetrics.avgSectionSpeedKmph,
    'AI Plan must maintain or improve average section speed'
  );
  assert.equal(result.aiMetrics.hardViolations, 0, 'AI Plan must have 0 hard-constraint violations');
});

test('Optimizer handles infeasible scenario (all platforms blocked) without emitting unsafe recommendations', () => {
  const ctx = getHjpContext(true);
  const totalBlock = SEED_PLATFORMS.filter((p) => p.stationCode === 'HJP').map((p, i) => ({
    id: `BLK-ALL-${i}`,
    stationCode: 'HJP',
    blockSectionId: null,
    platformCode: p.code,
    type: 'TrafficBlock' as const,
    title: 'Full Yard Shutdown',
    startMin: 300,
    endMin: 800,
    speedLimitKmph: null,
    active: true,
  }));

  const result = optimizeStationSchedule(
    ctx.station,
    ctx.schedules,
    SEED_PLATFORMS,
    SEED_BLOCK_SECTIONS,
    totalBlock
  );
  assert.equal(result.recommendations.length, 0, 'Infeasible block must produce 0 unsafe recommendations');
});

test('Vacant Slot Finder discovers feasible slots in Foggy Morning at Hajipur', () => {
  const ctx = getHjpContext(true);
  const slots = findVacantSlots({
    station: ctx.station,
    schedules: ctx.schedules,
    platforms: SEED_PLATFORMS,
    blockSections: SEED_BLOCK_SECTIONS,
    restrictions: SEED_RESTRICTIONS,
    trainCategory: 'Mail_Express',
    rakeLengthMeters: 540,
    requiredDwellMin: 5,
    direction: 'UP',
    windowStartMin: 360,
    windowEndMin: 720,
  });

  assert.ok(slots.length >= 4, `Expected at least 4 vacant slots, got ${slots.length}`);
  for (const slot of slots) {
    assert.ok(slot.safetyChecks.every((c) => c.passed));
    assert.ok(slot.lengthMeters >= 540);
  }
});

test('What-If Simulator compares Baseline vs AI Plan under injected delay', () => {
  const ctx = getHjpContext(false);
  const res = runWhatIfComparison({
    station: ctx.station,
    schedules: ctx.schedules,
    platforms: SEED_PLATFORMS,
    blockSections: SEED_BLOCK_SECTIONS,
    restrictions: SEED_RESTRICTIONS,
    injectDelay: { trainNumber: '13019', extraDelayMin: 18 },
  });
  assert.ok(res.aiPlan.hardViolations === 0);
  assert.ok(res.aiPlan.totalWeightedDelay <= res.baseline.totalWeightedDelay);
});

test('Delay Predictor trains 6-month Bihar fog model and produces calibrated intervals', () => {
  const run = getDelayModelRun();
  assert.equal(run.datasetSize, 2880);
  assert.ok(run.dlMaeMinutes < 5.0, `Expected low MAE, got ${run.dlMaeMinutes}`);
  assert.ok(run.dlMaeMinutes <= run.gbdtMaeMinutes, 'GRU-TS neural model should match or outperform baseline');

  const clearPred = predictTrainDelay({
    trainNumber: '13019',
    category: 'Mail_Express',
    dayOfWeek: 2,
    hour: 14,
    prevStationDelayMin: 2,
    sectionCongestion: 0.3,
    historicalAvgDelayMin: 3,
    rakeLinkDelayMin: 0,
    fogFlag: false,
    activeTsrCount: 0,
    sectionDistanceKm: 54,
    sectionMaxSpeedKmph: 110,
  });
  const fogPred = predictTrainDelay({
    trainNumber: '13019',
    category: 'Mail_Express',
    dayOfWeek: 2,
    hour: 6,
    prevStationDelayMin: 12,
    sectionCongestion: 0.85,
    historicalAvgDelayMin: 6,
    rakeLinkDelayMin: 8,
    fogFlag: true,
    activeTsrCount: 1,
    sectionDistanceKm: 54,
    sectionMaxSpeedKmph: 110,
  });
  assert.ok(fogPred.predictedArrivalDelayMin > clearPred.predictedArrivalDelayMin);
  assert.ok(fogPred.confidenceLowMin <= fogPred.predictedArrivalDelayMin);
  assert.ok(fogPred.confidenceHighMin >= fogPred.predictedArrivalDelayMin);
});
