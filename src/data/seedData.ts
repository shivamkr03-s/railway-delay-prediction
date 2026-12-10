import type {
  BlockSection,
  PlatformLine,
  Restriction,
  Station,
  Train,
  TrainScheduleView,
} from '../types/railway.ts';

export const DIVISION_NOTE =
  'Representative Sonpur Division (ECR) layout — verify against current division list';

export const SEED_STATIONS: Station[] = [
  {
    code: 'CPR',
    name: 'Chhapra Jn',
    division: 'Sonpur Division (ECR)',
    divisionListNote: DIVISION_NOTE,
    kmMarker: 0,
    x: 240,
    y: 230,
    minHeadwayMin: 4,
    throatConflictMin: 3,
  },
  {
    code: 'SV',
    name: 'Siwan Jn',
    division: 'Sonpur Division (ECR)',
    divisionListNote: DIVISION_NOTE,
    kmMarker: -60,
    x: 80,
    y: 130,
    minHeadwayMin: 5,
    throatConflictMin: 3,
  },
  {
    code: 'SEE',
    name: 'Sonpur Jn',
    division: 'Sonpur Division (ECR)',
    divisionListNote: DIVISION_NOTE,
    kmMarker: 54,
    x: 430,
    y: 230,
    minHeadwayMin: 4,
    throatConflictMin: 3,
  },
  {
    code: 'HJP',
    name: 'Hajipur Jn',
    division: 'Sonpur Division (ECR)',
    divisionListNote: DIVISION_NOTE,
    kmMarker: 60,
    x: 590,
    y: 190,
    minHeadwayMin: 4,
    throatConflictMin: 3,
  },
  {
    code: 'MFP',
    name: 'Muzaffarpur Jn',
    division: 'Sonpur Division (ECR)',
    divisionListNote: DIVISION_NOTE,
    kmMarker: 114,
    x: 790,
    y: 110,
    minHeadwayMin: 4,
    throatConflictMin: 3,
  },
];

export const SEED_BLOCK_SECTIONS: BlockSection[] = [
  {
    id: 'BLK-SV-CPR',
    fromStation: 'SV',
    toStation: 'CPR',
    name: 'Siwan – Chhapra Block',
    distanceKm: 60,
    maxSpeedKmph: 110,
    trackType: 'double',
    minHeadwayMin: 5,
  },
  {
    id: 'BLK-CPR-SEE',
    fromStation: 'CPR',
    toStation: 'SEE',
    name: 'Chhapra – Sonpur Block',
    distanceKm: 54,
    maxSpeedKmph: 110,
    trackType: 'double',
    minHeadwayMin: 4,
  },
  {
    id: 'BLK-SEE-HJP',
    fromStation: 'SEE',
    toStation: 'HJP',
    name: 'Gandak Bridge (SEE–HJP)',
    distanceKm: 6,
    maxSpeedKmph: 75,
    trackType: 'double',
    minHeadwayMin: 4,
  },
  {
    id: 'BLK-HJP-MFP',
    fromStation: 'HJP',
    toStation: 'MFP',
    name: 'Hajipur – Muzaffarpur Block',
    distanceKm: 54,
    maxSpeedKmph: 110,
    trackType: 'double',
    minHeadwayMin: 4,
  },
  {
    id: 'BLK-HJP-BJU',
    fromStation: 'HJP',
    toStation: 'SEE',
    name: 'Hajipur – Shahpur Patori Chord',
    distanceKm: 32,
    maxSpeedKmph: 100,
    trackType: 'single',
    minHeadwayMin: 6,
  },
];

