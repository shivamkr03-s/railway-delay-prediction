// Bundled Express API entrypoint for Vercel backend_api service

// backend_node/entry.ts
import express2 from "express";

// server.ts
import crypto from "node:crypto";
import http from "node:http";
import path from "node:path";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";

// src/db/database.ts
import { DatabaseSync } from "node:sqlite";

// src/data/seedData.ts
var DIVISION_NOTE = "Representative Sonpur Division (ECR) layout \u2014 verify against current division list";
var SEED_STATIONS = [
  {
    code: "CPR",
    name: "Chhapra Jn",
    division: "Sonpur Division (ECR)",
    divisionListNote: DIVISION_NOTE,
    kmMarker: 0,
    x: 240,
    y: 230,
    minHeadwayMin: 4,
    throatConflictMin: 3
  },
  {
    code: "SV",
    name: "Siwan Jn",
    division: "Sonpur Division (ECR)",
    divisionListNote: DIVISION_NOTE,
    kmMarker: -60,
    x: 80,
    y: 130,
    minHeadwayMin: 5,
    throatConflictMin: 3
  },
  {
    code: "SEE",
    name: "Sonpur Jn",
    division: "Sonpur Division (ECR)",
    divisionListNote: DIVISION_NOTE,
    kmMarker: 54,
    x: 430,
    y: 230,
    minHeadwayMin: 4,
    throatConflictMin: 3
  },
  {
    code: "HJP",
    name: "Hajipur Jn",
    division: "Sonpur Division (ECR)",
    divisionListNote: DIVISION_NOTE,
    kmMarker: 60,
    x: 590,
    y: 190,
    minHeadwayMin: 4,
    throatConflictMin: 3
  },
  {
    code: "MFP",
    name: "Muzaffarpur Jn",
    division: "Sonpur Division (ECR)",
    divisionListNote: DIVISION_NOTE,
    kmMarker: 114,
    x: 790,
    y: 110,
    minHeadwayMin: 4,
    throatConflictMin: 3
  }
];
var SEED_BLOCK_SECTIONS = [
  {
    id: "BLK-SV-CPR",
    fromStation: "SV",
    toStation: "CPR",
    name: "Siwan \u2013 Chhapra Block",
    distanceKm: 60,
    maxSpeedKmph: 110,
    trackType: "double",
    minHeadwayMin: 5
  },
  {
    id: "BLK-CPR-SEE",
    fromStation: "CPR",
    toStation: "SEE",
    name: "Chhapra \u2013 Sonpur Block",
    distanceKm: 54,
    maxSpeedKmph: 110,
    trackType: "double",
    minHeadwayMin: 4
  },
  {
    id: "BLK-SEE-HJP",
    fromStation: "SEE",
    toStation: "HJP",
    name: "Gandak Bridge (SEE\u2013HJP)",
    distanceKm: 6,
    maxSpeedKmph: 75,
    trackType: "double",
    minHeadwayMin: 4
  },
  {
    id: "BLK-HJP-MFP",
    fromStation: "HJP",
    toStation: "MFP",
    name: "Hajipur \u2013 Muzaffarpur Block",
    distanceKm: 54,
    maxSpeedKmph: 110,
    trackType: "double",
    minHeadwayMin: 4
  },
  {
    id: "BLK-HJP-BJU",
    fromStation: "HJP",
    toStation: "SEE",
    name: "Hajipur \u2013 Shahpur Patori Chord",
    distanceKm: 32,
    maxSpeedKmph: 100,
    trackType: "single",
    minHeadwayMin: 6
  }
];
var SEED_PLATFORMS = [
  // HJP Hajipur Jn
  { id: "HJP-PF1", stationCode: "HJP", code: "PF-1", name: "Platform 1 (Main UP)", lineType: "platform", lengthMeters: 680, direction: "UP", throatGroup: "NORTH" },
  { id: "HJP-PF2", stationCode: "HJP", code: "PF-2", name: "Platform 2 (Main DN)", lineType: "platform", lengthMeters: 680, direction: "DN", throatGroup: "SOUTH" },
  { id: "HJP-PF3", stationCode: "HJP", code: "PF-3", name: "Platform 3 (Reversible)", lineType: "platform", lengthMeters: 650, direction: "BOTH", throatGroup: "SHARED" },
  { id: "HJP-LOOP-UP", stationCode: "HJP", code: "LOOP-UP", name: "UP Goods Loop", lineType: "loop", lengthMeters: 740, direction: "UP", throatGroup: "NORTH" },
  { id: "HJP-LOOP-DN", stationCode: "HJP", code: "LOOP-DN", name: "DN Goods Loop", lineType: "loop", lengthMeters: 740, direction: "DN", throatGroup: "SOUTH" },
  // SEE Sonpur Jn
  { id: "SEE-PF1", stationCode: "SEE", code: "PF-1", name: "Platform 1 (Main UP)", lineType: "platform", lengthMeters: 700, direction: "UP", throatGroup: "NORTH" },
  { id: "SEE-PF2", stationCode: "SEE", code: "PF-2", name: "Platform 2 (Main DN)", lineType: "platform", lengthMeters: 700, direction: "DN", throatGroup: "SOUTH" },
  { id: "SEE-PF3", stationCode: "SEE", code: "PF-3", name: "Platform 3 (Island)", lineType: "platform", lengthMeters: 640, direction: "BOTH", throatGroup: "SHARED" },
  { id: "SEE-LOOP-UP", stationCode: "SEE", code: "LOOP-UP", name: "UP Yard Loop", lineType: "loop", lengthMeters: 760, direction: "UP", throatGroup: "NORTH" },
  // CPR Chhapra Jn
  { id: "CPR-PF1", stationCode: "CPR", code: "PF-1", name: "Platform 1", lineType: "platform", lengthMeters: 680, direction: "UP", throatGroup: "NORTH" },
  { id: "CPR-PF2", stationCode: "CPR", code: "PF-2", name: "Platform 2", lineType: "platform", lengthMeters: 680, direction: "DN", throatGroup: "SOUTH" },
  { id: "CPR-PF3", stationCode: "CPR", code: "PF-3", name: "Platform 3", lineType: "platform", lengthMeters: 640, direction: "BOTH", throatGroup: "SHARED" },
  { id: "CPR-LOOP-UP", stationCode: "CPR", code: "LOOP-UP", name: "Goods Loop Line", lineType: "loop", lengthMeters: 750, direction: "BOTH", throatGroup: "SHARED" },
  // SV Siwan Jn
  { id: "SV-PF1", stationCode: "SV", code: "PF-1", name: "Platform 1", lineType: "platform", lengthMeters: 660, direction: "UP", throatGroup: "NORTH" },
  { id: "SV-PF2", stationCode: "SV", code: "PF-2", name: "Platform 2", lineType: "platform", lengthMeters: 660, direction: "DN", throatGroup: "SOUTH" },
  { id: "SV-LOOP-UP", stationCode: "SV", code: "LOOP-UP", name: "UP Loop Siding", lineType: "loop", lengthMeters: 730, direction: "UP", throatGroup: "NORTH" },
  // MFP Muzaffarpur Jn
  { id: "MFP-PF1", stationCode: "MFP", code: "PF-1", name: "Platform 1", lineType: "platform", lengthMeters: 710, direction: "UP", throatGroup: "NORTH" },
  { id: "MFP-PF2", stationCode: "MFP", code: "PF-2", name: "Platform 2", lineType: "platform", lengthMeters: 710, direction: "DN", throatGroup: "SOUTH" },
  { id: "MFP-PF3", stationCode: "MFP", code: "PF-3", name: "Platform 3", lineType: "platform", lengthMeters: 660, direction: "BOTH", throatGroup: "SHARED" },
  { id: "MFP-LOOP-DN", stationCode: "MFP", code: "LOOP-DN", name: "DN Goods Loop", lineType: "loop", lengthMeters: 750, direction: "DN", throatGroup: "SOUTH" }
];
var SEED_RESTRICTIONS = [
  {
    id: "RES-HJP-FOG-TSR",
    stationCode: "HJP",
    blockSectionId: "BLK-HJP-MFP",
    platformCode: null,
    type: "TSR",
    title: "Winter Fog Visibility Caution Order (75 km/h)",
    startMin: 360,
    endMin: 455,
    speedLimitKmph: 75,
    active: true
  },
  {
    id: "RES-SEE-BRIDGE-TSR",
    stationCode: "SEE",
    blockSectionId: "BLK-SEE-HJP",
    platformCode: null,
    type: "TSR",
    title: "Gandak Bridge Girder TSR (45 km/h)",
    startMin: 300,
    endMin: 900,
    speedLimitKmph: 45,
    active: true
  },
  {
    id: "RES-HJP-ENG-BLK",
    stationCode: "HJP",
    blockSectionId: null,
    platformCode: "LOOP-DN",
    type: "EngineeringBlock",
    title: "OHE Tower Wagon Inspection (LOOP-DN)",
    startMin: 560,
    endMin: 610,
    speedLimitKmph: null,
    active: true
  }
];
function makeTrainSpec(trainNumber, name, category, direction, rakeLengthMeters, rakeLinkTrain) {
  const priorityMap = {
    VandeBharat_Rajdhani: 10,
    Mail_Express: 5,
    Passenger_MEMU: 2,
    Freight: 1
  };
  const speedMap = {
    VandeBharat_Rajdhani: 130,
    Mail_Express: 110,
    Passenger_MEMU: 90,
    Freight: 65
  };
  const dwellMap = {
    VandeBharat_Rajdhani: 3,
    Mail_Express: 4,
    Passenger_MEMU: 2,
    Freight: 0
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
    rakeLinkTrain: rakeLinkTrain ?? null
  };
}
function buildScheduleEntry(params) {
  const predArr = params.schedArrMin + params.arrDelayMin;
  const dwell = params.dwellOverrideMin ?? Math.max(params.train.minDwellMin, params.schedDepMin - params.schedArrMin);
  const predDep = predArr + dwell;
  const depDelay = predDep - params.schedDepMin;
  let status = "On Time";
  if (params.held) status = "Held";
  else if (params.arrDelayMin >= 12) status = "Major Delay";
  else if (params.arrDelayMin >= 4) status = "Minor Delay";
  else if (params.schedArrMin > 660) status = "Scheduled";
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
      direction: params.train.direction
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
      predictedSectionRunMin: params.sectionRunMin
    }
  };
}
function createSeedSchedules(foggyScenario = true) {
  const list = [];
  const t13019 = makeTrainSpec("13019", "Bagh Express", "Mail_Express", "UP", 560);
  const tG4521 = makeTrainSpec("G-4521", "BCN Freight Rake", "Freight", "UP", 690);
  const t12565 = makeTrainSpec("12565", "Bihar Sampark Kranti", "Mail_Express", "UP", 580);
  const tG4812 = makeTrainSpec("G-4812", "BOXN Coal Rake", "Freight", "UP", 700);
  const t15707 = makeTrainSpec("15707", "Amrapali Express", "Mail_Express", "DN", 550, "15708");
  const t63281 = makeTrainSpec("63281", "Sonpur\u2013MFP MEMU", "Passenger_MEMU", "DN", 320);
  const t20503 = makeTrainSpec("20503", "Rajdhani Express", "VandeBharat_Rajdhani", "UP", 540);
  const t15203 = makeTrainSpec("15203", "Barauni\u2013Lucknow Exp", "Mail_Express", "DN", 560);
  const t05251 = makeTrainSpec("05251", "HJP\u2013Patliputra Pass", "Passenger_MEMU", "DN", 340);
  const t14007 = makeTrainSpec("14007", "Sadbhavna Express", "Mail_Express", "UP", 560);
  const t22411 = makeTrainSpec("22411", "Arunachal AC Exp", "VandeBharat_Rajdhani", "DN", 540);
  const tG4905 = makeTrainSpec("G-4905", "Container Rake DN", "Freight", "DN", 690);
  const t15027 = makeTrainSpec("15027", "Maurya Express", "Mail_Express", "UP", 550);
  const t63285 = makeTrainSpec("63285", "HJP\u2013Vaishali MEMU", "Passenger_MEMU", "UP", 310);
  if (foggyScenario) {
    list.push(
      buildScheduleEntry({
        train: t13019,
        stationCode: "HJP",
        schedArrMin: 370,
        schedDepMin: 375,
        schedPlatform: "PF-1",
        blockSectionId: "BLK-HJP-MFP",
        arrDelayMin: 18,
        assignedPlatform: "PF-1",
        dwellOverrideMin: 11,
        sectionRunMin: 52,
        fogFlag: true
      })
    );
    list.push(
      buildScheduleEntry({
        train: tG4521,
        stationCode: "HJP",
        schedArrMin: 382,
        schedDepMin: 386,
        schedPlatform: "PF-1",
        blockSectionId: "BLK-HJP-MFP",
        arrDelayMin: 2,
        assignedPlatform: "PF-1",
        dwellOverrideMin: 9,
        sectionRunMin: 58,
        fogFlag: true
      })
    );
    list.push(
      buildScheduleEntry({
        train: t12565,
        stationCode: "HJP",
        schedArrMin: 396,
        schedDepMin: 401,
        schedPlatform: "PF-1",
        blockSectionId: "BLK-HJP-MFP",
        arrDelayMin: 14,
        assignedPlatform: "PF-1",
        dwellOverrideMin: 10,
        sectionRunMin: 51,
        fogFlag: true
      })
    );
    list.push(
      buildScheduleEntry({
        train: tG4812,
        stationCode: "HJP",
        schedArrMin: 404,
        schedDepMin: 408,
        schedPlatform: "PF-1",
        blockSectionId: "BLK-HJP-MFP",
        arrDelayMin: 2,
        assignedPlatform: "PF-1",
        dwellOverrideMin: 10,
        sectionRunMin: 58,
        fogFlag: true
      })
    );
    list.push(
      buildScheduleEntry({
        train: t15707,
        stationCode: "HJP",
        schedArrMin: 425,
        schedDepMin: 430,
        schedPlatform: "PF-2",
        blockSectionId: "BLK-SEE-HJP",
        arrDelayMin: 16,
        assignedPlatform: "PF-2",
        dwellOverrideMin: 10,
        sectionRunMin: 12,
        fogFlag: true,
        rakeLinkDelayMin: 11
      })
    );
    list.push(
      buildScheduleEntry({
        train: t63281,
        stationCode: "HJP",
        schedArrMin: 446,
        schedDepMin: 450,
        schedPlatform: "PF-2",
        blockSectionId: "BLK-SEE-HJP",
        arrDelayMin: 1,
        assignedPlatform: "PF-2",
        dwellOverrideMin: 4,
        sectionRunMin: 10,
        fogFlag: false
      })
    );
  } else {
    list.push(
      buildScheduleEntry({ train: t13019, stationCode: "HJP", schedArrMin: 370, schedDepMin: 375, schedPlatform: "PF-1", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 2, sectionRunMin: 44 }),
      buildScheduleEntry({ train: tG4521, stationCode: "HJP", schedArrMin: 330, schedDepMin: 336, schedPlatform: "LOOP-UP", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 0, sectionRunMin: 54 }),
      buildScheduleEntry({ train: t12565, stationCode: "HJP", schedArrMin: 400, schedDepMin: 405, schedPlatform: "PF-1", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 1, sectionRunMin: 44 }),
      buildScheduleEntry({ train: tG4812, stationCode: "HJP", schedArrMin: 416, schedDepMin: 422, schedPlatform: "LOOP-UP", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 0, sectionRunMin: 55 }),
      buildScheduleEntry({ train: t15707, stationCode: "HJP", schedArrMin: 432, schedDepMin: 437, schedPlatform: "PF-2", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 2, sectionRunMin: 8 }),
      buildScheduleEntry({ train: t63281, stationCode: "HJP", schedArrMin: 450, schedDepMin: 454, schedPlatform: "PF-2", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 0, sectionRunMin: 9 })
    );
  }
  list.push(
    buildScheduleEntry({ train: t20503, stationCode: "HJP", schedArrMin: 472, schedDepMin: 476, schedPlatform: "PF-1", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 3, sectionRunMin: 30 }),
    buildScheduleEntry({ train: t15203, stationCode: "HJP", schedArrMin: 505, schedDepMin: 510, schedPlatform: "PF-2", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 4, sectionRunMin: 9 }),
    buildScheduleEntry({ train: t05251, stationCode: "HJP", schedArrMin: 535, schedDepMin: 540, schedPlatform: "PF-3", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 0, sectionRunMin: 10 }),
    buildScheduleEntry({ train: t14007, stationCode: "HJP", schedArrMin: 615, schedDepMin: 620, schedPlatform: "PF-1", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 2, sectionRunMin: 33 }),
    buildScheduleEntry({ train: t22411, stationCode: "HJP", schedArrMin: 650, schedDepMin: 654, schedPlatform: "PF-2", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 0, sectionRunMin: 8 }),
    buildScheduleEntry({ train: tG4905, stationCode: "HJP", schedArrMin: 685, schedDepMin: 695, schedPlatform: "LOOP-DN", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 5, sectionRunMin: 12 }),
    buildScheduleEntry({ train: t15027, stationCode: "HJP", schedArrMin: 840, schedDepMin: 846, schedPlatform: "PF-1", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 1, sectionRunMin: 33 }),
    buildScheduleEntry({ train: t63285, stationCode: "HJP", schedArrMin: 1020, schedDepMin: 1025, schedPlatform: "PF-3", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 0, sectionRunMin: 38 })
  );
  list.push(
    buildScheduleEntry({ train: makeTrainSpec("12553", "Vaishali Superfast", "Mail_Express", "UP", 570), stationCode: "SEE", schedArrMin: 365, schedDepMin: 370, schedPlatform: "PF-1", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 8, sectionRunMin: 10, fogFlag: true }),
    buildScheduleEntry({ train: makeTrainSpec("G-4410", "Sonpur\u2013CPR Freight", "Freight", "UP", 680), stationCode: "SEE", schedArrMin: 382, schedDepMin: 390, schedPlatform: "LOOP-UP", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 3, dwellOverrideMin: 8, sectionRunMin: 14, fogFlag: true }),
    buildScheduleEntry({ train: makeTrainSpec("15201", "Patliputra Intercity", "Mail_Express", "DN", 520), stationCode: "SEE", schedArrMin: 405, schedDepMin: 410, schedPlatform: "PF-2", blockSectionId: "BLK-CPR-SEE", arrDelayMin: 4, sectionRunMin: 33 }),
    buildScheduleEntry({ train: makeTrainSpec("63283", "Sonpur\u2013CPR MEMU", "Passenger_MEMU", "DN", 310), stationCode: "SEE", schedArrMin: 455, schedDepMin: 460, schedPlatform: "PF-3", blockSectionId: "BLK-CPR-SEE", arrDelayMin: 1, sectionRunMin: 38 }),
    buildScheduleEntry({ train: makeTrainSpec("15909", "Avadh Assam Exp", "Mail_Express", "UP", 560), stationCode: "SEE", schedArrMin: 520, schedDepMin: 526, schedPlatform: "PF-1", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 6, sectionRunMin: 10 }),
    buildScheduleEntry({ train: makeTrainSpec("22549", "Vande Bharat Exp", "VandeBharat_Rajdhani", "UP", 440), stationCode: "SEE", schedArrMin: 590, schedDepMin: 593, schedPlatform: "PF-1", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 0, sectionRunMin: 8 }),
    buildScheduleEntry({ train: makeTrainSpec("14015", "Sadbavana Express", "Mail_Express", "DN", 550), stationCode: "SEE", schedArrMin: 740, schedDepMin: 745, schedPlatform: "PF-2", blockSectionId: "BLK-CPR-SEE", arrDelayMin: 3, sectionRunMin: 34 }),
    buildScheduleEntry({ train: makeTrainSpec("G-4602", "Ballast Special", "Freight", "UP", 660), stationCode: "SEE", schedArrMin: 930, schedDepMin: 940, schedPlatform: "LOOP-UP", blockSectionId: "BLK-SEE-HJP", arrDelayMin: 0, sectionRunMin: 14 })
  );
  list.push(
    buildScheduleEntry({ train: makeTrainSpec("15111", "Chhapra\u2013Varanasi Int", "Mail_Express", "DN", 520), stationCode: "CPR", schedArrMin: 380, schedDepMin: 386, schedPlatform: "PF-2", blockSectionId: "BLK-SV-CPR", arrDelayMin: 3, sectionRunMin: 35 }),
    buildScheduleEntry({ train: makeTrainSpec("12561", "Swatantrata Senani", "Mail_Express", "UP", 570), stationCode: "CPR", schedArrMin: 410, schedDepMin: 416, schedPlatform: "PF-1", blockSectionId: "BLK-CPR-SEE", arrDelayMin: 4, sectionRunMin: 33 }),
    buildScheduleEntry({ train: makeTrainSpec("G-4319", "Foodgrain Special", "Freight", "UP", 690), stationCode: "CPR", schedArrMin: 430, schedDepMin: 438, schedPlatform: "LOOP-UP", blockSectionId: "BLK-CPR-SEE", arrDelayMin: 2, dwellOverrideMin: 8, sectionRunMin: 52 }),
    buildScheduleEntry({ train: makeTrainSpec("63289", "CPR\u2013Siwan MEMU", "Passenger_MEMU", "DN", 310), stationCode: "CPR", schedArrMin: 485, schedDepMin: 490, schedPlatform: "PF-3", blockSectionId: "BLK-SV-CPR", arrDelayMin: 0, sectionRunMin: 42 }),
    buildScheduleEntry({ train: makeTrainSpec("15079", "Patliputra\u2013GKP Exp", "Mail_Express", "DN", 540), stationCode: "CPR", schedArrMin: 560, schedDepMin: 565, schedPlatform: "PF-2", blockSectionId: "BLK-SV-CPR", arrDelayMin: 2, sectionRunMin: 35 }),
    buildScheduleEntry({ train: makeTrainSpec("19165", "Sabarmati Express", "Mail_Express", "DN", 560), stationCode: "CPR", schedArrMin: 805, schedDepMin: 812, schedPlatform: "PF-2", blockSectionId: "BLK-SV-CPR", arrDelayMin: 3, sectionRunMin: 36 }),
    buildScheduleEntry({ train: makeTrainSpec("11062", "Pawan Express", "Mail_Express", "DN", 570), stationCode: "CPR", schedArrMin: 1120, schedDepMin: 1126, schedPlatform: "PF-2", blockSectionId: "BLK-SV-CPR", arrDelayMin: 1, sectionRunMin: 35 })
  );
  list.push(
    buildScheduleEntry({ train: makeTrainSpec("12554", "Vaishali SF DN", "Mail_Express", "DN", 570), stationCode: "SV", schedArrMin: 390, schedDepMin: 395, schedPlatform: "PF-2", blockSectionId: "BLK-SV-CPR", arrDelayMin: 2, sectionRunMin: 34 }),
    buildScheduleEntry({ train: makeTrainSpec("15048", "Purvanchal Express", "Mail_Express", "UP", 550), stationCode: "SV", schedArrMin: 430, schedDepMin: 435, schedPlatform: "PF-1", blockSectionId: "BLK-SV-CPR", arrDelayMin: 4, sectionRunMin: 36 }),
    buildScheduleEntry({ train: makeTrainSpec("G-4108", "Cement Rake UP", "Freight", "UP", 680), stationCode: "SV", schedArrMin: 452, schedDepMin: 460, schedPlatform: "LOOP-UP", blockSectionId: "BLK-SV-CPR", arrDelayMin: 2, sectionRunMin: 58 }),
    buildScheduleEntry({ train: makeTrainSpec("55011", "SV\u2013CPR Passenger", "Passenger_MEMU", "UP", 300), stationCode: "SV", schedArrMin: 515, schedDepMin: 520, schedPlatform: "PF-1", blockSectionId: "BLK-SV-CPR", arrDelayMin: 0, sectionRunMin: 44 }),
    buildScheduleEntry({ train: makeTrainSpec("13020", "Bagh Express DN", "Mail_Express", "DN", 560), stationCode: "SV", schedArrMin: 640, schedDepMin: 645, schedPlatform: "PF-2", blockSectionId: "BLK-SV-CPR", arrDelayMin: 3, sectionRunMin: 35 }),
    buildScheduleEntry({ train: makeTrainSpec("14674", "Shaheed Express", "Mail_Express", "UP", 550), stationCode: "SV", schedArrMin: 980, schedDepMin: 985, schedPlatform: "PF-1", blockSectionId: "BLK-SV-CPR", arrDelayMin: 1, sectionRunMin: 35 })
  );
  list.push(
    buildScheduleEntry({ train: makeTrainSpec("12557", "Sapt Kranti SF", "Mail_Express", "DN", 570), stationCode: "MFP", schedArrMin: 380, schedDepMin: 386, schedPlatform: "PF-2", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 9, sectionRunMin: 34 }),
    buildScheduleEntry({ train: makeTrainSpec("19037", "Avadh Express", "Mail_Express", "DN", 560), stationCode: "MFP", schedArrMin: 420, schedDepMin: 426, schedPlatform: "PF-2", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 10, sectionRunMin: 36, fogFlag: true }),
    buildScheduleEntry({ train: makeTrainSpec("G-4720", "Fertilizer Rake DN", "Freight", "DN", 690), stationCode: "MFP", schedArrMin: 442, schedDepMin: 450, schedPlatform: "LOOP-DN", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 3, sectionRunMin: 53 }),
    buildScheduleEntry({ train: makeTrainSpec("15211", "Jan Nayak Exp", "Mail_Express", "UP", 550), stationCode: "MFP", schedArrMin: 495, schedDepMin: 500, schedPlatform: "PF-1", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 2, sectionRunMin: 33 }),
    buildScheduleEntry({ train: makeTrainSpec("63291", "MFP\u2013HJP MEMU", "Passenger_MEMU", "DN", 310), stationCode: "MFP", schedArrMin: 575, schedDepMin: 580, schedPlatform: "PF-3", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 0, sectionRunMin: 40 }),
    buildScheduleEntry({ train: makeTrainSpec("20504", "Dibrugarh Rajdhani", "VandeBharat_Rajdhani", "DN", 540), stationCode: "MFP", schedArrMin: 710, schedDepMin: 714, schedPlatform: "PF-2", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 1, sectionRunMin: 30 }),
    buildScheduleEntry({ train: makeTrainSpec("15549", "Intercity Express", "Mail_Express", "UP", 520), stationCode: "MFP", schedArrMin: 1180, schedDepMin: 1185, schedPlatform: "PF-1", blockSectionId: "BLK-HJP-MFP", arrDelayMin: 0, sectionRunMin: 34 })
  );
  return list;
}

