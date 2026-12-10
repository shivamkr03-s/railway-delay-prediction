export type UserRole = 'Station Master' | 'Section Controller' | 'Admin/Viewer';

export interface UserSession {
  token: string;
  name: string;
  role: UserRole;
  assignedStation: string; // stationCode or 'ALL'
}

export type TrainCategory =
  | 'VandeBharat_Rajdhani'
  | 'Mail_Express'
  | 'Passenger_MEMU'
  | 'Freight';

export type Direction = 'UP' | 'DN';

export type TrainStatus =
  | 'On Time'
  | 'Minor Delay'
  | 'Major Delay'
  | 'Held'
  | 'Departed'
  | 'Scheduled';

export interface Station {
  code: string;
  name: string;
  division: string;
  divisionListNote: string;
  kmMarker: number;
  x: number;
  y: number;
  minHeadwayMin: number;
  throatConflictMin: number;
}

export interface PlatformLine {
  id: string;
  stationCode: string;
  code: string;
  name: string;
  lineType: 'platform' | 'loop' | 'main';
  lengthMeters: number;
  direction: 'UP' | 'DN' | 'BOTH';
  throatGroup: 'NORTH' | 'SOUTH' | 'SHARED';
}

export interface BlockSection {
  id: string;
  fromStation: string;
  toStation: string;
  name: string;
  distanceKm: number;
  maxSpeedKmph: number;
  trackType: 'single' | 'double';
  minHeadwayMin: number;
}

export interface Train {
  trainNumber: string;
  name: string;
  category: TrainCategory;
  priorityWeight: number; // 10, 5, 2, 1
  rakeLengthMeters: number;
  direction: Direction;
  minDwellMin: number;
  maxSpeedKmph: number;
  rakeLinkTrain?: string | null;
}

export interface TimetableEntry {
  id: string;
  trainNumber: string;
  stationCode: string;
  scheduledArrivalMin: number;
  scheduledDepartureMin: number;
  scheduledPlatform: string;
  blockSectionId: string;
  direction: Direction;
}

export interface LiveRunning {
  id: string;
  trainNumber: string;
  stationCode: string;
  actualArrivalMin: number | null;
  predictedArrivalMin: number;
  predictedDepartureMin: number;
  arrivalDelayMin: number;
  departureDelayMin: number;
  assignedPlatform: string;
  status: TrainStatus;
  rakeLinkDelayMin: number;
  fogFlag: boolean;
  prevStationDelayMin: number;
  predictionConfidenceLow: number;
  predictionConfidenceHigh: number;
  predictedSectionRunMin: number;
}

export interface TrainScheduleView {
  train: Train;
  timetable: TimetableEntry;
  live: LiveRunning;
}

export interface Occupancy {
  id: string;
  stationCode: string;
  platformCode: string;
  blockSectionId: string;
  trainNumber: string;
  arrivalMin: number;
  departureMin: number;
  blockExitMin: number;
  direction: Direction;
}

export interface Restriction {
  id: string;
  stationCode: string;
  blockSectionId: string | null;
  platformCode: string | null;
  type: 'TSR' | 'TrafficBlock' | 'EngineeringBlock';
  title: string;
  startMin: number;
  endMin: number;
  speedLimitKmph: number | null;
  active: boolean;
}

export interface SafetyCheckItem {
  constraintKey:
    | 'ONE_TRAIN_PER_LINE'
    | 'MIN_HEADWAY'
    | 'PLATFORM_LENGTH'
    | 'MIN_DWELL'
    | 'POINT_CONFLICT'
    | 'TRAFFIC_BLOCK'
    | 'TSR_SPEED'
    | 'MAX_SECTION_SPEED';
  label: string;
  passed: boolean;
  detail: string;
}

export type RecommendationStatus = 'Pending' | 'Accepted' | 'Rejected' | 'Modified';

export interface Recommendation {
  id: string;
  stationCode: string;
  trainNumber: string;
  affectedTrainNumber: string | null;
  actionSummary: string;
  plainExplanation: string;
  proposedPlatform: string;
  proposedArrivalMin: number;
  proposedDepartureMin: number;
  holdTrainNumber: string | null;
  holdMinutes: number;
  holdPlatform: string | null;
  delayRecoveredMin: number;
  knockOnDelayMin: number;
  weightedBenefit: number;
  confidencePct: number;
  status: RecommendationStatus;
  safetyChecks: SafetyCheckItem[];
  allSafetyPassed: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userName: string;
  userRole: UserRole;
  stationCode: string;
  actionType: 'ACCEPT_REC' | 'REJECT_REC' | 'MODIFY_REC' | 'INJECT_DELAY' | 'CONFIG_EDIT' | 'CSV_IMPORT' | 'SCENARIO_LOAD' | 'MODEL_RETRAIN';
  targetId: string;
  summary: string;
  reason: string;
}

export interface ModelFeatureImportance {
  feature: string;
  importancePct: number;
}

export interface ModelSamplePoint {
  label: string;
  actualDelayMin: number;
  dlPredictedMin: number;
  gbdtPredictedMin: number;
}

export interface ModelRun {
  id: string;
  modelName: string;
  baselineName: string;
  trainedAt: string;
  datasetSize: number;
  dlMaeMinutes: number;
  dlRmseMinutes: number;
  gbdtMaeMinutes: number;
  gbdtRmseMinutes: number;
  r2Score: number;
  featureImportances: ModelFeatureImportance[];
  samplePredictions: ModelSamplePoint[];
}

export interface VacantSlot {
  id: string;
  stationCode: string;
  platformCode: string;
  platformName: string;
  lineType: 'platform' | 'loop' | 'main';
  lengthMeters: number;
  startMin: number;
  endMin: number;
  durationMin: number;
  safetyMarginMin: number;
  estimatedImpactMin: number;
  rankScore: number;
  safetyChecks: SafetyCheckItem[];
}

export interface AlertItem {
  id: string;
  stationCode: string;
  severity: 'critical' | 'warning' | 'info';
  type: 'CONFLICT' | 'PLATFORM_SHORTAGE' | 'RAKE_LINK_RISK' | 'TSR_IMPACT';
  title: string;
  description: string;
  timeMin: number;
  trainNumber: string;
}

export interface PlanMetrics {
  totalWeightedDelay: number;
  totalRawDelayMin: number;
  avgSectionSpeedKmph: number;
  punctualityPct: number;
  throughputTrains: number;
  hardViolations: number;
}

export interface WhatIfResult {
  baseline: PlanMetrics;
  aiPlan: PlanMetrics;
  delayRecoveredMin: number;
  speedGainKmph: number;
  recommendations: Recommendation[];
  aiSchedules: TrainScheduleView[];
}

export interface DivisionStationSummary {
  station: Station;
  avgSpeedKmph: number;
  punctualityPct: number;
  totalDelayMin: number;
  delayRecoveredMin: number;
  platformUtilizationPct: number;
  vacantSlotsNext4h: number;
  activeConflicts: number;
  congestion: 'green' | 'amber' | 'red';
}

export interface BlockSectionCongestion {
  section: BlockSection;
  activeTrains: number;
  avgSpeedKmph: number;
  congestion: 'green' | 'amber' | 'red';
  hasActiveBlock: boolean;
  hasActiveTsr: boolean;
}