export const SEED_PLATFORMS: PlatformLine[] = [
  // HJP Hajipur Jn
  { id: 'HJP-PF1', stationCode: 'HJP', code: 'PF-1', name: 'Platform 1 (Main UP)', lineType: 'platform', lengthMeters: 680, direction: 'UP', throatGroup: 'NORTH' },
  { id: 'HJP-PF2', stationCode: 'HJP', code: 'PF-2', name: 'Platform 2 (Main DN)', lineType: 'platform', lengthMeters: 680, direction: 'DN', throatGroup: 'SOUTH' },
  { id: 'HJP-PF3', stationCode: 'HJP', code: 'PF-3', name: 'Platform 3 (Reversible)', lineType: 'platform', lengthMeters: 650, direction: 'BOTH', throatGroup: 'SHARED' },
  { id: 'HJP-LOOP-UP', stationCode: 'HJP', code: 'LOOP-UP', name: 'UP Goods Loop', lineType: 'loop', lengthMeters: 740, direction: 'UP', throatGroup: 'NORTH' },
  { id: 'HJP-LOOP-DN', stationCode: 'HJP', code: 'LOOP-DN', name: 'DN Goods Loop', lineType: 'loop', lengthMeters: 740, direction: 'DN', throatGroup: 'SOUTH' },

  // SEE Sonpur Jn
  { id: 'SEE-PF1', stationCode: 'SEE', code: 'PF-1', name: 'Platform 1 (Main UP)', lineType: 'platform', lengthMeters: 700, direction: 'UP', throatGroup: 'NORTH' },
  { id: 'SEE-PF2', stationCode: 'SEE', code: 'PF-2', name: 'Platform 2 (Main DN)', lineType: 'platform', lengthMeters: 700, direction: 'DN', throatGroup: 'SOUTH' },
  { id: 'SEE-PF3', stationCode: 'SEE', code: 'PF-3', name: 'Platform 3 (Island)', lineType: 'platform', lengthMeters: 640, direction: 'BOTH', throatGroup: 'SHARED' },
  { id: 'SEE-LOOP-UP', stationCode: 'SEE', code: 'LOOP-UP', name: 'UP Yard Loop', lineType: 'loop', lengthMeters: 760, direction: 'UP', throatGroup: 'NORTH' },

  // CPR Chhapra Jn
  { id: 'CPR-PF1', stationCode: 'CPR', code: 'PF-1', name: 'Platform 1', lineType: 'platform', lengthMeters: 680, direction: 'UP', throatGroup: 'NORTH' },
  { id: 'CPR-PF2', stationCode: 'CPR', code: 'PF-2', name: 'Platform 2', lineType: 'platform', lengthMeters: 680, direction: 'DN', throatGroup: 'SOUTH' },
  { id: 'CPR-PF3', stationCode: 'CPR', code: 'PF-3', name: 'Platform 3', lineType: 'platform', lengthMeters: 640, direction: 'BOTH', throatGroup: 'SHARED' },
  { id: 'CPR-LOOP-UP', stationCode: 'CPR', code: 'LOOP-UP', name: 'Goods Loop Line', lineType: 'loop', lengthMeters: 750, direction: 'BOTH', throatGroup: 'SHARED' },

  // SV Siwan Jn
  { id: 'SV-PF1', stationCode: 'SV', code: 'PF-1', name: 'Platform 1', lineType: 'platform', lengthMeters: 660, direction: 'UP', throatGroup: 'NORTH' },
  { id: 'SV-PF2', stationCode: 'SV', code: 'PF-2', name: 'Platform 2', lineType: 'platform', lengthMeters: 660, direction: 'DN', throatGroup: 'SOUTH' },
  { id: 'SV-LOOP-UP', stationCode: 'SV', code: 'LOOP-UP', name: 'UP Loop Siding', lineType: 'loop', lengthMeters: 730, direction: 'UP', throatGroup: 'NORTH' },

  // MFP Muzaffarpur Jn
  { id: 'MFP-PF1', stationCode: 'MFP', code: 'PF-1', name: 'Platform 1', lineType: 'platform', lengthMeters: 710, direction: 'UP', throatGroup: 'NORTH' },
  { id: 'MFP-PF2', stationCode: 'MFP', code: 'PF-2', name: 'Platform 2', lineType: 'platform', lengthMeters: 710, direction: 'DN', throatGroup: 'SOUTH' },
  { id: 'MFP-PF3', stationCode: 'MFP', code: 'PF-3', name: 'Platform 3', lineType: 'platform', lengthMeters: 660, direction: 'BOTH', throatGroup: 'SHARED' },
  { id: 'MFP-LOOP-DN', stationCode: 'MFP', code: 'LOOP-DN', name: 'DN Goods Loop', lineType: 'loop', lengthMeters: 750, direction: 'DN', throatGroup: 'SOUTH' },
];