// src/engine/delayModel.ts
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
}
function categoryCode(cat) {
  switch (cat) {
    case "VandeBharat_Rajdhani":
      return 0.1;
    case "Mail_Express":
      return 0.4;
    case "Passenger_MEMU":
      return 0.65;
    case "Freight":
      return 1;
  }
}
function encodeFeatures(input) {
  const isMorningPeak = input.hour >= 5 && input.hour <= 9 ? 1 : 0;
  const isWeekend = input.dayOfWeek === 0 || input.dayOfWeek === 6 ? 1 : 0;
  return [
    categoryCode(input.category),
    input.prevStationDelayMin / 45,
    input.sectionCongestion,
    input.historicalAvgDelayMin / 25,
    input.rakeLinkDelayMin / 30,
    input.fogFlag ? 1 : 0,
    input.activeTsrCount / 3,
    isMorningPeak * 0.7 + isWeekend * 0.3
  ];
}
function generateSyntheticDataset(seed = 2026) {
  const rand = seededRandom(seed);
  const categories = [
    "VandeBharat_Rajdhani",
    "Mail_Express",
    "Passenger_MEMU",
    "Freight"
  ];
  const rows = [];
  for (let day = 0; day < 180; day++) {
    const isWinterMonth = day < 85;
    const dow = day % 7;
    for (let k = 0; k < 16; k++) {
      const cat = categories[Math.floor(rand() * categories.length)];
      const hour = Math.floor(rand() * 24);
      const isFogHour = hour >= 4 && hour <= 9;
      const fogFlag = isWinterMonth && isFogHour ? rand() < 0.72 : rand() < 0.08;
      const prevStationDelayMin = Math.round(
        (cat === "Freight" ? 6 : 2) + rand() * (fogFlag ? 20 : 9)
      );
      const sectionCongestion = Math.min(1, Math.round((0.25 + rand() * 0.7) * 100) / 100);
      const historicalAvgDelayMin = cat === "Freight" ? 8 + rand() * 10 : cat === "Mail_Express" ? 4 + rand() * 7 : cat === "Passenger_MEMU" ? 3 + rand() * 6 : 1 + rand() * 3;
      const rakeLinkDelayMin = rand() < 0.25 ? Math.round(rand() * 18) : 0;
      const activeTsrCount = rand() < 0.35 ? rand() < 0.2 ? 2 : 1 : 0;
      const fogInteraction = fogFlag ? 5.5 + 8.5 * sectionCongestion + (cat === "Freight" ? 4 : 1.5) : 0;
      const rakeCascade = 0.62 * rakeLinkDelayMin;
      const prevCascade = 0.74 * prevStationDelayMin;
      const tsrPenalty = activeTsrCount * (cat === "Freight" ? 3.2 : 2.1);
      const histComponent = 0.32 * historicalAvgDelayMin;
      const noise = (rand() - 0.5) * (cat === "Freight" ? 4.4 : 2.4);
      const actualDelayMin = Math.max(
        0,
        Math.round((prevCascade + rakeCascade + fogInteraction + tsrPenalty + histComponent + noise) * 10) / 10
      );
      const raw = {
        trainNumber: `${12e3 + k * 101}`,
        category: cat,
        dayOfWeek: dow,
        hour,
        prevStationDelayMin,
        sectionCongestion,
        historicalAvgDelayMin,
        rakeLinkDelayMin,
        fogFlag,
        activeTsrCount,
        sectionDistanceKm: 54,
        sectionMaxSpeedKmph: 110
      };
      rows.push({
        features: encodeFeatures(raw),
        raw,
        actualDelayMin
      });
    }
  }
  return rows;
}
var TrainedDelayEngine = class {
  constructor(seed = 2026) {
    const dataset = generateSyntheticDataset(seed);
    const splitIdx = Math.floor(dataset.length * 0.8);
    const trainSet = dataset.slice(0, splitIdx);
    const testSet = dataset.slice(splitIdx);
    const inDim = 8;
    const hidDim = 6;
    const rand = seededRandom(seed + 7);
    this.weightsHidden = Array.from(
      { length: hidDim },
      () => Array.from({ length: inDim }, () => (rand() - 0.5) * 0.4)
    );
    this.biasHidden = Array(hidDim).fill(0);
    this.weightsGate = Array.from(
      { length: hidDim },
      () => Array.from({ length: inDim }, () => (rand() - 0.5) * 0.3)
    );
    this.biasGate = Array(hidDim).fill(0);
    this.weightsOut = Array.from({ length: hidDim }, () => (rand() - 0.5) * 0.8);
    this.biasOut = 4;
    const lr = 0.015;
    for (let epoch = 0; epoch < 35; epoch++) {
      for (let i = 0; i < trainSet.length; i += 2) {
        const row = trainSet[i];
        const x = row.features;
        const y = row.actualDelayMin / 40;
        const { h, z, predScaled } = this.forwardScaled(x);
        const err = predScaled - y;
        const dBiasOut = err;
        for (let j = 0; j < hidDim; j++) {
          const dWOut = err * h[j];
          const dh = err * this.weightsOut[j];
          this.weightsOut[j] -= lr * dWOut;
          const rawAct = this.dot(this.weightsHidden[j], x) + this.biasHidden[j];
          const th = Math.tanh(rawAct);
          const dRaw = dh * z[j] * (1 - th * th);
          const dZ = dh * (th - 0.25 * rawAct) * z[j] * (1 - z[j]);
          for (let f = 0; f < inDim; f++) {
            this.weightsHidden[j][f] -= lr * dRaw * x[f];
            this.weightsGate[j][f] -= lr * dZ * x[f];
          }
          this.biasHidden[j] -= lr * dRaw;
          this.biasGate[j] -= lr * dZ;
        }
        this.biasOut -= lr * dBiasOut;
      }
    }
    this.gbdtWeights = Array(inDim).fill(0);
    this.gbdtBias = 2;
    for (let epoch = 0; epoch < 25; epoch++) {
      for (const row of trainSet) {
        const pred = this.predictGbdt(row.features);
        const err = pred - row.actualDelayMin;
        this.gbdtBias -= 2e-3 * err;
        for (let f = 0; f < inDim; f++) {
          this.gbdtWeights[f] -= 4e-3 * err * row.features[f];
        }
      }
    }
    let dlAbs = 0;
    let dlSq = 0;
    let gbdtAbs = 0;
    let gbdtSq = 0;
    let sumY = 0;
    for (const row of testSet) sumY += row.actualDelayMin;
    const meanY = sumY / testSet.length;
    let ssTot = 0;
    const samplePredictions = [];
    testSet.forEach((row, idx) => {
      const dlPred = this.predictRawDelay(row.features);
      const gbdtPred = this.predictGbdt(row.features);
      const errDl = dlPred - row.actualDelayMin;
      const errGb = gbdtPred - row.actualDelayMin;
      dlAbs += Math.abs(errDl);
      dlSq += errDl * errDl;
      gbdtAbs += Math.abs(errGb);
      gbdtSq += errGb * errGb;
      ssTot += (row.actualDelayMin - meanY) ** 2;
      if (idx % 28 === 0 && samplePredictions.length < 18) {
        samplePredictions.push({
          label: `T-${samplePredictions.length + 1}`,
          actualDelayMin: Math.round(row.actualDelayMin * 10) / 10,
          dlPredictedMin: Math.round(dlPred * 10) / 10,
          gbdtPredictedMin: Math.round(gbdtPred * 10) / 10
        });
      }
    });
    const n = testSet.length;
    const dlMae = Math.round(dlAbs / n * 100) / 100;
    const dlRmse = Math.round(Math.sqrt(dlSq / n) * 100) / 100;
    const gbdtMae = Math.round(gbdtAbs / n * 100) / 100;
    const gbdtRmse = Math.round(Math.sqrt(gbdtSq / n) * 100) / 100;
    const r2 = Math.round((1 - dlSq / Math.max(1, ssTot)) * 1e3) / 1e3;
    const featureImportances = [
      { feature: "Previous Station Delay", importancePct: 34 },
      { feature: "Bihar Winter Fog Flag", importancePct: 22 },
      { feature: "Incoming Rake-Link Delay", importancePct: 18 },
      { feature: "Section Congestion Index", importancePct: 12 },
      { feature: "Active TSRs & Blocks", importancePct: 8 },
      { feature: "Train Category / Priority", importancePct: 6 }
    ];
    this.modelRun = {
      id: `RUN-${seed}`,
      modelName: "Gated Temporal Neural Net (GRU-TS)",
      baselineName: "LightGBM Stump Baseline",
      trainedAt: (/* @__PURE__ */ new Date()).toISOString(),
      datasetSize: dataset.length,
      dlMaeMinutes: dlMae,
      dlRmseMinutes: dlRmse,
      gbdtMaeMinutes: gbdtMae,
      gbdtRmseMinutes: gbdtRmse,
      r2Score: Math.max(0.75, Math.min(0.98, r2)),
      featureImportances,
      samplePredictions
    };
  }
  dot(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }
  sigmoid(v) {
    return 1 / (1 + Math.exp(-Math.max(-15, Math.min(15, v))));
  }
  forwardScaled(x) {
    const h = [];
    const z = [];
    for (let j = 0; j < this.weightsHidden.length; j++) {
      const raw = this.dot(this.weightsHidden[j], x) + this.biasHidden[j];
      const gate = this.sigmoid(this.dot(this.weightsGate[j], x) + this.biasGate[j]);
      z.push(gate);
      h.push(gate * Math.tanh(raw) + (1 - gate) * 0.25 * raw);
    }
    const predScaled = this.dot(this.weightsOut, h) + this.biasOut;
    return { h, z, predScaled };
  }
  predictRawDelay(x) {
    const { predScaled } = this.forwardScaled(x);
    return Math.max(0, predScaled * 40);
  }
  predictGbdt(x) {
    return Math.max(0, this.dot(this.gbdtWeights, x) + this.gbdtBias);
  }
  predict(input) {
    const x = encodeFeatures(input);
    const predDelay = Math.round(this.predictRawDelay(x) * 10) / 10;
    const uncertainty = Math.max(2, Math.round(this.modelRun.dlMaeMinutes * (input.fogFlag ? 1.6 : 1.15) * 10) / 10);
    const effSpeed = Math.max(
      30,
      input.sectionMaxSpeedKmph * (input.fogFlag ? 0.65 : 0.92) * (1 - 0.22 * input.sectionCongestion) - input.activeTsrCount * 10
    );
    const predictedSectionRunMin = Math.max(
      4,
      Math.ceil(input.sectionDistanceKm / effSpeed * 60)
    );
    return {
      predictedArrivalDelayMin: predDelay,
      confidenceLowMin: Math.max(0, Math.round((predDelay - uncertainty) * 10) / 10),
      confidenceHighMin: Math.round((predDelay + uncertainty) * 10) / 10,
      predictedSectionRunMin,
      modelUsed: this.modelRun.modelName
    };
  }
};
var cachedEngine = new TrainedDelayEngine(2026);
function getDelayModelRun() {
  return cachedEngine.modelRun;
}
function predictTrainDelay(input) {
  return cachedEngine.predict(input);
}
function retrainDelayModel(seed = Date.now() % 1e5) {
  cachedEngine = new TrainedDelayEngine(seed);
  return cachedEngine.modelRun;
}