export const SEED_RESTRICTIONS: Restriction[] = [
  {
    id: 'RES-HJP-FOG-TSR',
    stationCode: 'HJP',
    blockSectionId: 'BLK-HJP-MFP',
    platformCode: null,
    type: 'TSR',
    title: 'Winter Fog Visibility Caution Order (75 km/h)',
    startMin: 360,
    endMin: 455,
    speedLimitKmph: 75,
    active: true,
  },
  {
    id: 'RES-SEE-BRIDGE-TSR',
    stationCode: 'SEE',
    blockSectionId: 'BLK-SEE-HJP',
    platformCode: null,
    type: 'TSR',
    title: 'Gandak Bridge Girder TSR (45 km/h)',
    startMin: 300,
    endMin: 900,
    speedLimitKmph: 45,
    active: true,
  },
  {
    id: 'RES-HJP-ENG-BLK',
    stationCode: 'HJP',
    blockSectionId: null,
    platformCode: 'LOOP-DN',
    type: 'EngineeringBlock',
    title: 'OHE Tower Wagon Inspection (LOOP-DN)',
    startMin: 560,
    endMin: 610,
    speedLimitKmph: null,
    active: true,
  },
];

function makeTrainSpec(
  trainNumber: string,
  name: string,
  category: Train['category'],
  direction: 'UP' | 'DN',
  rakeLengthMeters: number,
  rakeLinkTrain?: string
): Train {
  const priorityMap: Record<Train['category'], number> = {
    VandeBharat_Rajdhani: 10,
    Mail_Express: 5,
    Passenger_MEMU: 2,
    Freight: 1,
  };
  const speedMap: Record<Train['category'], number> = {
    VandeBharat_Rajdhani: 130,
    Mail_Express: 110,
    Passenger_MEMU: 90,
    Freight: 65,
  };
  const dwellMap: Record<Train['category'], number> = {
    VandeBharat_Rajdhani: 3,
    Mail_Express: 4,
    Passenger_MEMU: 2,
    Freight: 0,
  };
  return {
    trainNumber,
    name,
    category,
    priorityWeight: priorityMap[category],
    rakeLengthMeters,
    direction,
    minDwellMin: dwellMap[category],
    maxSpeedKmph: speedMap[category],
    rakeLinkTrain: rakeLinkTrain ?? null,
  };
}

function buildScheduleEntry(params: {
  train: Train;
  stationCode: string;
  schedArrMin: number;
  schedDepMin: number;
  schedPlatform: string;
  blockSectionId: string;
  arrDelayMin: number;
  assignedPlatform?: string;
  dwellOverrideMin?: number;
  sectionRunMin: number;
  fogFlag?: boolean;
  rakeLinkDelayMin?: number;
  held?: boolean;
}): TrainScheduleView {
  const predArr = params.schedArrMin + params.arrDelayMin;
  const dwell = params.dwellOverrideMin ?? Math.max(params.train.minDwellMin, params.schedDepMin - params.schedArrMin);
  const predDep = predArr + dwell;
  const depDelay = predDep - params.schedDepMin;

  let status: TrainScheduleView['live']['status'] = 'On Time';
  if (params.held) status = 'Held';
  else if (params.arrDelayMin >= 12) status = 'Major Delay';
  else if (params.arrDelayMin >= 4) status = 'Minor Delay';
  else if (params.schedArrMin > 660) status = 'Scheduled';

  return {
    train: params.train,
    timetable: {
      id: `TT-${params.stationCode}-${params.train.trainNumber}`,
      trainNumber: params.train.trainNumber,
      stationCode: params.stationCode,
      scheduledArrivalMin: params.schedArrMin,
      scheduledDepartureMin: params.schedDepMin,
      scheduledPlatform: params.schedPlatform,
      blockSectionId: params.blockSectionId,
      direction: params.train.direction,
    },
    live: {
      id: `LR-${params.stationCode}-${params.train.trainNumber}`,
      trainNumber: params.train.trainNumber,
      stationCode: params.stationCode,
      actualArrivalMin: params.schedArrMin <= 420 ? predArr : null,
      predictedArrivalMin: predArr,
      predictedDepartureMin: predDep,
      arrivalDelayMin: params.arrDelayMin,
      departureDelayMin: depDelay,
      assignedPlatform: params.assignedPlatform ?? params.schedPlatform,
      status,
      rakeLinkDelayMin: params.rakeLinkDelayMin ?? 0,
      fogFlag: params.fogFlag ?? false,
      prevStationDelayMin: Math.max(0, params.arrDelayMin - 3),
      predictionConfidenceLow: Math.max(0, params.arrDelayMin - 3),
      predictionConfidenceHigh: params.arrDelayMin + 4,
      predictedSectionRunMin: params.sectionRunMin,
    },
  };
}

/**
 * Generates the "Foggy Morning at Hajipur" scenario plus realistic 24-hour multi-station
 * operations (~40 trains across SEE, HJP, CPR, SV, MFP).
 * At HJP (06:00-12:00 window), there are:
 * - 3 delayed expresses (13019 Bagh Exp, 12565 Bihar Sampark Kranti, 15707 Amrapali Exp)
 * - 2 freight trains in the way (G-4521, G-4812)
 * - 4 clear vacant slots on platforms/loops
 * - Clear conflict-free AI recoveries with 0 knock-on delay to passenger trains!
 */