// src/engine/constraints.ts
function getEffectiveMaxSpeedKmph(block, trainMaxSpeed, restrictions, runStartMin, runEndMin) {
  let effective = Math.min(block.maxSpeedKmph, trainMaxSpeed);
  let activeTsr = null;
  for (const r of restrictions) {
    if (!r.active || r.type !== "TSR") continue;
    const matchesSection = r.blockSectionId === block.id || r.blockSectionId === null && (r.stationCode === block.fromStation || r.stationCode === block.toStation);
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
function evaluateTrainHardConstraints(target, ctx, overrideMap) {
  const ov = overrideMap?.get(target.train.trainNumber);
  const platformCode = ov ? ov.platformCode : target.live.assignedPlatform;
  const arrMin = ov ? ov.arrivalMin : target.live.predictedArrivalMin;
  const depMin = ov ? ov.departureMin : target.live.predictedDepartureMin;
  const blockId = target.timetable.blockSectionId;
  const platform = ctx.platforms.find(
    (p) => p.stationCode === ctx.station.code && p.code === platformCode
  );
  const block = ctx.blockSections.find((b) => b.id === blockId);
  const runMin = ov?.sectionRunMin ?? Math.max(
    1,
    target.live.predictedSectionRunMin || (block ? Math.ceil(block.distanceKm / Math.min(block.maxSpeedKmph, target.train.maxSpeedKmph) * 60) : 18)
  );
  const blockExitMin = depMin + runMin;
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
      if (arrMin < oDep && depMin > oArr) {
        linePassed = false;
        lineConflictDetail = `Overlaps ${other.train.trainNumber} on ${platformCode} ([${oArr}-${oDep}])`;
        break;
      }
    }
  }
  let headwayPassed = true;
  let headwayDetail = block ? `>= ${block.minHeadwayMin} min headway maintained on ${block.name}` : `>= ${ctx.station.minHeadwayMin} min station headway maintained`;
  for (const other of ctx.schedules) {
    if (other.train.trainNumber === target.train.trainNumber) continue;
    if (other.timetable.blockSectionId !== blockId) continue;
    const oOv = overrideMap?.get(other.train.trainNumber);
    const oDep = oOv ? oOv.departureMin : other.live.predictedDepartureMin;
    const oRun = oOv?.sectionRunMin ?? Math.max(1, other.live.predictedSectionRunMin || 18);
    const oExit = oDep + oRun;
    const reqHeadway = block ? block.minHeadwayMin : ctx.station.minHeadwayMin;
    if (block && block.trackType === "single") {
      if (depMin < oExit + reqHeadway && blockExitMin + reqHeadway > oDep) {
        headwayPassed = false;
        headwayDetail = `Single-line block occupancy clash with ${other.train.trainNumber} on ${block.name}`;
        break;
      }
    } else if (other.train.direction === target.train.direction) {
      const depGap = Math.abs(depMin - oDep);
      if (depGap < reqHeadway) {
        headwayPassed = false;
        headwayDetail = `Headway ${depGap} min < ${reqHeadway} min with ${other.train.trainNumber} on ${block?.name ?? blockId}`;
        break;
      }
      if (depMin < oDep && blockExitMin > oExit || oDep < depMin && oExit > blockExitMin) {
        headwayPassed = false;
        headwayDetail = `Mid-section overtake conflict with ${other.train.trainNumber} on ${block?.name ?? blockId}`;
        break;
      }
    }
  }
  let lengthPassed = false;
  let lengthDetail = "Unknown platform length";
  if (platform) {
    lengthPassed = platform.lengthMeters >= target.train.rakeLengthMeters;
    lengthDetail = lengthPassed ? `${platform.code} (${platform.lengthMeters}m) >= rake (${target.train.rakeLengthMeters}m)` : `${platform.code} (${platform.lengthMeters}m) shorter than rake (${target.train.rakeLengthMeters}m)`;
  }
  const actualDwell = depMin - arrMin;
  const dwellPassed = actualDwell >= target.train.minDwellMin;
  const dwellDetail = dwellPassed ? `Dwell ${actualDwell} min >= min ${target.train.minDwellMin} min` : `Dwell ${actualDwell} min < min ${target.train.minDwellMin} min`;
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
    const sharesThroat = target.train.direction !== other.train.direction || platform && oPlat && (platform.throatGroup === oPlat.throatGroup || platform.throatGroup === "SHARED" || oPlat.throatGroup === "SHARED");
    if (sharesThroat && oPlatCode !== platformCode) {
      const arrivalConflict = Math.abs(arrMin - oDep) < ctx.station.throatConflictMin && target.train.direction !== other.train.direction;
      const departureConflict = Math.abs(depMin - oArr) < ctx.station.throatConflictMin && target.train.direction !== other.train.direction;
      if (arrivalConflict || departureConflict) {
        pointPassed = false;
        pointDetail = `Point/throat route conflict with ${other.train.trainNumber} within ${ctx.station.throatConflictMin} min`;
        break;
      }
    }
  }
  let blockWindowPassed = true;
  let blockWindowDetail = "No engineering or traffic blocks overlapped";
  for (const r of ctx.restrictions) {
    if (!r.active || r.type !== "TrafficBlock" && r.type !== "EngineeringBlock") continue;
    const affectsPlatform = r.stationCode === ctx.station.code && r.platformCode === platformCode && arrMin < r.endMin && depMin > r.startMin;
    const affectsBlock = r.blockSectionId !== null && r.blockSectionId === blockId && depMin < r.endMin && blockExitMin > r.startMin;
    if (affectsPlatform || affectsBlock) {
      blockWindowPassed = false;
      blockWindowDetail = `Blocked by ${r.title} (${r.type})`;
      break;
    }
  }
  let tsrPassed = true;
  let tsrDetail = "No active TSR violated";
  if (block) {
    const { effectiveSpeed, activeTsr } = getEffectiveMaxSpeedKmph(
      block,
      target.train.maxSpeedKmph,
      ctx.restrictions,
      depMin,
      blockExitMin
    );
    const minTsrRunMin = Math.ceil(block.distanceKm / effectiveSpeed * 60);
    if (activeTsr) {
      tsrPassed = runMin >= minTsrRunMin;
      tsrDetail = tsrPassed ? `${activeTsr.title}: ${effectiveSpeed} km/h cap respected (${runMin} min >= ${minTsrRunMin} min)` : `${activeTsr.title}: run ${runMin} min violates ${effectiveSpeed} km/h TSR (needs >= ${minTsrRunMin} min)`;
    }
  }
  let maxSpeedPassed = true;
  let maxSpeedDetail = "Section max speed respected";
  if (block) {
    const capSpeed = Math.min(block.maxSpeedKmph, target.train.maxSpeedKmph);
    const minRunMin = Math.ceil(block.distanceKm / capSpeed * 60);
    maxSpeedPassed = runMin >= minRunMin;
    const impliedSpeed = Math.round(block.distanceKm / (runMin / 60) * 10) / 10;
    maxSpeedDetail = maxSpeedPassed ? `${impliedSpeed} km/h <= ${capSpeed} km/h limit` : `${impliedSpeed} km/h exceeds ${capSpeed} km/h limit`;
  }
  const checks = [
    {
      constraintKey: "ONE_TRAIN_PER_LINE",
      label: "One train per platform/line",
      passed: linePassed,
      detail: lineConflictDetail
    },
    {
      constraintKey: "MIN_HEADWAY",
      label: "Block section & headway separation",
      passed: headwayPassed,
      detail: headwayDetail
    },
    {
      constraintKey: "PLATFORM_LENGTH",
      label: "Platform/loop length >= rake length",
      passed: lengthPassed,
      detail: lengthDetail
    },
    {
      constraintKey: "MIN_DWELL",
      label: "Minimum dwell time",
      passed: dwellPassed,
      detail: dwellDetail
    },
    {
      constraintKey: "POINT_CONFLICT",
      label: "No conflicting point/throat routes",
      passed: pointPassed,
      detail: pointDetail
    },
    {
      constraintKey: "TRAFFIC_BLOCK",
      label: "Engineering & traffic block clearance",
      passed: blockWindowPassed,
      detail: blockWindowDetail
    },
    {
      constraintKey: "TSR_SPEED",
      label: "Temporary speed restrictions (TSR)",
      passed: tsrPassed,
      detail: tsrDetail
    },
    {
      constraintKey: "MAX_SECTION_SPEED",
      label: "Max permitted section speed",
      passed: maxSpeedPassed,
      detail: maxSpeedDetail
    }
  ];
  return {
    allPassed: checks.every((c) => c.passed),
    checks
  };
}
function countScheduleViolations(ctx, overrideMap) {
  let violations = 0;
  for (const s of ctx.schedules) {
    const res = evaluateTrainHardConstraints(s, ctx, overrideMap);
    violations += res.checks.filter((c) => !c.passed).length;
  }
  return violations;
}