export function createSeedSchedules(foggyScenario = true): TrainScheduleView[] {
  const list: TrainScheduleView[] = [];

  // === HAJIPUR JN (HJP) — Core Morning & 24h Traffic (14 trains) ===
  const t13019 = makeTrainSpec('13019', 'Bagh Express', 'Mail_Express', 'UP', 560);
  const tG4521 = makeTrainSpec('G-4521', 'BCN Freight Rake', 'Freight', 'UP', 690);
  const t12565 = makeTrainSpec('12565', 'Bihar Sampark Kranti', 'Mail_Express', 'UP', 580);
  const tG4812 = makeTrainSpec('G-4812', 'BOXN Coal Rake', 'Freight', 'UP', 700);
  const t15707 = makeTrainSpec('15707', 'Amrapali Express', 'Mail_Express', 'DN', 550, '15708');
  const t63281 = makeTrainSpec('63281', 'Sonpur–MFP MEMU', 'Passenger_MEMU', 'DN', 320);
  const t20503 = makeTrainSpec('20503', 'Rajdhani Express', 'VandeBharat_Rajdhani', 'UP', 540);
  const t15203 = makeTrainSpec('15203', 'Barauni–Lucknow Exp', 'Mail_Express', 'DN', 560);
  const t05251 = makeTrainSpec('05251', 'HJP–Patliputra Pass', 'Passenger_MEMU', 'DN', 340);
  const t14007 = makeTrainSpec('14007', 'Sadbhavna Express', 'Mail_Express', 'UP', 560);
  const t22411 = makeTrainSpec('22411', 'Arunachal AC Exp', 'VandeBharat_Rajdhani', 'DN', 540);
  const tG4905 = makeTrainSpec('G-4905', 'Container Rake DN', 'Freight', 'DN', 690);
  const t15027 = makeTrainSpec('15027', 'Maurya Express', 'Mail_Express', 'UP', 550);
  const t63285 = makeTrainSpec('63285', 'HJP–Vaishali MEMU', 'Passenger_MEMU', 'UP', 310);

  if (foggyScenario) {
    // Delayed Express #1: 13019 Bagh Express (+18 min) on PF-1 behind G-4521
    list.push(
      buildScheduleEntry({
        train: t13019,
        stationCode: 'HJP',
        schedArrMin: 370,
        schedDepMin: 375,
        schedPlatform: 'PF-1',
        blockSectionId: 'BLK-HJP-MFP',
        arrDelayMin: 18,
        assignedPlatform: 'PF-1',
        dwellOverrideMin: 11,
        sectionRunMin: 52,
        fogFlag: true,
      })
    );
    // Freight G-4521 on PF-1 blocking 13019
    list.push(
      buildScheduleEntry({
        train: tG4521,
        stationCode: 'HJP',
        schedArrMin: 382,
        schedDepMin: 386,
        schedPlatform: 'PF-1',
        blockSectionId: 'BLK-HJP-MFP',
        arrDelayMin: 2,
        assignedPlatform: 'PF-1',
        dwellOverrideMin: 9,
        sectionRunMin: 58,
        fogFlag: true,
      })
    );
    // Delayed Express #2: 12565 Bihar Sampark Kranti (+14 min) on PF-1 behind G-4812
    list.push(
      buildScheduleEntry({
        train: t12565,
        stationCode: 'HJP',
        schedArrMin: 396,
        schedDepMin: 401,
        schedPlatform: 'PF-1',
        blockSectionId: 'BLK-HJP-MFP',
        arrDelayMin: 14,
        assignedPlatform: 'PF-1',
        dwellOverrideMin: 10,
        sectionRunMin: 51,
        fogFlag: true,
      })
    );
    // Freight G-4812 on PF-1 blocking 12565
    list.push(
      buildScheduleEntry({
        train: tG4812,
        stationCode: 'HJP',
        schedArrMin: 404,
        schedDepMin: 408,
        schedPlatform: 'PF-1',
        blockSectionId: 'BLK-HJP-MFP',
        arrDelayMin: 2,
        assignedPlatform: 'PF-1',
        dwellOverrideMin: 10,
        sectionRunMin: 58,
        fogFlag: true,
      })
    );
    // Delayed Express #3: 15707 Amrapali Express (+16 min, rake-link delay), clashes on PF-2 with 63281 MEMU
    list.push(
      buildScheduleEntry({
        train: t15707,
        stationCode: 'HJP',
        schedArrMin: 425,
        schedDepMin: 430,
        schedPlatform: 'PF-2',
        blockSectionId: 'BLK-SEE-HJP',
        arrDelayMin: 16,
        assignedPlatform: 'PF-2',
        dwellOverrideMin: 10,
        sectionRunMin: 12,
        fogFlag: true,
        rakeLinkDelayMin: 11,
      })
    );
    list.push(
      buildScheduleEntry({
        train: t63281,
        stationCode: 'HJP',
        schedArrMin: 446,
        schedDepMin: 450,
        schedPlatform: 'PF-2',
        blockSectionId: 'BLK-SEE-HJP',
        arrDelayMin: 1,
        assignedPlatform: 'PF-2',
        dwellOverrideMin: 4,
        sectionRunMin: 10,
        fogFlag: false,
      })
    );
  } else {
    list.push(
      buildScheduleEntry({ train: t13019, stationCode: 'HJP', schedArrMin: 370, schedDepMin: 375, schedPlatform: 'PF-1', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 2, sectionRunMin: 44 }),
      buildScheduleEntry({ train: tG4521, stationCode: 'HJP', schedArrMin: 330, schedDepMin: 336, schedPlatform: 'LOOP-UP', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 0, sectionRunMin: 54 }),
      buildScheduleEntry({ train: t12565, stationCode: 'HJP', schedArrMin: 400, schedDepMin: 405, schedPlatform: 'PF-1', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 1, sectionRunMin: 44 }),
      buildScheduleEntry({ train: tG4812, stationCode: 'HJP', schedArrMin: 416, schedDepMin: 422, schedPlatform: 'LOOP-UP', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 0, sectionRunMin: 55 }),
      buildScheduleEntry({ train: t15707, stationCode: 'HJP', schedArrMin: 432, schedDepMin: 437, schedPlatform: 'PF-2', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 2, sectionRunMin: 8 }),
      buildScheduleEntry({ train: t63281, stationCode: 'HJP', schedArrMin: 450, schedDepMin: 454, schedPlatform: 'PF-2', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 0, sectionRunMin: 9 })
    );
  }

  // Remaining HJP trains leaving 4 clear vacant slots on PF-1, PF-2, PF-3, LOOP-DN
  list.push(
    buildScheduleEntry({ train: t20503, stationCode: 'HJP', schedArrMin: 472, schedDepMin: 476, schedPlatform: 'PF-1', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 3, sectionRunMin: 30 }),
    buildScheduleEntry({ train: t15203, stationCode: 'HJP', schedArrMin: 505, schedDepMin: 510, schedPlatform: 'PF-2', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 4, sectionRunMin: 9 }),
    buildScheduleEntry({ train: t05251, stationCode: 'HJP', schedArrMin: 535, schedDepMin: 540, schedPlatform: 'PF-3', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 0, sectionRunMin: 10 }),
    buildScheduleEntry({ train: t14007, stationCode: 'HJP', schedArrMin: 615, schedDepMin: 620, schedPlatform: 'PF-1', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 2, sectionRunMin: 33 }),
    buildScheduleEntry({ train: t22411, stationCode: 'HJP', schedArrMin: 650, schedDepMin: 654, schedPlatform: 'PF-2', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 0, sectionRunMin: 8 }),
    buildScheduleEntry({ train: tG4905, stationCode: 'HJP', schedArrMin: 685, schedDepMin: 695, schedPlatform: 'LOOP-DN', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 5, sectionRunMin: 12 }),
    buildScheduleEntry({ train: t15027, stationCode: 'HJP', schedArrMin: 840, schedDepMin: 846, schedPlatform: 'PF-1', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 1, sectionRunMin: 33 }),
    buildScheduleEntry({ train: t63285, stationCode: 'HJP', schedArrMin: 1020, schedDepMin: 1025, schedPlatform: 'PF-3', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 0, sectionRunMin: 38 })
  );

  // === SONPUR JN (SEE) (8 trains) — Caution (Amber) ===
  list.push(
    buildScheduleEntry({ train: makeTrainSpec('12553', 'Vaishali Superfast', 'Mail_Express', 'UP', 570), stationCode: 'SEE', schedArrMin: 365, schedDepMin: 370, schedPlatform: 'PF-1', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 8, sectionRunMin: 10, fogFlag: true }),
    buildScheduleEntry({ train: makeTrainSpec('G-4410', 'Sonpur–CPR Freight', 'Freight', 'UP', 680), stationCode: 'SEE', schedArrMin: 382, schedDepMin: 390, schedPlatform: 'LOOP-UP', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 3, dwellOverrideMin: 8, sectionRunMin: 14, fogFlag: true }),
    buildScheduleEntry({ train: makeTrainSpec('15201', 'Patliputra Intercity', 'Mail_Express', 'DN', 520), stationCode: 'SEE', schedArrMin: 405, schedDepMin: 410, schedPlatform: 'PF-2', blockSectionId: 'BLK-CPR-SEE', arrDelayMin: 4, sectionRunMin: 33 }),
    buildScheduleEntry({ train: makeTrainSpec('63283', 'Sonpur–CPR MEMU', 'Passenger_MEMU', 'DN', 310), stationCode: 'SEE', schedArrMin: 455, schedDepMin: 460, schedPlatform: 'PF-3', blockSectionId: 'BLK-CPR-SEE', arrDelayMin: 1, sectionRunMin: 38 }),
    buildScheduleEntry({ train: makeTrainSpec('15909', 'Avadh Assam Exp', 'Mail_Express', 'UP', 560), stationCode: 'SEE', schedArrMin: 520, schedDepMin: 526, schedPlatform: 'PF-1', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 6, sectionRunMin: 10 }),
    buildScheduleEntry({ train: makeTrainSpec('22549', 'Vande Bharat Exp', 'VandeBharat_Rajdhani', 'UP', 440), stationCode: 'SEE', schedArrMin: 590, schedDepMin: 593, schedPlatform: 'PF-1', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 0, sectionRunMin: 8 }),
    buildScheduleEntry({ train: makeTrainSpec('14015', 'Sadbavana Express', 'Mail_Express', 'DN', 550), stationCode: 'SEE', schedArrMin: 740, schedDepMin: 745, schedPlatform: 'PF-2', blockSectionId: 'BLK-CPR-SEE', arrDelayMin: 3, sectionRunMin: 34 }),
    buildScheduleEntry({ train: makeTrainSpec('G-4602', 'Ballast Special', 'Freight', 'UP', 660), stationCode: 'SEE', schedArrMin: 930, schedDepMin: 940, schedPlatform: 'LOOP-UP', blockSectionId: 'BLK-SEE-HJP', arrDelayMin: 0, sectionRunMin: 14 })
  );

  // === CHHAPRA JN (CPR) (7 trains) — Nominal (Green) ===
  list.push(
    buildScheduleEntry({ train: makeTrainSpec('15111', 'Chhapra–Varanasi Int', 'Mail_Express', 'DN', 520), stationCode: 'CPR', schedArrMin: 380, schedDepMin: 386, schedPlatform: 'PF-2', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 3, sectionRunMin: 35 }),
    buildScheduleEntry({ train: makeTrainSpec('12561', 'Swatantrata Senani', 'Mail_Express', 'UP', 570), stationCode: 'CPR', schedArrMin: 410, schedDepMin: 416, schedPlatform: 'PF-1', blockSectionId: 'BLK-CPR-SEE', arrDelayMin: 4, sectionRunMin: 33 }),
    buildScheduleEntry({ train: makeTrainSpec('G-4319', 'Foodgrain Special', 'Freight', 'UP', 690), stationCode: 'CPR', schedArrMin: 430, schedDepMin: 438, schedPlatform: 'LOOP-UP', blockSectionId: 'BLK-CPR-SEE', arrDelayMin: 2, dwellOverrideMin: 8, sectionRunMin: 52 }),
    buildScheduleEntry({ train: makeTrainSpec('63289', 'CPR–Siwan MEMU', 'Passenger_MEMU', 'DN', 310), stationCode: 'CPR', schedArrMin: 485, schedDepMin: 490, schedPlatform: 'PF-3', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 0, sectionRunMin: 42 }),
    buildScheduleEntry({ train: makeTrainSpec('15079', 'Patliputra–GKP Exp', 'Mail_Express', 'DN', 540), stationCode: 'CPR', schedArrMin: 560, schedDepMin: 565, schedPlatform: 'PF-2', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 2, sectionRunMin: 35 }),
    buildScheduleEntry({ train: makeTrainSpec('19165', 'Sabarmati Express', 'Mail_Express', 'DN', 560), stationCode: 'CPR', schedArrMin: 805, schedDepMin: 812, schedPlatform: 'PF-2', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 3, sectionRunMin: 36 }),
    buildScheduleEntry({ train: makeTrainSpec('11062', 'Pawan Express', 'Mail_Express', 'DN', 570), stationCode: 'CPR', schedArrMin: 1120, schedDepMin: 1126, schedPlatform: 'PF-2', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 1, sectionRunMin: 35 })
  );

  // === SIWAN JN (SV) (6 trains) — Nominal (Green) ===
  list.push(
    buildScheduleEntry({ train: makeTrainSpec('12554', 'Vaishali SF DN', 'Mail_Express', 'DN', 570), stationCode: 'SV', schedArrMin: 390, schedDepMin: 395, schedPlatform: 'PF-2', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 2, sectionRunMin: 34 }),
    buildScheduleEntry({ train: makeTrainSpec('15048', 'Purvanchal Express', 'Mail_Express', 'UP', 550), stationCode: 'SV', schedArrMin: 430, schedDepMin: 435, schedPlatform: 'PF-1', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 4, sectionRunMin: 36 }),
    buildScheduleEntry({ train: makeTrainSpec('G-4108', 'Cement Rake UP', 'Freight', 'UP', 680), stationCode: 'SV', schedArrMin: 452, schedDepMin: 460, schedPlatform: 'LOOP-UP', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 2, sectionRunMin: 58 }),
    buildScheduleEntry({ train: makeTrainSpec('55011', 'SV–CPR Passenger', 'Passenger_MEMU', 'UP', 300), stationCode: 'SV', schedArrMin: 515, schedDepMin: 520, schedPlatform: 'PF-1', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 0, sectionRunMin: 44 }),
    buildScheduleEntry({ train: makeTrainSpec('13020', 'Bagh Express DN', 'Mail_Express', 'DN', 560), stationCode: 'SV', schedArrMin: 640, schedDepMin: 645, schedPlatform: 'PF-2', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 3, sectionRunMin: 35 }),
    buildScheduleEntry({ train: makeTrainSpec('14674', 'Shaheed Express', 'Mail_Express', 'UP', 550), stationCode: 'SV', schedArrMin: 980, schedDepMin: 985, schedPlatform: 'PF-1', blockSectionId: 'BLK-SV-CPR', arrDelayMin: 1, sectionRunMin: 35 })
  );

  // === MUZAFFARPUR JN (MFP) (7 trains) — Caution (Amber) ===
  list.push(
    buildScheduleEntry({ train: makeTrainSpec('12557', 'Sapt Kranti SF', 'Mail_Express', 'DN', 570), stationCode: 'MFP', schedArrMin: 380, schedDepMin: 386, schedPlatform: 'PF-2', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 9, sectionRunMin: 34 }),
    buildScheduleEntry({ train: makeTrainSpec('19037', 'Avadh Express', 'Mail_Express', 'DN', 560), stationCode: 'MFP', schedArrMin: 420, schedDepMin: 426, schedPlatform: 'PF-2', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 10, sectionRunMin: 36, fogFlag: true }),
    buildScheduleEntry({ train: makeTrainSpec('G-4720', 'Fertilizer Rake DN', 'Freight', 'DN', 690), stationCode: 'MFP', schedArrMin: 442, schedDepMin: 450, schedPlatform: 'LOOP-DN', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 3, sectionRunMin: 53 }),
    buildScheduleEntry({ train: makeTrainSpec('15211', 'Jan Nayak Exp', 'Mail_Express', 'UP', 550), stationCode: 'MFP', schedArrMin: 495, schedDepMin: 500, schedPlatform: 'PF-1', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 2, sectionRunMin: 33 }),
    buildScheduleEntry({ train: makeTrainSpec('63291', 'MFP–HJP MEMU', 'Passenger_MEMU', 'DN', 310), stationCode: 'MFP', schedArrMin: 575, schedDepMin: 580, schedPlatform: 'PF-3', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 0, sectionRunMin: 40 }),
    buildScheduleEntry({ train: makeTrainSpec('20504', 'Dibrugarh Rajdhani', 'VandeBharat_Rajdhani', 'DN', 540), stationCode: 'MFP', schedArrMin: 710, schedDepMin: 714, schedPlatform: 'PF-2', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 1, sectionRunMin: 30 }),
    buildScheduleEntry({ train: makeTrainSpec('15549', 'Intercity Express', 'Mail_Express', 'UP', 520), stationCode: 'MFP', schedArrMin: 1180, schedDepMin: 1185, schedPlatform: 'PF-1', blockSectionId: 'BLK-HJP-MFP', arrDelayMin: 0, sectionRunMin: 34 })
  );

  return list;
}