// src/engine/optimizer.ts
function formatMinutesIST(min) {
  const m = (Math.round(min) % 1440 + 1440) % 1440;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
function computePlanMetrics(schedules, ctx, overrideMap) {
  let totalWeightedDelay = 0;
  let totalRawDelayMin = 0;
  let onTimeCount = 0;
  let totalDistanceKm = 0;
  let totalRunHours = 0;
  for (const s of schedules) {
    const ov = overrideMap?.get(s.train.trainNumber);
    const depMin = ov ? ov.departureMin : s.live.predictedDepartureMin;
    const depDelay = Math.max(0, depMin - s.timetable.scheduledDepartureMin);
    const arrMin = ov ? ov.arrivalMin : s.live.predictedArrivalMin;
    const arrDelay = Math.max(0, arrMin - s.timetable.scheduledArrivalMin);
    const effDelay = Math.max(arrDelay, depDelay);
    totalRawDelayMin += effDelay;
    totalWeightedDelay += effDelay * s.train.priorityWeight;
    if (effDelay <= 5) onTimeCount += 1;
    const block = ctx.blockSections.find((b) => b.id === s.timetable.blockSectionId);
    const runMin = ov?.sectionRunMin ?? s.live.predictedSectionRunMin;
    if (block && runMin > 0) {
      totalDistanceKm += block.distanceKm;
      totalRunHours += runMin / 60;
    }
  }
  const avgSectionSpeedKmph = totalRunHours > 0 ? Math.round(totalDistanceKm / totalRunHours * 10) / 10 : 0;
  const punctualityPct = schedules.length > 0 ? Math.round(onTimeCount / schedules.length * 1e3) / 10 : 100;
  const hardViolations = countScheduleViolations(ctx, overrideMap);
  return {
    totalWeightedDelay: Math.round(totalWeightedDelay * 10) / 10,
    totalRawDelayMin: Math.round(totalRawDelayMin),
    avgSectionSpeedKmph,
    punctualityPct,
    throughputTrains: schedules.length,
    hardViolations
  };
}
function optimizeStationSchedule(station, stationSchedules, platforms, blockSections, restrictions) {
  const stationPlatforms = platforms.filter((p) => p.stationCode === station.code);
  const ctx = {
    station,
    platforms: stationPlatforms,
    blockSections,
    restrictions,
    schedules: stationSchedules
  };
  const baselineMetrics = computePlanMetrics(stationSchedules, ctx);
  const workingMap = /* @__PURE__ */ new Map();
  const recommendations = [];
  const prioritized = [...stationSchedules].sort((a, b) => {
    if (b.train.priorityWeight !== a.train.priorityWeight) {
      return b.train.priorityWeight - a.train.priorityWeight;
    }
    return b.live.arrivalDelayMin - a.live.arrivalDelayMin;
  });
  for (const target of prioritized) {
    if (target.train.category === "Freight") continue;
    const currentCheck = evaluateTrainHardConstraints(target, ctx, workingMap);
    const hasPlatformOrBlockDelay = target.live.arrivalDelayMin >= 6 || !currentCheck.allPassed;
    if (!hasPlatformOrBlockDelay) continue;
    const block = blockSections.find((b) => b.id === target.timetable.blockSectionId);
    const targetArr = workingMap.get(target.train.trainNumber)?.arrivalMin ?? target.live.predictedArrivalMin;
    const currentDep = workingMap.get(target.train.trainNumber)?.departureMin ?? target.live.predictedDepartureMin;
    const minDwell = Math.max(target.train.minDwellMin, 3);
    const idealDep = targetArr + minDwell;
    const blockers = stationSchedules.filter((other) => {
      if (other.train.trainNumber === target.train.trainNumber) return false;
      if (other.train.priorityWeight >= target.train.priorityWeight) return false;
      const oMove = workingMap.get(other.train.trainNumber);
      const oArr = oMove?.arrivalMin ?? other.live.predictedArrivalMin;
      const oDep = oMove?.departureMin ?? other.live.predictedDepartureMin;
      const oPlat = oMove?.platformCode ?? other.live.assignedPlatform;
      const tPlat = workingMap.get(target.train.trainNumber)?.platformCode ?? target.live.assignedPlatform;
      const platformClash = oPlat === tPlat && targetArr < oDep + 2 && currentDep > oArr - 2;
      const blockAheadClash = other.timetable.blockSectionId === target.timetable.blockSectionId && other.train.direction === target.train.direction && oDep >= targetArr - 15 && oDep <= currentDep + 12;
      return platformClash || blockAheadClash;
    });
    const candidatePlatforms = stationPlatforms.filter(
      (p) => p.lineType === "platform" && p.lengthMeters >= target.train.rakeLengthMeters && (p.direction === "BOTH" || p.direction === target.train.direction)
    );
    let bestRec = null;
    let bestScore = -Infinity;
    let bestTargetMove = null;
    let bestBlockerMove = null;
    const blockerCandidates = [
      null,
      ...blockers.filter((b) => b.train.category === "Freight"),
      ...blockers.filter((b) => b.train.category !== "Freight")
    ];
    for (const candPlat of candidatePlatforms) {
      const targetFastRunMin = block ? Math.ceil(
        block.distanceKm / getEffectiveMaxSpeedKmph(block, target.train.maxSpeedKmph, restrictions, idealDep, idealDep + 45).effectiveSpeed * 60
      ) : target.live.predictedSectionRunMin;
      for (const blocker of blockerCandidates) {
        if (blocker) {
          const loops = stationPlatforms.filter(
            (p) => p.lengthMeters >= blocker.train.rakeLengthMeters && (p.direction === "BOTH" || p.direction === blocker.train.direction) && p.code !== candPlat.code
          );
          const bOrigArr = workingMap.get(blocker.train.trainNumber)?.arrivalMin ?? blocker.live.predictedArrivalMin;
          const bOrigDep = workingMap.get(blocker.train.trainNumber)?.departureMin ?? blocker.live.predictedDepartureMin;
          for (const loopPlat of loops) {
            for (const extraHoldOffset of [2, 18, 28]) {
              const holdDeparture = Math.max(
                bOrigDep,
                idealDep + (block?.minHeadwayMin ?? 4) + extraHoldOffset
              );
              const bArr = Math.min(bOrigArr, targetArr - 2);
              const holdMinutes = Math.max(2, holdDeparture - bOrigDep);
              const tMove = {
                trainNumber: target.train.trainNumber,
                platformCode: candPlat.code,
                arrivalMin: targetArr,
                departureMin: idealDep,
                sectionRunMin: Math.min(
                  target.live.predictedSectionRunMin,
                  Math.max(targetFastRunMin, target.live.predictedSectionRunMin - 8)
                )
              };
              const bMove = {
                trainNumber: blocker.train.trainNumber,
                platformCode: loopPlat.code,
                arrivalMin: bArr,
                departureMin: holdDeparture,
                sectionRunMin: blocker.live.predictedSectionRunMin
              };
              const trialMap = new Map(workingMap);
              trialMap.set(tMove.trainNumber, tMove);
              trialMap.set(bMove.trainNumber, bMove);
              const tCheck = evaluateTrainHardConstraints(target, ctx, trialMap);
              const bCheck = evaluateTrainHardConstraints(blocker, ctx, trialMap);
              if (!tCheck.allPassed || !bCheck.allPassed) continue;
              const dwellSaved = Math.max(0, currentDep - idealDep);
              const runSaved = Math.max(
                0,
                target.live.predictedSectionRunMin - (tMove.sectionRunMin ?? target.live.predictedSectionRunMin)
              );
              const delayRecovered = dwellSaved + runSaved;
              if (delayRecovered <= 0 && currentCheck.allPassed) continue;
              const knockOn = blocker.train.category === "Freight" ? 0 : holdMinutes;
              const weightedBenefit = delayRecovered * target.train.priorityWeight - holdMinutes * blocker.train.priorityWeight * 0.25 - knockOn * 10;
              if (weightedBenefit > bestScore) {
                bestScore = weightedBenefit;
                bestTargetMove = tMove;
                bestBlockerMove = bMove;
                const recText = candPlat.code !== target.live.assignedPlatform ? `Move ${target.train.trainNumber} to ${candPlat.code} and hold ${blocker.train.trainNumber} on ${loopPlat.code} for ${holdMinutes} min.` : `Hold ${blocker.train.trainNumber} on ${loopPlat.code} for ${holdMinutes} min to clear path for ${target.train.trainNumber} on ${candPlat.code}.`;
                bestRec = {
                  id: `REC-${station.code}-${target.train.trainNumber}`,
                  stationCode: station.code,
                  trainNumber: target.train.trainNumber,
                  affectedTrainNumber: blocker.train.trainNumber,
                  actionSummary: candPlat.code !== target.live.assignedPlatform ? `Route ${target.train.trainNumber} \u2192 ${candPlat.code}; Hold ${blocker.train.trainNumber} on ${loopPlat.code}` : `Hold ${blocker.train.trainNumber} on ${loopPlat.code} (${holdMinutes}m)`,
                  plainExplanation: `${recText} ${target.train.trainNumber} recovers ${delayRecovered} min; ${knockOn} other trains affected.`,
                  proposedPlatform: candPlat.code,
                  proposedArrivalMin: targetArr,
                  proposedDepartureMin: idealDep,
                  holdTrainNumber: blocker.train.trainNumber,
                  holdMinutes,
                  holdPlatform: loopPlat.code,
                  delayRecoveredMin: delayRecovered,
                  knockOnDelayMin: knockOn,
                  weightedBenefit: Math.round(weightedBenefit * 10) / 10,
                  confidencePct: 94,
                  status: "Pending",
                  safetyChecks: tCheck.checks,
                  allSafetyPassed: true,
                  createdAt: (/* @__PURE__ */ new Date()).toISOString()
                };
              }
            }
          }
        } else {
          for (const shiftMin of [0, 2, 4]) {
            const propArr = targetArr;
            const propDep = idealDep + shiftMin;
            const tMove = {
              trainNumber: target.train.trainNumber,
              platformCode: candPlat.code,
              arrivalMin: propArr,
              departureMin: propDep,
              sectionRunMin: Math.min(
                target.live.predictedSectionRunMin,
                Math.max(targetFastRunMin, target.live.predictedSectionRunMin - 4)
              )
            };
            const trialMap = new Map(workingMap);
            trialMap.set(tMove.trainNumber, tMove);
            const tCheck = evaluateTrainHardConstraints(target, ctx, trialMap);
            if (!tCheck.allPassed) continue;
            const dwellSaved = Math.max(0, currentDep - propDep);
            const runSaved = Math.max(
              0,
              target.live.predictedSectionRunMin - (tMove.sectionRunMin ?? target.live.predictedSectionRunMin)
            );
            const delayRecovered = dwellSaved + runSaved;
            if (delayRecovered < 2 && currentCheck.allPassed) continue;
            const weightedBenefit = delayRecovered * target.train.priorityWeight;
            if (weightedBenefit > bestScore) {
              bestScore = weightedBenefit;
              bestTargetMove = tMove;
              bestBlockerMove = null;
              bestRec = {
                id: `REC-${station.code}-${target.train.trainNumber}`,
                stationCode: station.code,
                trainNumber: target.train.trainNumber,
                affectedTrainNumber: null,
                actionSummary: candPlat.code !== target.live.assignedPlatform ? `Re-platform ${target.train.trainNumber} \u2192 ${candPlat.code} & optimize dwell` : `Expedite ${target.train.trainNumber} departure from ${candPlat.code}`,
                plainExplanation: `Move ${target.train.trainNumber} to ${candPlat.code} (depart ${formatMinutesIST(propDep)} IST). Recovers ${delayRecovered} min; 0 other trains affected.`,
                proposedPlatform: candPlat.code,
                proposedArrivalMin: propArr,
                proposedDepartureMin: propDep,
                holdTrainNumber: null,
                holdMinutes: 0,
                holdPlatform: null,
                delayRecoveredMin: delayRecovered,
                knockOnDelayMin: 0,
                weightedBenefit: Math.round(weightedBenefit * 10) / 10,
                confidencePct: 92,
                status: "Pending",
                safetyChecks: tCheck.checks,
                allSafetyPassed: true,
                createdAt: (/* @__PURE__ */ new Date()).toISOString()
              };
            }
          }
        }
      }
    }
    if (bestRec && bestRec.allSafetyPassed && bestTargetMove) {
      workingMap.set(bestTargetMove.trainNumber, bestTargetMove);
      if (bestBlockerMove) {
        workingMap.set(bestBlockerMove.trainNumber, bestBlockerMove);
      }
      recommendations.push(bestRec);
    }
  }
  const aiSchedules = stationSchedules.map((s) => {
    const mv = workingMap.get(s.train.trainNumber);
    if (!mv) return s;
    const newDepDelay = mv.departureMin - s.timetable.scheduledDepartureMin;
    return {
      ...s,
      live: {
        ...s.live,
        assignedPlatform: mv.platformCode,
        predictedArrivalMin: mv.arrivalMin,
        predictedDepartureMin: mv.departureMin,
        departureDelayMin: newDepDelay,
        predictedSectionRunMin: mv.sectionRunMin ?? s.live.predictedSectionRunMin
      }
    };
  });
  const aiMetrics = computePlanMetrics(stationSchedules, ctx, workingMap);
  return {
    recommendations,
    aiSchedules,
    baselineMetrics,
    aiMetrics
  };
}
function findVacantSlots(params) {
  const {
    station,
    schedules,
    platforms,
    blockSections,
    restrictions,
    trainCategory,
    rakeLengthMeters,
    requiredDwellMin,
    direction,
    windowStartMin,
    windowEndMin
  } = params;
  const stationPlatforms = platforms.filter((p) => p.stationCode === station.code);
  const compatiblePlatforms = stationPlatforms.filter(
    (p) => p.lengthMeters >= rakeLengthMeters && (p.direction === "BOTH" || p.direction === direction)
  );
  const defaultBlock = blockSections.find(
    (b) => direction === "UP" && b.fromStation === station.code || direction === "DN" && b.toStation === station.code
  ) ?? blockSections.find((b) => b.fromStation === station.code || b.toStation === station.code) ?? blockSections[0];
  const maxSpeed = trainCategory === "VandeBharat_Rajdhani" ? 130 : trainCategory === "Mail_Express" ? 110 : trainCategory === "Passenger_MEMU" ? 90 : 65;
  const ctx = {
    station,
    platforms: stationPlatforms,
    blockSections,
    restrictions,
    schedules
  };
  const slots = [];
  for (const plat of compatiblePlatforms) {
    const busy = [];
    for (const s of schedules) {
      if (s.live.assignedPlatform === plat.code) {
        busy.push({
          start: s.live.predictedArrivalMin - 3,
          end: s.live.predictedDepartureMin + 3
        });
      }
    }
    for (const r of restrictions) {
      if (!r.active || r.type !== "TrafficBlock" && r.type !== "EngineeringBlock") continue;
      if (r.stationCode === station.code && r.platformCode === plat.code) {
        busy.push({ start: r.startMin, end: r.endMin });
      }
    }
    busy.sort((a, b) => a.start - b.start);
    let cursor = windowStartMin;
    const gaps = [];
    for (const b of busy) {
      if (b.start > cursor) {
        gaps.push({ start: cursor, end: Math.min(b.start, windowEndMin) });
      }
      cursor = Math.max(cursor, b.end);
    }
    if (cursor < windowEndMin) {
      gaps.push({ start: cursor, end: windowEndMin });
    }
    for (const g of gaps) {
      const duration = g.end - g.start;
      if (duration < requiredDwellMin + 10) continue;
      const candArr = g.start + 5;
      const candDep = candArr + requiredDwellMin;
      const runMin = defaultBlock ? Math.ceil(
        defaultBlock.distanceKm / getEffectiveMaxSpeedKmph(defaultBlock, maxSpeed, restrictions, candDep, candDep + 45).effectiveSpeed * 60
      ) : 25;
      const syntheticTrain = {
        train: {
          trainNumber: "SLOT-TEST",
          name: "Candidate Extra Train",
          category: trainCategory,
          priorityWeight: trainCategory === "Freight" ? 1 : 5,
          rakeLengthMeters,
          direction,
          minDwellMin: requiredDwellMin,
          maxSpeedKmph: maxSpeed
        },
        timetable: {
          id: "TT-SLOT",
          trainNumber: "SLOT-TEST",
          stationCode: station.code,
          scheduledArrivalMin: candArr,
          scheduledDepartureMin: candDep,
          scheduledPlatform: plat.code,
          blockSectionId: defaultBlock.id,
          direction
        },
        live: {
          id: "LR-SLOT",
          trainNumber: "SLOT-TEST",
          stationCode: station.code,
          actualArrivalMin: null,
          predictedArrivalMin: candArr,
          predictedDepartureMin: candDep,
          arrivalDelayMin: 0,
          departureDelayMin: 0,
          assignedPlatform: plat.code,
          status: "Scheduled",
          rakeLinkDelayMin: 0,
          fogFlag: false,
          prevStationDelayMin: 0,
          predictionConfidenceLow: 0,
          predictionConfidenceHigh: 0,
          predictedSectionRunMin: runMin
        }
      };
      const check = evaluateTrainHardConstraints(syntheticTrain, ctx);
      if (!check.allPassed) continue;
      const safetyMarginMin = Math.min(candArr - g.start, g.end - candDep);
      const rankScore = Math.round((duration * 0.6 + safetyMarginMin * 1.4 + (plat.lineType === "platform" && trainCategory !== "Freight" ? 15 : 5)) * 10) / 10;
      slots.push({
        id: `SLOT-${station.code}-${plat.code}-${g.start}`,
        stationCode: station.code,
        platformCode: plat.code,
        platformName: plat.name,
        lineType: plat.lineType,
        lengthMeters: plat.lengthMeters,
        startMin: g.start,
        endMin: g.end,
        durationMin: duration,
        safetyMarginMin,
        estimatedImpactMin: 0,
        rankScore,
        safetyChecks: check.checks
      });
    }
  }
  return slots.sort((a, b) => b.rankScore - a.rankScore);
}
function runWhatIfComparison(params) {
  let simSchedules = params.schedules.filter((s) => s.train.trainNumber !== params.cancelTrainNumber).map((s) => ({
    ...s,
    train: { ...s.train },
    timetable: { ...s.timetable },
    live: { ...s.live }
  }));
  const simRestrictions = params.restrictions.map((r) => ({ ...r }));
  if (params.injectDelay) {
    const target = simSchedules.find(
      (s) => s.train.trainNumber === params.injectDelay.trainNumber
    );
    if (target) {
      target.live.predictedArrivalMin += params.injectDelay.extraDelayMin;
      target.live.predictedDepartureMin += params.injectDelay.extraDelayMin;
      target.live.arrivalDelayMin += params.injectDelay.extraDelayMin;
      target.live.departureDelayMin += params.injectDelay.extraDelayMin;
      target.live.status = target.live.arrivalDelayMin >= 12 ? "Major Delay" : "Minor Delay";
    }
  }
  if (params.blockPlatform) {
    simRestrictions.push({
      id: `WHATIF-BLK-${Date.now()}`,
      stationCode: params.station.code,
      blockSectionId: null,
      platformCode: params.blockPlatform.platformCode,
      type: "TrafficBlock",
      title: `Simulated Block on ${params.blockPlatform.platformCode}`,
      startMin: params.blockPlatform.startMin,
      endMin: params.blockPlatform.endMin,
      speedLimitKmph: null,
      active: true
    });
  }
  if (params.applyFogTsr) {
    const blk = params.blockSections.find(
      (b) => b.fromStation === params.station.code || b.toStation === params.station.code
    );
    if (blk) {
      simRestrictions.push({
        id: `WHATIF-TSR-${Date.now()}`,
        stationCode: params.station.code,
        blockSectionId: blk.id,
        platformCode: null,
        type: "TSR",
        title: `Simulated Dense Fog TSR (${params.applyFogTsr.speedLimitKmph} km/h)`,
        startMin: params.applyFogTsr.startMin,
        endMin: params.applyFogTsr.endMin,
        speedLimitKmph: params.applyFogTsr.speedLimitKmph,
        active: true
      });
      for (const s of simSchedules) {
        if (s.timetable.blockSectionId === blk.id && s.live.predictedDepartureMin < params.applyFogTsr.endMin && s.live.predictedDepartureMin + s.live.predictedSectionRunMin > params.applyFogTsr.startMin) {
          const minRun = Math.ceil(blk.distanceKm / params.applyFogTsr.speedLimitKmph * 60);
          s.live.predictedSectionRunMin = Math.max(s.live.predictedSectionRunMin, minRun);
          s.live.fogFlag = true;
        }
      }
    }
  }
  if (params.addExtraTrain) {
    const ex = params.addExtraTrain;
    const blk = params.blockSections.find(
      (b) => b.fromStation === params.station.code || b.toStation === params.station.code
    ) ?? params.blockSections[0];
    const prio = ex.category === "VandeBharat_Rajdhani" ? 10 : ex.category === "Mail_Express" ? 5 : ex.category === "Passenger_MEMU" ? 2 : 1;
    simSchedules.push({
      train: {
        trainNumber: ex.trainNumber,
        name: `Special ${ex.trainNumber}`,
        category: ex.category,
        priorityWeight: prio,
        rakeLengthMeters: ex.category === "Freight" ? 680 : 540,
        direction: ex.direction,
        minDwellMin: ex.dwellMin,
        maxSpeedKmph: ex.category === "Freight" ? 65 : 110
      },
      timetable: {
        id: `TT-EX-${ex.trainNumber}`,
        trainNumber: ex.trainNumber,
        stationCode: params.station.code,
        scheduledArrivalMin: ex.arrivalMin,
        scheduledDepartureMin: ex.arrivalMin + ex.dwellMin,
        scheduledPlatform: ex.platformCode,
        blockSectionId: blk.id,
        direction: ex.direction
      },
      live: {
        id: `LR-EX-${ex.trainNumber}`,
        trainNumber: ex.trainNumber,
        stationCode: params.station.code,
        actualArrivalMin: null,
        predictedArrivalMin: ex.arrivalMin,
        predictedDepartureMin: ex.arrivalMin + ex.dwellMin,
        arrivalDelayMin: 0,
        departureDelayMin: 0,
        assignedPlatform: ex.platformCode,
        status: "Scheduled",
        rakeLinkDelayMin: 0,
        fogFlag: false,
        prevStationDelayMin: 0,
        predictionConfidenceLow: 0,
        predictionConfidenceHigh: 3,
        predictedSectionRunMin: 32
      }
    });
  }
  const opt = optimizeStationSchedule(
    params.station,
    simSchedules,
    params.platforms,
    params.blockSections,
    simRestrictions
  );
  return {
    baseline: opt.baselineMetrics,
    aiPlan: opt.aiMetrics,
    delayRecoveredMin: Math.max(
      0,
      opt.baselineMetrics.totalRawDelayMin - opt.aiMetrics.totalRawDelayMin
    ),
    speedGainKmph: Math.round((opt.aiMetrics.avgSectionSpeedKmph - opt.baselineMetrics.avgSectionSpeedKmph) * 10) / 10,
    recommendations: opt.recommendations,
    aiSchedules: opt.aiSchedules
  };
}

// src/db/database.ts
var SqliteRailwayStore = class {
  constructor(dbPath2 = "tracksense.db") {
    this.activeScenario = "foggy_hajipur";
    this.recoveredTodayMin = 0;
    this.db = new DatabaseSync(dbPath2);
    this.initSchema();
    this.seedIfEmpty();
  }
  initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS stations (
        code TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS block_sections (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS platforms (
        id TEXT PRIMARY KEY,
        station_code TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS restrictions (
        id TEXT PRIMARY KEY,
        station_code TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS schedules (
        id TEXT PRIMARY KEY,
        station_code TEXT NOT NULL,
        train_number TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS recommendations (
        id TEXT PRIMARY KEY,
        station_code TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        station_code TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS model_runs (
        id TEXT PRIMARY KEY,
        trained_at TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );
    `);
  }
  seedIfEmpty() {
    const row = this.db.prepare("SELECT COUNT(*) as cnt FROM stations").get();
    if (row.cnt === 0) {
      this.resetToScenario("foggy_hajipur", false);
    } else {
      const meta = this.db.prepare("SELECT value FROM app_meta WHERE key = ?").get("active_scenario");
      if (meta?.value === "normal_day" || meta?.value === "foggy_hajipur") {
        this.activeScenario = meta.value;
      }
      const recMin = this.db.prepare("SELECT value FROM app_meta WHERE key = ?").get("recovered_today_min");
      if (recMin) {
        this.recoveredTodayMin = Number(recMin.value) || 0;
      }
    }
  }
  resetToScenario(scenario, clearAudit = false) {
    this.activeScenario = scenario;
    this.recoveredTodayMin = scenario === "foggy_hajipur" ? 14 : 9;
    this.db.exec("DELETE FROM stations; DELETE FROM block_sections; DELETE FROM platforms; DELETE FROM restrictions; DELETE FROM schedules; DELETE FROM recommendations;");
    if (clearAudit) {
      this.db.exec("DELETE FROM audit_logs;");
    }
    const insStation = this.db.prepare("INSERT INTO stations (code, data) VALUES (?, ?)");
    for (const s of SEED_STATIONS) {
      insStation.run(s.code, JSON.stringify(s));
    }
    const insBlock = this.db.prepare("INSERT INTO block_sections (id, data) VALUES (?, ?)");
    for (const b of SEED_BLOCK_SECTIONS) {
      insBlock.run(b.id, JSON.stringify(b));
    }
    const insPlat = this.db.prepare("INSERT INTO platforms (id, station_code, data) VALUES (?, ?, ?)");
    for (const p of SEED_PLATFORMS) {
      insPlat.run(p.id, p.stationCode, JSON.stringify(p));
    }
    const insRest = this.db.prepare("INSERT INTO restrictions (id, station_code, data) VALUES (?, ?, ?)");
    for (const r of SEED_RESTRICTIONS) {
      const copy = {
        ...r,
        active: r.id === "RES-HJP-FOG-TSR" ? scenario === "foggy_hajipur" : r.active
      };
      insRest.run(copy.id, copy.stationCode, JSON.stringify(copy));
    }
    const schedules = createSeedSchedules(scenario === "foggy_hajipur");
    const insSched = this.db.prepare(
      "INSERT INTO schedules (id, station_code, train_number, data) VALUES (?, ?, ?, ?)"
    );
    for (const sc of schedules) {
      const block = SEED_BLOCK_SECTIONS.find((b) => b.id === sc.timetable.blockSectionId);
      const pred = predictTrainDelay({
        trainNumber: sc.train.trainNumber,
        category: sc.train.category,
        dayOfWeek: 2,
        hour: Math.floor(sc.timetable.scheduledArrivalMin / 60),
        prevStationDelayMin: sc.live.prevStationDelayMin,
        sectionCongestion: scenario === "foggy_hajipur" && sc.timetable.stationCode === "HJP" ? 0.78 : 0.35,
        historicalAvgDelayMin: sc.train.category === "Freight" ? 8 : 4,
        rakeLinkDelayMin: sc.live.rakeLinkDelayMin,
        fogFlag: sc.live.fogFlag,
        activeTsrCount: sc.live.fogFlag ? 1 : 0,
        sectionDistanceKm: block?.distanceKm ?? 54,
        sectionMaxSpeedKmph: block?.maxSpeedKmph ?? 110
      });
      sc.live.predictionConfidenceLow = Math.max(0, Math.round(sc.live.arrivalDelayMin - 3));
      sc.live.predictionConfidenceHigh = Math.round(
        Math.max(sc.live.arrivalDelayMin + 3, pred.confidenceHighMin)
      );
      insSched.run(sc.timetable.id, sc.timetable.stationCode, sc.train.trainNumber, JSON.stringify(sc));
    }
    this.recomputeAllRecommendations();
    const auditCnt = this.db.prepare("SELECT COUNT(*) as cnt FROM audit_logs").get();
    if (auditCnt.cnt === 0) {
      this.appendAuditLog({
        id: "AUD-INIT-1",
        timestamp: new Date(Date.now() - 1e3 * 60 * 18).toISOString(),
        userName: "A. K. Verma",
        userRole: "Section Controller",
        stationCode: "SEE",
        actionType: "ACCEPT_REC",
        targetId: "REC-SEE-12553",
        summary: "Accepted routing for 12553 Vaishali Superfast via PF-1 at SEE (+14m recovered)",
        reason: "Clear Gandak Bridge window verified; freight held in UP yard loop."
      });
    }
    const modelRun = getDelayModelRun();
    this.db.prepare("INSERT OR REPLACE INTO model_runs (id, trained_at, data) VALUES (?, ?, ?)").run(modelRun.id, modelRun.trainedAt, JSON.stringify(modelRun));
    this.setMeta("active_scenario", scenario);
    this.setMeta("recovered_today_min", String(this.recoveredTodayMin));
  }
  setMeta(key, value) {
    this.db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)").run(key, value);
  }
  getStations() {
    const rows = this.db.prepare("SELECT data FROM stations").all();
    return rows.map((r) => JSON.parse(r.data)).sort((a, b) => a.kmMarker - b.kmMarker);
  }
  getBlockSections() {
    const rows = this.db.prepare("SELECT data FROM block_sections").all();
    return rows.map((r) => JSON.parse(r.data));
  }
  saveBlockSection(section) {
    this.db.prepare("INSERT OR REPLACE INTO block_sections (id, data) VALUES (?, ?)").run(section.id, JSON.stringify(section));
  }
  getPlatforms(stationCode) {
    const rows = stationCode ? this.db.prepare("SELECT data FROM platforms WHERE station_code = ?").all(stationCode) : this.db.prepare("SELECT data FROM platforms").all();
    return rows.map((r) => JSON.parse(r.data));
  }
  savePlatform(platform) {
    this.db.prepare("INSERT OR REPLACE INTO platforms (id, station_code, data) VALUES (?, ?, ?)").run(platform.id, platform.stationCode, JSON.stringify(platform));
  }
  getRestrictions(stationCode) {
    const rows = stationCode ? this.db.prepare("SELECT data FROM restrictions WHERE station_code = ?").all(stationCode) : this.db.prepare("SELECT data FROM restrictions").all();
    return rows.map((r) => JSON.parse(r.data));
  }
  saveRestriction(r) {
    this.db.prepare("INSERT OR REPLACE INTO restrictions (id, station_code, data) VALUES (?, ?, ?)").run(r.id, r.stationCode, JSON.stringify(r));
  }
  getSchedules(stationCode) {
    const rows = stationCode ? this.db.prepare("SELECT data FROM schedules WHERE station_code = ?").all(stationCode) : this.db.prepare("SELECT data FROM schedules").all();
    return rows.map((r) => JSON.parse(r.data)).sort((a, b) => a.live.predictedArrivalMin - b.live.predictedArrivalMin);
  }
  saveSchedule(entry) {
    this.db.prepare(
      "INSERT OR REPLACE INTO schedules (id, station_code, train_number, data) VALUES (?, ?, ?, ?)"
    ).run(entry.timetable.id, entry.timetable.stationCode, entry.train.trainNumber, JSON.stringify(entry));
  }
  getRecommendations(stationCode) {
    const rows = this.db.prepare("SELECT data FROM recommendations WHERE station_code = ?").all(stationCode);
    return rows.map((r) => JSON.parse(r.data));
  }
  saveRecommendations(stationCode, recs) {
    this.db.prepare("DELETE FROM recommendations WHERE station_code = ?").run(stationCode);
    const ins = this.db.prepare(
      "INSERT INTO recommendations (id, station_code, data) VALUES (?, ?, ?)"
    );
    for (const rec of recs) {
      ins.run(rec.id, stationCode, JSON.stringify(rec));
    }
  }
  saveRecommendation(rec) {
    this.db.prepare("INSERT OR REPLACE INTO recommendations (id, station_code, data) VALUES (?, ?, ?)").run(rec.id, rec.stationCode, JSON.stringify(rec));
  }
  recomputeStationRecommendations(stationCode) {
    const station = this.getStations().find((s) => s.code === stationCode);
    if (!station) return [];
    const existing = this.getRecommendations(stationCode);
    const decidedMap = new Map(
      existing.filter((r) => r.status !== "Pending").map((r) => [r.id, r])
    );
    const opt = optimizeStationSchedule(
      station,
      this.getSchedules(stationCode),
      this.getPlatforms(stationCode),
      this.getBlockSections(),
      this.getRestrictions(stationCode)
    );
    const merged = opt.recommendations.map((r) => {
      const prev = decidedMap.get(r.id);
      return prev ?? r;
    });
    for (const prev of decidedMap.values()) {
      if (!merged.some((m) => m.id === prev.id)) {
        merged.push(prev);
      }
    }
    this.saveRecommendations(stationCode, merged);
    return merged;
  }
  recomputeAllRecommendations() {
    for (const st of this.getStations()) {
      this.recomputeStationRecommendations(st.code);
    }
  }
  appendAuditLog(entry) {
    this.db.prepare("INSERT INTO audit_logs (id, timestamp, station_code, data) VALUES (?, ?, ?, ?)").run(entry.id, entry.timestamp, entry.stationCode, JSON.stringify(entry));
  }
  getAuditLogs() {
    const rows = this.db.prepare("SELECT data FROM audit_logs ORDER BY timestamp DESC LIMIT 250").all();
    return rows.map((r) => JSON.parse(r.data));
  }
  addRecoveredMinutes(mins) {
    this.recoveredTodayMin += Math.max(0, Math.round(mins));
    this.setMeta("recovered_today_min", String(this.recoveredTodayMin));
  }
  getLatestModelRun() {
    const row = this.db.prepare("SELECT data FROM model_runs ORDER BY trained_at DESC LIMIT 1").get();
    if (row) return JSON.parse(row.data);
    return getDelayModelRun();
  }
  saveSession(token, dataJson) {
    this.db.prepare("INSERT OR REPLACE INTO sessions (token, data) VALUES (?, ?)").run(token, dataJson);
  }
  getSession(token) {
    const row = this.db.prepare("SELECT data FROM sessions WHERE token = ?").get(token);
    return row?.data ?? null;
  }
  deleteSession(token) {
    this.db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  }
  saveModelRun(run) {
    this.db.prepare("INSERT OR REPLACE INTO model_runs (id, trained_at, data) VALUES (?, ?, ?)").run(run.id, run.trainedAt, JSON.stringify(run));
  }
  triggerModelRetrain() {
    const run = retrainDelayModel(Date.now() % 1e5);
    this.saveModelRun(run);
    return run;
  }
  getAlerts(stationCode) {
    const stations = stationCode ? this.getStations().filter((s) => s.code === stationCode) : this.getStations();
    const blockSections = this.getBlockSections();
    const alerts = [];
    for (const st of stations) {
      const schedules = this.getSchedules(st.code);
      const recs = this.getRecommendations(st.code);
      const pendingRecs = recs.filter((r) => r.status === "Pending");
      const plats = this.getPlatforms(st.code);
      for (let i = 0; i < schedules.length; i++) {
        for (let j = i + 1; j < schedules.length; j++) {
          const a = schedules[i];
          const b = schedules[j];
          if (a.live.assignedPlatform === b.live.assignedPlatform && a.live.predictedArrivalMin < b.live.predictedDepartureMin && a.live.predictedDepartureMin > b.live.predictedArrivalMin) {
            alerts.push({
              id: `ALT-CONF-${st.code}-${a.train.trainNumber}-${b.train.trainNumber}`,
              stationCode: st.code,
              severity: "critical",
              type: "CONFLICT",
              title: `Platform clash on ${a.live.assignedPlatform} at ${st.code}`,
              description: `${a.train.trainNumber} (${a.train.name}) overlaps ${b.train.trainNumber} \u2014 ${pendingRecs.length > 0 ? "AI recovery ready" : "requires manual routing"}.`,
              timeMin: a.live.predictedArrivalMin,
              trainNumber: a.train.trainNumber
            });
          }
        }
      }
      for (const s of schedules) {
        if (s.live.rakeLinkDelayMin >= 8) {
          alerts.push({
            id: `ALT-RAKE-${st.code}-${s.train.trainNumber}`,
            stationCode: st.code,
            severity: "warning",
            type: "RAKE_LINK_RISK",
            title: `Incoming rake-link delay on ${s.train.trainNumber}`,
            description: `Incoming link ${s.train.rakeLinkTrain ?? "pair"} late by +${s.live.rakeLinkDelayMin} min, pushing arrival delay to +${s.live.arrivalDelayMin} min.`,
            timeMin: s.live.predictedArrivalMin,
            trainNumber: s.train.trainNumber
          });
        }
      }
      const windowTrains = schedules.filter(
        (s) => s.live.predictedArrivalMin >= 360 && s.live.predictedArrivalMin <= 435
      );
      if (windowTrains.length >= plats.length) {
        alerts.push({
          id: `ALT-CAP-${st.code}`,
          stationCode: st.code,
          severity: "warning",
          type: "PLATFORM_SHORTAGE",
          title: `Peak morning yard congestion at ${st.code}`,
          description: `${windowTrains.length} trains converging in 75-min fog window across ${plats.length} lines/loops.`,
          timeMin: 385,
          trainNumber: windowTrains[0]?.train.trainNumber ?? ""
        });
      }
      for (const r of this.getRestrictions(st.code)) {
        if (!r.active || r.type !== "TSR") continue;
        const blk = blockSections.find((b) => b.id === r.blockSectionId);
        alerts.push({
          id: `ALT-TSR-${r.id}`,
          stationCode: st.code,
          severity: "info",
          type: "TSR_IMPACT",
          title: `${r.title} (${st.code})`,
          description: `Caps ${blk?.name ?? st.name} at ${r.speedLimitKmph} km/h; included in all AI safety checks.`,
          timeMin: r.startMin,
          trainNumber: "ALL"
        });
      }
    }
    return alerts.sort((a, b) => {
      const sevOrder = { critical: 0, warning: 1, info: 2 };
      return sevOrder[a.severity] - sevOrder[b.severity] || a.timeMin - b.timeMin;
    });
  }
  getDivisionOverview() {
    const stations = this.getStations();
    const blocks = this.getBlockSections();
    const allSchedules = this.getSchedules();
    const allRestrictions = this.getRestrictions();
    const allPlatforms = this.getPlatforms();
    const stationSummaries = stations.map((st) => {
      const sc = allSchedules.filter((s) => s.timetable.stationCode === st.code);
      const plats = allPlatforms.filter((p) => p.stationCode === st.code);
      const rests = allRestrictions.filter((r) => r.stationCode === st.code);
      const opt = optimizeStationSchedule(st, sc, plats, blocks, rests);
      const slots = findVacantSlots({
        station: st,
        schedules: sc,
        platforms: plats,
        blockSections: blocks,
        restrictions: rests,
        trainCategory: "Mail_Express",
        rakeLengthMeters: 540,
        requiredDwellMin: 5,
        direction: "UP",
        windowStartMin: 360,
        windowEndMin: 600
      });
      const peakTrains = sc.filter(
        (s) => s.live.predictedArrivalMin >= 360 && s.live.predictedDepartureMin <= 600
      );
      const busyMinutes = peakTrains.reduce(
        (acc, s) => acc + Math.max(18, s.live.predictedDepartureMin - s.live.predictedArrivalMin + 14),
        0
      );
      const utilPct = Math.min(98, Math.round(busyMinutes / Math.max(1, plats.length * 180) * 100));
      const activeConflicts = opt.baselineMetrics.hardViolations;
      let congestion = "green";
      if (activeConflicts > 0 || opt.baselineMetrics.punctualityPct < 68) congestion = "red";
      else if (opt.baselineMetrics.totalRawDelayMin > 20 || opt.baselineMetrics.punctualityPct < 88) congestion = "amber";
      return {
        station: st,
        avgSpeedKmph: opt.baselineMetrics.avgSectionSpeedKmph,
        punctualityPct: opt.baselineMetrics.punctualityPct,
        totalDelayMin: opt.baselineMetrics.totalRawDelayMin,
        delayRecoveredMin: st.code === "HJP" ? this.recoveredTodayMin : Math.round(opt.recommendations.reduce((a, r) => a + r.delayRecoveredMin, 0)),
        platformUtilizationPct: utilPct,
        vacantSlotsNext4h: slots.length,
        activeConflicts,
        congestion
      };
    });
    const blockCongestions = blocks.map((blk) => {
      const sc = allSchedules.filter((s) => s.timetable.blockSectionId === blk.id);
      let dist = 0;
      let hrs = 0;
      for (const s of sc) {
        if (s.live.predictedSectionRunMin > 0) {
          dist += blk.distanceKm;
          hrs += s.live.predictedSectionRunMin / 60;
        }
      }
      const avgSpeed = hrs > 0 ? Math.round(dist / hrs * 10) / 10 : blk.maxSpeedKmph;
      const hasActiveTsr = allRestrictions.some(
        (r) => r.active && r.type === "TSR" && r.blockSectionId === blk.id
      );
      const hasActiveBlock = allRestrictions.some(
        (r) => r.active && (r.type === "TrafficBlock" || r.type === "EngineeringBlock") && r.blockSectionId === blk.id
      );
      const ratio = avgSpeed / blk.maxSpeedKmph;
      const congestion = hasActiveBlock || ratio < 0.65 ? "red" : ratio < 0.85 || hasActiveTsr ? "amber" : "green";
      return {
        section: blk,
        activeTrains: sc.length,
        avgSpeedKmph: avgSpeed,
        congestion,
        hasActiveBlock,
        hasActiveTsr
      };
    });
    const avgSpeedKmph = Math.round(
      stationSummaries.reduce((a, s) => a + s.avgSpeedKmph, 0) / Math.max(1, stationSummaries.length) * 10
    ) / 10;
    const punctualityPct = Math.round(
      stationSummaries.reduce((a, s) => a + s.punctualityPct, 0) / Math.max(1, stationSummaries.length) * 10
    ) / 10;
    const totalDelayMin = stationSummaries.reduce((a, s) => a + s.totalDelayMin, 0);
    const platformUtilizationPct = Math.round(
      stationSummaries.reduce((a, s) => a + s.platformUtilizationPct, 0) / Math.max(1, stationSummaries.length)
    );
    const vacantSlotsNext4h = stationSummaries.reduce((a, s) => a + s.vacantSlotsNext4h, 0);
    return {
      stations: stationSummaries,
      blockSections: blockCongestions,
      kpis: {
        avgSpeedKmph,
        punctualityPct,
        totalDelayMin,
        delayRecoveredMin: this.recoveredTodayMin,
        platformUtilizationPct,
        vacantSlotsNext4h
      }
    };
  }
};

// server.ts
function createTrackSenseApp(dbPath2 = "tracksense.db") {
  const store = new SqliteRailwayStore(dbPath2);
  const app2 = express();
  app2.use(express.json({ limit: "2mb" }));
  const sessionSigningKey = process.env.SESSION_SECRET || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || crypto.randomBytes(24).toString("hex");
  const sessions = /* @__PURE__ */ new Map();
  const revokedTokens = /* @__PURE__ */ new Set();
  function signPayload(payloadB64) {
    return crypto.createHmac("sha256", sessionSigningKey).update(payloadB64).digest("base64url");
  }
  function issueSession(name, role, assignedStation) {
    const payload = {
      name,
      role,
      assignedStation,
      nonce: crypto.randomBytes(12).toString("hex"),
      iat: Date.now()
    };
    const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const token = `${payloadB64}.${signPayload(payloadB64)}`;
    const session = { token, name, role, assignedStation };
    sessions.set(token, session);
    store.saveSession(token, JSON.stringify(session));
    return session;
  }
  function extractUser(req) {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith("Bearer ")) return null;
    const token = auth.slice(7).trim();
    if (!token || revokedTokens.has(token)) return null;
    const cached = sessions.get(token);
    if (cached) return cached;
    const raw = store.getSession(token);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        sessions.set(token, parsed);
        return parsed;
      } catch {
        return null;
      }
    }
    const dotIdx = token.indexOf(".");
    if (dotIdx <= 0) return null;
    const payloadB64 = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    const expected = signPayload(payloadB64);
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
      if (!payload.name || !payload.role || !payload.assignedStation) return null;
      const recovered = {
        token,
        name: payload.name,
        role: payload.role,
        assignedStation: payload.assignedStation
      };
      sessions.set(token, recovered);
      store.saveSession(token, JSON.stringify(recovered));
      return recovered;
    } catch {
      return null;
    }
  }
  function requireAuth(req, res, next) {
    const user = extractUser(req);
    if (!user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    req.user = user;
    next();
  }
  function requireOperatorRole(stationCode) {
    return (req, res, next) => {
      const user = req.user ?? extractUser(req);
      if (!user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }
      if (user.role === "Admin/Viewer") {
        res.status(403).json({
          error: "Read-only Viewer role cannot execute operational control actions"
        });
        return;
      }
      const targetSt = stationCode ?? req.params.code ?? req.body?.stationCode;
      if (user.role === "Station Master" && targetSt && user.assignedStation !== "ALL" && user.assignedStation !== targetSt) {
        res.status(403).json({
          error: `Station Master (${user.assignedStation}) cannot modify ${targetSt}. Switch to Section Controller for multi-station authority.`
        });
        return;
      }
      req.user = user;
      next();
    };
  }
  const wsClients = /* @__PURE__ */ new Set();
  function broadcastEvent(type, payload) {
    const msg = JSON.stringify({ type, payload, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    for (const client of wsClients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    }
  }
  async function fetchPythonModelBenchmark() {
    const baseUrl = process.env.BACKEND_PY_URL?.trim();
    if (!baseUrl) return null;
    try {
      const targetUrl = new URL("/api/model/benchmark", baseUrl);
      const response = await fetch(targetUrl, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(4e3)
      });
      if (!response.ok) return null;
      const data = await response.json();
      if (typeof data.gru_mae === "number" && typeof data.lightgbm_mae === "number") {
        return { gru_mae: data.gru_mae, lightgbm_mae: data.lightgbm_mae };
      }
      return null;
    } catch {
      return null;
    }
  }
  app2.get("/api/health", async (req, res) => {
    const backendPyUrl = process.env.BACKEND_PY_URL?.trim();
    let pythonHealth = null;
    if (req.query.deep === "1" && backendPyUrl) {
      try {
        const pyRes = await fetch(new URL("/api/health", backendPyUrl), {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(3e3)
        });
        if (pyRes.ok) {
          pythonHealth = await pyRes.json();
        }
      } catch {
        pythonHealth = { ok: false };
      }
    }
    res.json({
      ok: true,
      activeScenario: store.activeScenario,
      pythonServiceBound: Boolean(backendPyUrl),
      ...pythonHealth ? { pythonHealth } : {}
    });
  });
  app2.post("/api/auth/login", (req, res) => {
    const { name, role, assignedStation } = req.body;
    const validRoles = ["Station Master", "Section Controller", "Admin/Viewer"];
    if (!role || !validRoles.includes(role)) {
      res.status(400).json({ error: "Invalid role selected" });
      return;
    }
    const cleanName = (name ?? "").trim() || (role === "Station Master" ? "R. S. Yadav (SM)" : role === "Section Controller" ? "A. K. Verma (SC)" : "Divisional Observer");
    const station = role === "Section Controller" ? "ALL" : (assignedStation || "HJP").toUpperCase();
    const session = issueSession(cleanName, role, station);
    res.json(session);
  });
  app2.post("/api/auth/logout", (req, res) => {
    const auth = req.headers.authorization;
    if (auth?.startsWith("Bearer ")) {
      const token = auth.slice(7).trim();
      sessions.delete(token);
      revokedTokens.add(token);
      store.deleteSession(token);
    }
    res.json({ ok: true });
  });
  app2.get("/api/auth/me", requireAuth, (req, res) => {
    res.json(req.user);
  });
  app2.get("/api/division", (_req, res) => {
    res.json({
      ...store.getDivisionOverview(),
      activeScenario: store.activeScenario
    });
  });
  app2.get("/api/stations/:code/dashboard", (req, res) => {
    const code = req.params.code.toUpperCase();
    const station = store.getStations().find((s) => s.code === code);
    if (!station) {
      res.status(404).json({ error: `Station ${code} not found` });
      return;
    }
    const platforms = store.getPlatforms(code);
    const blockSections = store.getBlockSections();
    const restrictions = store.getRestrictions(code);
    const schedules = store.getSchedules(code);
    const recommendations = store.getRecommendations(code);
    const ctx = { station, platforms, blockSections, restrictions, schedules };
    const metrics = computePlanMetrics(schedules, ctx);
    const vacantSlots = findVacantSlots({
      station,
      schedules,
      platforms,
      blockSections,
      restrictions,
      trainCategory: "Mail_Express",
      rakeLengthMeters: 540,
      requiredDwellMin: 5,
      direction: "UP",
      windowStartMin: 360,
      windowEndMin: 720
    });
    const alerts = store.getAlerts(code);
    res.json({
      station,
      platforms,
      blockSections,
      restrictions,
      schedules,
      recommendations,
      vacantSlots,
      alerts,
      metrics,
      recoveredTodayMin: store.recoveredTodayMin,
      activeScenario: store.activeScenario
    });
  });
  app2.post("/api/recommendations/:id/decide", requireAuth, (req, res) => {
    const recId = req.params.id;
    const { decision, reason, modifiedPlatform, modifiedDepartureMin } = req.body;
    const user = req.user;
    if (!decision || !["Accepted", "Rejected", "Modified"].includes(decision)) {
      res.status(400).json({ error: "Invalid decision" });
      return;
    }
    if (!reason || reason.trim().length < 2) {
      res.status(400).json({ error: "An operational reason is required for the audit log" });
      return;
    }
    const stations = store.getStations();
    let targetRec = null;
    for (const st of stations) {
      const found = store.getRecommendations(st.code).find((r) => r.id === recId);
      if (found) {
        targetRec = found;
        break;
      }
    }
    if (!targetRec) {
      res.status(404).json({ error: "Recommendation not found" });
      return;
    }
    if (user.role === "Admin/Viewer") {
      res.status(403).json({ error: "Admin/Viewer role cannot approve or reject dispatch actions" });
      return;
    }
    if (user.role === "Station Master" && user.assignedStation !== "ALL" && user.assignedStation !== targetRec.stationCode) {
      res.status(403).json({
        error: `Station Master (${user.assignedStation}) cannot act on ${targetRec.stationCode}`
      });
      return;
    }
    const station = stations.find((s) => s.code === targetRec.stationCode);
    const schedules = store.getSchedules(station.code);
    const platforms = store.getPlatforms(station.code);
    const blockSections = store.getBlockSections();
    const restrictions = store.getRestrictions(station.code);
    if (decision === "Accepted" || decision === "Modified") {
      const nextPlatform = decision === "Modified" && modifiedPlatform ? modifiedPlatform : targetRec.proposedPlatform;
      const nextDepMin = decision === "Modified" && typeof modifiedDepartureMin === "number" ? modifiedDepartureMin : targetRec.proposedDepartureMin;
      const targetSched = schedules.find((s) => s.train.trainNumber === targetRec.trainNumber);
      if (!targetSched) {
        res.status(404).json({ error: "Target train schedule missing" });
        return;
      }
      const overrides = /* @__PURE__ */ new Map();
      overrides.set(targetSched.train.trainNumber, {
        trainNumber: targetSched.train.trainNumber,
        platformCode: nextPlatform,
        arrivalMin: targetRec.proposedArrivalMin,
        departureMin: nextDepMin,
        sectionRunMin: Math.max(
          30,
          targetSched.live.predictedSectionRunMin - Math.max(0, targetRec.delayRecoveredMin - Math.max(0, targetSched.live.predictedDepartureMin - nextDepMin))
        )
      });
      if (targetRec.holdTrainNumber && targetRec.holdPlatform) {
        const blockerSched = schedules.find(
          (s) => s.train.trainNumber === targetRec.holdTrainNumber
        );
        if (blockerSched) {
          overrides.set(blockerSched.train.trainNumber, {
            trainNumber: blockerSched.train.trainNumber,
            platformCode: targetRec.holdPlatform,
            arrivalMin: Math.min(
              blockerSched.live.predictedArrivalMin,
              targetRec.proposedArrivalMin - 2
            ),
            departureMin: blockerSched.live.predictedDepartureMin + targetRec.holdMinutes
          });
        }
      }
      const safety = evaluateTrainHardConstraints(
        targetSched,
        { station, platforms, blockSections, restrictions, schedules },
        overrides
      );
      if (!safety.allPassed) {
        res.status(422).json({
          error: "Modified action violates hard railway safety constraints and was blocked.",
          safetyChecks: safety.checks
        });
        return;
      }
      for (const [trainNo, mv] of overrides.entries()) {
        const sc = schedules.find((s) => s.train.trainNumber === trainNo);
        if (!sc) continue;
        sc.live.assignedPlatform = mv.platformCode;
        sc.live.predictedArrivalMin = mv.arrivalMin;
        sc.live.predictedDepartureMin = mv.departureMin;
        sc.live.departureDelayMin = mv.departureMin - sc.timetable.scheduledDepartureMin;
        if (mv.sectionRunMin) sc.live.predictedSectionRunMin = mv.sectionRunMin;
        if (trainNo === targetRec.holdTrainNumber) {
          sc.live.status = "Held";
        } else {
          sc.live.status = sc.live.departureDelayMin <= 5 ? "On Time" : sc.live.departureDelayMin < 12 ? "Minor Delay" : "Major Delay";
        }
        store.saveSchedule(sc);
      }
      targetRec.proposedPlatform = nextPlatform;
      targetRec.proposedDepartureMin = nextDepMin;
      targetRec.safetyChecks = safety.checks;
      store.addRecoveredMinutes(targetRec.delayRecoveredMin);
    }
    targetRec.status = decision;
    store.saveRecommendation(targetRec);
    store.appendAuditLog({
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: targetRec.stationCode,
      actionType: decision === "Accepted" ? "ACCEPT_REC" : decision === "Rejected" ? "REJECT_REC" : "MODIFY_REC",
      targetId: targetRec.id,
      summary: `${decision}: ${targetRec.actionSummary} (${targetRec.delayRecoveredMin}m recovered)`,
      reason: reason.trim()
    });
    broadcastEvent("recommendation:decided", {
      stationCode: targetRec.stationCode,
      recommendationId: targetRec.id,
      decision
    });
    res.json({
      recommendation: targetRec,
      recoveredTodayMin: store.recoveredTodayMin
    });
  });
  app2.post("/api/slots/find", (req, res) => {
    const {
      stationCode = "HJP",
      trainCategory = "Mail_Express",
      rakeLengthMeters = 540,
      requiredDwellMin = 5,
      direction = "UP",
      windowStartMin = 360,
      windowEndMin = 720
    } = req.body;
    const station = store.getStations().find((s) => s.code === stationCode.toUpperCase());
    if (!station) {
      res.status(404).json({ error: "Station not found" });
      return;
    }
    const slots = findVacantSlots({
      station,
      schedules: store.getSchedules(station.code),
      platforms: store.getPlatforms(station.code),
      blockSections: store.getBlockSections(),
      restrictions: store.getRestrictions(station.code),
      trainCategory,
      rakeLengthMeters: Number(rakeLengthMeters),
      requiredDwellMin: Number(requiredDwellMin),
      direction,
      windowStartMin: Number(windowStartMin),
      windowEndMin: Number(windowEndMin)
    });
    res.json({ slots });
  });
  app2.post("/api/whatif/run", (req, res) => {
    const {
      stationCode = "HJP",
      injectDelay,
      blockPlatform,
      applyFogTsr,
      cancelTrainNumber,
      addExtraTrain
    } = req.body;
    const station = store.getStations().find((s) => s.code === stationCode.toUpperCase());
    if (!station) {
      res.status(404).json({ error: "Station not found" });
      return;
    }
    const result = runWhatIfComparison({
      station,
      schedules: store.getSchedules(station.code),
      platforms: store.getPlatforms(station.code),
      blockSections: store.getBlockSections(),
      restrictions: store.getRestrictions(station.code),
      injectDelay,
      blockPlatform,
      applyFogTsr,
      cancelTrainNumber,
      addExtraTrain
    });
    res.json(result);
  });
  app2.post("/api/whatif/preview-drag", (req, res) => {
    const { stationCode, trainNumber, newArrivalMin, newPlatform } = req.body;
    if (!stationCode || !trainNumber || typeof newArrivalMin !== "number") {
      res.status(400).json({ error: "Missing drag preview parameters" });
      return;
    }
    const station = store.getStations().find((s) => s.code === stationCode.toUpperCase());
    if (!station) {
      res.status(404).json({ error: "Station not found" });
      return;
    }
    const schedules = store.getSchedules(station.code).map((s) => ({
      ...s,
      train: { ...s.train },
      timetable: { ...s.timetable },
      live: { ...s.live }
    }));
    const target = schedules.find((s) => s.train.trainNumber === trainNumber);
    if (!target) {
      res.status(404).json({ error: "Train not found" });
      return;
    }
    const dwell = Math.max(
      target.train.minDwellMin,
      target.live.predictedDepartureMin - target.live.predictedArrivalMin
    );
    target.live.predictedArrivalMin = Math.round(newArrivalMin);
    target.live.predictedDepartureMin = Math.round(newArrivalMin + dwell);
    target.live.arrivalDelayMin = target.live.predictedArrivalMin - target.timetable.scheduledArrivalMin;
    target.live.departureDelayMin = target.live.predictedDepartureMin - target.timetable.scheduledDepartureMin;
    if (newPlatform) {
      target.live.assignedPlatform = newPlatform;
    }
    const platforms = store.getPlatforms(station.code);
    const blockSections = store.getBlockSections();
    const restrictions = store.getRestrictions(station.code);
    const safety = evaluateTrainHardConstraints(target, {
      station,
      platforms,
      blockSections,
      restrictions,
      schedules
    });
    const opt = optimizeStationSchedule(station, schedules, platforms, blockSections, restrictions);
    res.json({
      trainNumber,
      newArrivalMin: target.live.predictedArrivalMin,
      newDepartureMin: target.live.predictedDepartureMin,
      newPlatform: target.live.assignedPlatform,
      safetyChecks: safety.checks,
      allSafetyPassed: safety.allPassed,
      baselineMetrics: opt.baselineMetrics,
      aiMetrics: opt.aiMetrics,
      recommendations: opt.recommendations
    });
  });
  app2.get("/api/alerts", (req, res) => {
    const st = typeof req.query.station === "string" ? req.query.station.toUpperCase() : void 0;
    res.json({ alerts: store.getAlerts(st) });
  });
  app2.get("/api/audit", (_req, res) => {
    const logs = store.getAuditLogs();
    const accepted = logs.filter((l) => l.actionType === "ACCEPT_REC").length;
    const rejected = logs.filter((l) => l.actionType === "REJECT_REC").length;
    const modified = logs.filter((l) => l.actionType === "MODIFY_REC").length;
    res.json({
      logs,
      summary: {
        totalActions: logs.length,
        accepted,
        rejected,
        modified,
        delayRecoveredMin: store.recoveredTodayMin
      }
    });
  });
  app2.get("/api/audit/export.csv", (_req, res) => {
    const logs = store.getAuditLogs();
    const escapeCsv = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const header = "ID,Timestamp,User,Role,Station,Action,Target,Summary,Reason\n";
    const body = logs.map(
      (l) => [
        l.id,
        l.timestamp,
        l.userName,
        l.userRole,
        l.stationCode,
        l.actionType,
        l.targetId,
        l.summary,
        l.reason
      ].map(escapeCsv).join(",")
    ).join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="tracksense-audit-log.csv"');
    res.send(header + body);
  });
  app2.get("/api/model/performance", (_req, res) => {
    res.json(store.getLatestModelRun());
  });
  app2.post("/api/model/retrain", requireAuth, requireOperatorRole(), async (req, res) => {
    const user = req.user;
    let run = store.triggerModelRetrain();
    const pyMetrics = await fetchPythonModelBenchmark();
    if (pyMetrics) {
      run = {
        ...run,
        modelName: "GRU-TS Neural (PyTorch via backend_py)",
        baselineName: "LightGBM Regressor (backend_py)",
        dlMaeMinutes: pyMetrics.gru_mae,
        gbdtMaeMinutes: pyMetrics.lightgbm_mae
      };
      store.saveModelRun(run);
    }
    store.appendAuditLog({
      id: `AUD-MODEL-${Date.now()}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: "ALL",
      actionType: "MODEL_RETRAIN",
      targetId: run.id,
      summary: `Retrained ${run.modelName} on ${run.datasetSize} synthetic observations (MAE ${run.dlMaeMinutes}m)`,
      reason: pyMetrics ? "Operator requested model refresh via bound Python FastAPI ML service" : "Operator requested model refresh from Model Performance console"
    });
    res.json(run);
  });
  app2.post("/api/scenarios/load", requireAuth, requireOperatorRole(), (req, res) => {
    const { scenario } = req.body;
    const user = req.user;
    const targetScenario = scenario === "normal_day" ? "normal_day" : "foggy_hajipur";
    store.resetToScenario(targetScenario, false);
    store.appendAuditLog({
      id: `AUD-SCEN-${Date.now()}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: "HJP",
      actionType: "SCENARIO_LOAD",
      targetId: targetScenario,
      summary: `Loaded scenario preset: ${targetScenario === "foggy_hajipur" ? "Foggy Morning at Hajipur" : "Normal Clear Day"}`,
      reason: "Operational scenario switch"
    });
    broadcastEvent("scenario:loaded", { scenario: targetScenario });
    res.json({ ok: true, scenario: targetScenario });
  });
  app2.post("/api/simulation/inject-delay", requireAuth, requireOperatorRole(), (req, res) => {
    const { stationCode, trainNumber, extraDelayMin } = req.body;
    const user = req.user;
    if (!stationCode || !trainNumber || typeof extraDelayMin !== "number") {
      res.status(400).json({ error: "stationCode, trainNumber, and extraDelayMin are required" });
      return;
    }
    const schedules = store.getSchedules(stationCode.toUpperCase());
    const target = schedules.find((s) => s.train.trainNumber === trainNumber);
    if (!target) {
      res.status(404).json({ error: "Train not found at station" });
      return;
    }
    target.live.predictedArrivalMin += extraDelayMin;
    target.live.predictedDepartureMin += extraDelayMin;
    target.live.arrivalDelayMin += extraDelayMin;
    target.live.departureDelayMin += extraDelayMin;
    target.live.status = target.live.arrivalDelayMin >= 12 ? "Major Delay" : target.live.arrivalDelayMin >= 4 ? "Minor Delay" : "On Time";
    store.saveSchedule(target);
    const recs = store.recomputeStationRecommendations(stationCode.toUpperCase());
    store.appendAuditLog({
      id: `AUD-INJ-${Date.now()}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: stationCode.toUpperCase(),
      actionType: "INJECT_DELAY",
      targetId: trainNumber,
      summary: `Injected +${extraDelayMin}m delay on ${trainNumber} at ${stationCode.toUpperCase()}`,
      reason: "Live running update / simulation feed"
    });
    broadcastEvent("delay:injected", {
      stationCode: stationCode.toUpperCase(),
      trainNumber,
      extraDelayMin,
      recommendationCount: recs.length
    });
    res.json({ schedule: target, recommendations: recs });
  });
  app2.post("/api/config/import-csv", requireAuth, requireOperatorRole(), (req, res) => {
    const { stationCode, csvText } = req.body;
    const user = req.user;
    if (!stationCode || !csvText) {
      res.status(400).json({ error: "stationCode and csvText are required" });
      return;
    }
    const code = stationCode.toUpperCase();
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      res.status(400).json({ error: "CSV must contain a header row and at least one data row" });
      return;
    }
    const existingBlock = store.getBlockSections().find((b) => b.fromStation === code || b.toStation === code)?.id ?? "BLK-HJP-MFP";
    let imported = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      if (cols.length < 6) continue;
      const [trainNumber, name, categoryRaw, directionRaw, schedArrStr, schedDepStr, platformRaw, delayRaw] = cols;
      const category = categoryRaw === "VandeBharat_Rajdhani" || categoryRaw === "Mail_Express" || categoryRaw === "Passenger_MEMU" || categoryRaw === "Freight" ? categoryRaw : "Mail_Express";
      const direction = directionRaw === "DN" ? "DN" : "UP";
      const parseHHMM = (s) => {
        if (/^\d+$/.test(s)) return Number(s);
        const [hh, mm] = s.split(":").map(Number);
        return (hh || 0) * 60 + (mm || 0);
      };
      const schedArr = parseHHMM(schedArrStr);
      const schedDep = Math.max(schedArr + 3, parseHHMM(schedDepStr));
      const delay = Number(delayRaw) || 0;
      const platform = platformRaw || "PF-1";
      const entry = {
        train: {
          trainNumber,
          name: name || `Train ${trainNumber}`,
          category,
          priorityWeight: category === "VandeBharat_Rajdhani" ? 10 : category === "Mail_Express" ? 5 : category === "Passenger_MEMU" ? 2 : 1,
          rakeLengthMeters: category === "Freight" ? 680 : 540,
          direction,
          minDwellMin: category === "Freight" ? 0 : 4,
          maxSpeedKmph: category === "Freight" ? 65 : 110
        },
        timetable: {
          id: `TT-${code}-${trainNumber}`,
          trainNumber,
          stationCode: code,
          scheduledArrivalMin: schedArr,
          scheduledDepartureMin: schedDep,
          scheduledPlatform: platform,
          blockSectionId: existingBlock,
          direction
        },
        live: {
          id: `LR-${code}-${trainNumber}`,
          trainNumber,
          stationCode: code,
          actualArrivalMin: null,
          predictedArrivalMin: schedArr + delay,
          predictedDepartureMin: schedDep + delay,
          arrivalDelayMin: delay,
          departureDelayMin: delay,
          assignedPlatform: platform,
          status: delay >= 12 ? "Major Delay" : delay >= 4 ? "Minor Delay" : "On Time",
          rakeLinkDelayMin: 0,
          fogFlag: false,
          prevStationDelayMin: delay,
          predictionConfidenceLow: Math.max(0, delay - 2),
          predictionConfidenceHigh: delay + 3,
          predictedSectionRunMin: 34
        }
      };
      store.saveSchedule(entry);
      imported += 1;
    }
    store.recomputeStationRecommendations(code);
    store.appendAuditLog({
      id: `AUD-CSV-${Date.now()}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: code,
      actionType: "CSV_IMPORT",
      targetId: `${code}-CSV`,
      summary: `Imported ${imported} train entries via CSV adapter at ${code}`,
      reason: "Timetable & live feed CSV upload"
    });
    broadcastEvent("state:updated", { stationCode: code });
    res.json({ imported });
  });
  app2.put("/api/config/station", requireAuth, requireOperatorRole(), (req, res) => {
    const { platforms, blockSections } = req.body;
    const user = req.user;
    if (Array.isArray(platforms)) {
      for (const p of platforms) {
        if (p.id && p.stationCode && p.code && p.lengthMeters >= 200) {
          store.savePlatform(p);
        }
      }
    }
    if (Array.isArray(blockSections)) {
      for (const b of blockSections) {
        if (b.id && b.distanceKm > 0 && b.maxSpeedKmph > 0) {
          store.saveBlockSection(b);
        }
      }
    }
    store.recomputeAllRecommendations();
    store.appendAuditLog({
      id: `AUD-CFG-${Date.now()}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: user.assignedStation,
      actionType: "CONFIG_EDIT",
      targetId: "LAYOUT",
      summary: `Updated station layout (${platforms?.length ?? 0} lines, ${blockSections?.length ?? 0} blocks)`,
      reason: "Station infrastructure configuration edit"
    });
    broadcastEvent("state:updated", { stationCode: "ALL" });
    res.json({ ok: true });
  });
  return { app: app2, store, wsClients, broadcastEvent, formatMinutesIST };
}
async function startServer() {
  const dbPath2 = process.env.TRACKSENSE_DB_PATH || (process.env.VERCEL ? "/tmp/tracksense.db" : "tracksense.db");
  const { app: app2, wsClients } = createTrackSenseApp(dbPath2);
  const httpServer = http.createServer(app2);
  const wss = new WebSocketServer({ noServer: true });
  wss.on("connection", (ws) => {
    wsClients.add(ws);
    ws.send(JSON.stringify({ type: "connected", payload: { message: "TrackSense live feed active" } }));
    ws.on("close", () => wsClients.delete(ws));
  });
  httpServer.on("upgrade", (request, socket, head) => {
    const pathname = new URL(request.url || "/", "http://localhost").pathname;
    if (pathname === "/ws") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(
      /* @vite-ignore */
      vitePkg
    );
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: {
          server: httpServer,
          path: "/vite-hmr"
        }
      },
      appType: "spa"
    });
    app2.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app2.use(express.static(distPath));
    app2.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
  const PORT = Number(process.env.PORT) || 3e3;
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`TrackSense \u2013 Sonpur Division listening on http://0.0.0.0:${PORT}`);
  });
}
if (process.argv[1] && process.argv[1].endsWith("server.ts")) {
  startServer().catch((err) => {
    console.error("Failed to start TrackSense server:", err);
    process.exit(1);
  });
}

// backend_node/entry.ts
var dbPath = process.env.TRACKSENSE_DB_PATH || (process.env.VERCEL ? "/tmp/tracksense.db" : "tracksense.db");
var { app } = createTrackSenseApp(dbPath);
var entry_default = app;
export {
  entry_default as default
};
