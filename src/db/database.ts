import { DatabaseSync } from 'node:sqlite';
import {
  SEED_BLOCK_SECTIONS,
  SEED_PLATFORMS,
  SEED_RESTRICTIONS,
  SEED_STATIONS,
  createSeedSchedules,
} from '../data/seedData.ts';
import { getDelayModelRun, predictTrainDelay, retrainDelayModel } from '../engine/delayModel.ts';
import { findVacantSlots, optimizeStationSchedule } from '../engine/optimizer.ts';
import type {
  AlertItem,
  AuditLogEntry,
  BlockSection,
  BlockSectionCongestion,
  DivisionStationSummary,
  ModelRun,
  PlatformLine,
  Recommendation,
  Restriction,
  Station,
  TrainScheduleView,
} from '../types/railway.ts';

/**
 * Clean adapter interface so real CRIS / COA / NTES railway feeds
 * can replace the SQLite/simulated store without changing optimizer or UI contracts.
 */
export interface RailwayDataAdapter {
  getStations(): Station[];
  getBlockSections(): BlockSection[];
  getPlatforms(stationCode?: string): PlatformLine[];
  getRestrictions(stationCode?: string): Restriction[];
  getSchedules(stationCode?: string): TrainScheduleView[];
  saveSchedule(entry: TrainScheduleView): void;
  getRecommendations(stationCode: string): Recommendation[];
  saveRecommendations(stationCode: string, recs: Recommendation[]): void;
  appendAuditLog(entry: AuditLogEntry): void;
  getAuditLogs(): AuditLogEntry[];
}

export class SqliteRailwayStore implements RailwayDataAdapter {
  private db: DatabaseSync;
  public activeScenario: 'foggy_hajipur' | 'normal_day' = 'foggy_hajipur';
  public recoveredTodayMin = 0;

  constructor(dbPath = 'tracksense.db') {
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
    this.seedIfEmpty();
  }

  private initSchema(): void {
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

  private seedIfEmpty(): void {
    const row = this.db.prepare('SELECT COUNT(*) as cnt FROM stations').get() as { cnt: number };
    if (row.cnt === 0) {
      this.resetToScenario('foggy_hajipur', false);
    } else {
      const meta = this.db
        .prepare('SELECT value FROM app_meta WHERE key = ?')
        .get('active_scenario') as { value: string } | undefined;
      if (meta?.value === 'normal_day' || meta?.value === 'foggy_hajipur') {
        this.activeScenario = meta.value;
      }
      const recMin = this.db
        .prepare('SELECT value FROM app_meta WHERE key = ?')
        .get('recovered_today_min') as { value: string } | undefined;
      if (recMin) {
        this.recoveredTodayMin = Number(recMin.value) || 0;
      }
    }
  }

  public resetToScenario(scenario: 'foggy_hajipur' | 'normal_day', clearAudit = false): void {
    this.activeScenario = scenario;
    this.recoveredTodayMin = scenario === 'foggy_hajipur' ? 14 : 9;

    this.db.exec('DELETE FROM stations; DELETE FROM block_sections; DELETE FROM platforms; DELETE FROM restrictions; DELETE FROM schedules; DELETE FROM recommendations;');
    if (clearAudit) {
      this.db.exec('DELETE FROM audit_logs;');
    }

    const insStation = this.db.prepare('INSERT INTO stations (code, data) VALUES (?, ?)');
    for (const s of SEED_STATIONS) {
      insStation.run(s.code, JSON.stringify(s));
    }

    const insBlock = this.db.prepare('INSERT INTO block_sections (id, data) VALUES (?, ?)');
    for (const b of SEED_BLOCK_SECTIONS) {
      insBlock.run(b.id, JSON.stringify(b));
    }

    const insPlat = this.db.prepare('INSERT INTO platforms (id, station_code, data) VALUES (?, ?, ?)');
    for (const p of SEED_PLATFORMS) {
      insPlat.run(p.id, p.stationCode, JSON.stringify(p));
    }

    const insRest = this.db.prepare('INSERT INTO restrictions (id, station_code, data) VALUES (?, ?, ?)');
    for (const r of SEED_RESTRICTIONS) {
      const copy = {
        ...r,
        active: r.id === 'RES-HJP-FOG-TSR' ? scenario === 'foggy_hajipur' : r.active,
      };
      insRest.run(copy.id, copy.stationCode, JSON.stringify(copy));
    }

    const schedules = createSeedSchedules(scenario === 'foggy_hajipur');
    // Enrich predicted delay bounds with DL model
    const insSched = this.db.prepare(
      'INSERT INTO schedules (id, station_code, train_number, data) VALUES (?, ?, ?, ?)'
    );
    for (const sc of schedules) {
      const block = SEED_BLOCK_SECTIONS.find((b) => b.id === sc.timetable.blockSectionId);
      const pred = predictTrainDelay({
        trainNumber: sc.train.trainNumber,
        category: sc.train.category,
        dayOfWeek: 2,
        hour: Math.floor(sc.timetable.scheduledArrivalMin / 60),
        prevStationDelayMin: sc.live.prevStationDelayMin,
        sectionCongestion: scenario === 'foggy_hajipur' && sc.timetable.stationCode === 'HJP' ? 0.78 : 0.35,
        historicalAvgDelayMin: sc.train.category === 'Freight' ? 8 : 4,
        rakeLinkDelayMin: sc.live.rakeLinkDelayMin,
        fogFlag: sc.live.fogFlag,
        activeTsrCount: sc.live.fogFlag ? 1 : 0,
        sectionDistanceKm: block?.distanceKm ?? 54,
        sectionMaxSpeedKmph: block?.maxSpeedKmph ?? 110,
      });
      sc.live.predictionConfidenceLow = Math.max(0, Math.round(sc.live.arrivalDelayMin - 3));
      sc.live.predictionConfidenceHigh = Math.round(
        Math.max(sc.live.arrivalDelayMin + 3, pred.confidenceHighMin)
      );
      insSched.run(sc.timetable.id, sc.timetable.stationCode, sc.train.trainNumber, JSON.stringify(sc));
    }

    this.recomputeAllRecommendations();

    // Seed initial audit log if empty
    const auditCnt = this.db.prepare('SELECT COUNT(*) as cnt FROM audit_logs').get() as { cnt: number };
    if (auditCnt.cnt === 0) {
      this.appendAuditLog({
        id: 'AUD-INIT-1',
        timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
        userName: 'A. K. Verma',
        userRole: 'Section Controller',
        stationCode: 'SEE',
        actionType: 'ACCEPT_REC',
        targetId: 'REC-SEE-12553',
        summary: 'Accepted routing for 12553 Vaishali Superfast via PF-1 at SEE (+14m recovered)',
        reason: 'Clear Gandak Bridge window verified; freight held in UP yard loop.',
      });
    }

    const modelRun = getDelayModelRun();
    this.db
      .prepare('INSERT OR REPLACE INTO model_runs (id, trained_at, data) VALUES (?, ?, ?)')
      .run(modelRun.id, modelRun.trainedAt, JSON.stringify(modelRun));

    this.setMeta('active_scenario', scenario);
    this.setMeta('recovered_today_min', String(this.recoveredTodayMin));
  }

  private setMeta(key: string, value: string): void {
    this.db
      .prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)')
      .run(key, value);
  }

  public getStations(): Station[] {
    const rows = this.db.prepare('SELECT data FROM stations').all() as Array<{ data: string }>;
    return rows.map((r) => JSON.parse(r.data) as Station).sort((a, b) => a.kmMarker - b.kmMarker);
  }

  public getBlockSections(): BlockSection[] {
    const rows = this.db.prepare('SELECT data FROM block_sections').all() as Array<{ data: string }>;
    return rows.map((r) => JSON.parse(r.data) as BlockSection);
  }

  public saveBlockSection(section: BlockSection): void {
    this.db
      .prepare('INSERT OR REPLACE INTO block_sections (id, data) VALUES (?, ?)')
      .run(section.id, JSON.stringify(section));
  }

  public getPlatforms(stationCode?: string): PlatformLine[] {
    const rows = stationCode
      ? (this.db
          .prepare('SELECT data FROM platforms WHERE station_code = ?')
          .all(stationCode) as Array<{ data: string }>)
      : (this.db.prepare('SELECT data FROM platforms').all() as Array<{ data: string }>);
    return rows.map((r) => JSON.parse(r.data) as PlatformLine);
  }

  public savePlatform(platform: PlatformLine): void {
    this.db
      .prepare('INSERT OR REPLACE INTO platforms (id, station_code, data) VALUES (?, ?, ?)')
      .run(platform.id, platform.stationCode, JSON.stringify(platform));
  }

  public getRestrictions(stationCode?: string): Restriction[] {
    const rows = stationCode
      ? (this.db
          .prepare('SELECT data FROM restrictions WHERE station_code = ?')
          .all(stationCode) as Array<{ data: string }>)
      : (this.db.prepare('SELECT data FROM restrictions').all() as Array<{ data: string }>);
    return rows.map((r) => JSON.parse(r.data) as Restriction);
  }

  public saveRestriction(r: Restriction): void {
    this.db
      .prepare('INSERT OR REPLACE INTO restrictions (id, station_code, data) VALUES (?, ?, ?)')
      .run(r.id, r.stationCode, JSON.stringify(r));
  }

  public getSchedules(stationCode?: string): TrainScheduleView[] {
    const rows = stationCode
      ? (this.db
          .prepare('SELECT data FROM schedules WHERE station_code = ?')
          .all(stationCode) as Array<{ data: string }>)
      : (this.db.prepare('SELECT data FROM schedules').all() as Array<{ data: string }>);
    return rows
      .map((r) => JSON.parse(r.data) as TrainScheduleView)
      .sort((a, b) => a.live.predictedArrivalMin - b.live.predictedArrivalMin);
  }

  public saveSchedule(entry: TrainScheduleView): void {
    this.db
      .prepare(
        'INSERT OR REPLACE INTO schedules (id, station_code, train_number, data) VALUES (?, ?, ?, ?)'
      )
      .run(entry.timetable.id, entry.timetable.stationCode, entry.train.trainNumber, JSON.stringify(entry));
  }

  public getRecommendations(stationCode: string): Recommendation[] {
    const rows = this.db
      .prepare('SELECT data FROM recommendations WHERE station_code = ?')
      .all(stationCode) as Array<{ data: string }>;
    return rows.map((r) => JSON.parse(r.data) as Recommendation);
  }

  public saveRecommendations(stationCode: string, recs: Recommendation[]): void {
    this.db.prepare('DELETE FROM recommendations WHERE station_code = ?').run(stationCode);
    const ins = this.db.prepare(
      'INSERT INTO recommendations (id, station_code, data) VALUES (?, ?, ?)'
    );
    for (const rec of recs) {
      ins.run(rec.id, stationCode, JSON.stringify(rec));
    }
  }

  public saveRecommendation(rec: Recommendation): void {
    this.db
      .prepare('INSERT OR REPLACE INTO recommendations (id, station_code, data) VALUES (?, ?, ?)')
      .run(rec.id, rec.stationCode, JSON.stringify(rec));
  }

  public recomputeStationRecommendations(stationCode: string): Recommendation[] {
    const station = this.getStations().find((s) => s.code === stationCode);
    if (!station) return [];
    const existing = this.getRecommendations(stationCode);
    const decidedMap = new Map(
      existing.filter((r) => r.status !== 'Pending').map((r) => [r.id, r])
    );

    const opt = optimizeStationSchedule(
      station,
      this.getSchedules(stationCode),
      this.getPlatforms(stationCode),
      this.getBlockSections(),
      this.getRestrictions(stationCode)
    );

    // Preserve already decided recommendations, refresh pending ones
    const merged: Recommendation[] = opt.recommendations.map((r) => {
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

  public recomputeAllRecommendations(): void {
    for (const st of this.getStations()) {
      this.recomputeStationRecommendations(st.code);
    }
  }

  public appendAuditLog(entry: AuditLogEntry): void {
    this.db
      .prepare('INSERT INTO audit_logs (id, timestamp, station_code, data) VALUES (?, ?, ?, ?)')
      .run(entry.id, entry.timestamp, entry.stationCode, JSON.stringify(entry));
  }

  public getAuditLogs(): AuditLogEntry[] {
    const rows = this.db
      .prepare('SELECT data FROM audit_logs ORDER BY timestamp DESC LIMIT 250')
      .all() as Array<{ data: string }>;
    return rows.map((r) => JSON.parse(r.data) as AuditLogEntry);
  }

  public addRecoveredMinutes(mins: number): void {
    this.recoveredTodayMin += Math.max(0, Math.round(mins));
    this.setMeta('recovered_today_min', String(this.recoveredTodayMin));
  }

  public getLatestModelRun(): ModelRun {
    const row = this.db
      .prepare('SELECT data FROM model_runs ORDER BY trained_at DESC LIMIT 1')
      .get() as { data: string } | undefined;
    if (row) return JSON.parse(row.data) as ModelRun;
    return getDelayModelRun();
  }

  public saveSession(token: string, dataJson: string): void {
    this.db
      .prepare('INSERT OR REPLACE INTO sessions (token, data) VALUES (?, ?)')
      .run(token, dataJson);
  }

  public getSession(token: string): string | null {
    const row = this.db
      .prepare('SELECT data FROM sessions WHERE token = ?')
      .get(token) as { data: string } | undefined;
    return row?.data ?? null;
  }

  public deleteSession(token: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }

  public saveModelRun(run: ModelRun): void {
    this.db
      .prepare('INSERT OR REPLACE INTO model_runs (id, trained_at, data) VALUES (?, ?, ?)')
      .run(run.id, run.trainedAt, JSON.stringify(run));
  }

  public triggerModelRetrain(): ModelRun {
    const run = retrainDelayModel(Date.now() % 100000);
    this.saveModelRun(run);
    return run;
  }

  public getAlerts(stationCode?: string): AlertItem[] {
    const stations = stationCode
      ? this.getStations().filter((s) => s.code === stationCode)
      : this.getStations();
    const blockSections = this.getBlockSections();
    const alerts: AlertItem[] = [];

    for (const st of stations) {
      const schedules = this.getSchedules(st.code);
      const recs = this.getRecommendations(st.code);
      const pendingRecs = recs.filter((r) => r.status === 'Pending');
      const plats = this.getPlatforms(st.code);

      // Platform overlaps / conflicts in morning window
      for (let i = 0; i < schedules.length; i++) {
        for (let j = i + 1; j < schedules.length; j++) {
          const a = schedules[i];
          const b = schedules[j];
          if (
            a.live.assignedPlatform === b.live.assignedPlatform &&
            a.live.predictedArrivalMin < b.live.predictedDepartureMin &&
            a.live.predictedDepartureMin > b.live.predictedArrivalMin
          ) {
            alerts.push({
              id: `ALT-CONF-${st.code}-${a.train.trainNumber}-${b.train.trainNumber}`,
              stationCode: st.code,
              severity: 'critical',
              type: 'CONFLICT',
              title: `Platform clash on ${a.live.assignedPlatform} at ${st.code}`,
              description: `${a.train.trainNumber} (${a.train.name}) overlaps ${b.train.trainNumber} — ${pendingRecs.length > 0 ? 'AI recovery ready' : 'requires manual routing'}.`,
              timeMin: a.live.predictedArrivalMin,
              trainNumber: a.train.trainNumber,
            });
          }
        }
      }

      // Rake-link risk
      for (const s of schedules) {
        if (s.live.rakeLinkDelayMin >= 8) {
          alerts.push({
            id: `ALT-RAKE-${st.code}-${s.train.trainNumber}`,
            stationCode: st.code,
            severity: 'warning',
            type: 'RAKE_LINK_RISK',
            title: `Incoming rake-link delay on ${s.train.trainNumber}`,
            description: `Incoming link ${s.train.rakeLinkTrain ?? 'pair'} late by +${s.live.rakeLinkDelayMin} min, pushing arrival delay to +${s.live.arrivalDelayMin} min.`,
            timeMin: s.live.predictedArrivalMin,
            trainNumber: s.train.trainNumber,
          });
        }
      }

      // Platform capacity shortage warning if >= 3 trains within 45 min
      const windowTrains = schedules.filter(
        (s) => s.live.predictedArrivalMin >= 360 && s.live.predictedArrivalMin <= 435
      );
      if (windowTrains.length >= plats.length) {
        alerts.push({
          id: `ALT-CAP-${st.code}`,
          stationCode: st.code,
          severity: 'warning',
          type: 'PLATFORM_SHORTAGE',
          title: `Peak morning yard congestion at ${st.code}`,
          description: `${windowTrains.length} trains converging in 75-min fog window across ${plats.length} lines/loops.`,
          timeMin: 385,
          trainNumber: windowTrains[0]?.train.trainNumber ?? '',
        });
      }

      // Active TSR impact
      for (const r of this.getRestrictions(st.code)) {
        if (!r.active || r.type !== 'TSR') continue;
        const blk = blockSections.find((b) => b.id === r.blockSectionId);
        alerts.push({
          id: `ALT-TSR-${r.id}`,
          stationCode: st.code,
          severity: 'info',
          type: 'TSR_IMPACT',
          title: `${r.title} (${st.code})`,
          description: `Caps ${blk?.name ?? st.name} at ${r.speedLimitKmph} km/h; included in all AI safety checks.`,
          timeMin: r.startMin,
          trainNumber: 'ALL',
        });
      }
    }

    return alerts.sort((a, b) => {
      const sevOrder = { critical: 0, warning: 1, info: 2 };
      return sevOrder[a.severity] - sevOrder[b.severity] || a.timeMin - b.timeMin;
    });
  }

  public getDivisionOverview(): {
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
  } {
    const stations = this.getStations();
    const blocks = this.getBlockSections();
    const allSchedules = this.getSchedules();
    const allRestrictions = this.getRestrictions();
    const allPlatforms = this.getPlatforms();

    const stationSummaries: DivisionStationSummary[] = stations.map((st) => {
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
        trainCategory: 'Mail_Express',
        rakeLengthMeters: 540,
        requiredDwellMin: 5,
        direction: 'UP',
        windowStartMin: 360,
        windowEndMin: 600,
      });

      const peakTrains = sc.filter(
        (s) => s.live.predictedArrivalMin >= 360 && s.live.predictedDepartureMin <= 600
      );
      const busyMinutes = peakTrains.reduce(
        (acc, s) =>
          acc + Math.max(18, s.live.predictedDepartureMin - s.live.predictedArrivalMin + 14),
        0
      );
      const utilPct = Math.min(98, Math.round((busyMinutes / Math.max(1, plats.length * 180)) * 100));
      const activeConflicts = opt.baselineMetrics.hardViolations;

      let congestion: 'green' | 'amber' | 'red' = 'green';
      if (activeConflicts > 0 || opt.baselineMetrics.punctualityPct < 68) congestion = 'red';
      else if (opt.baselineMetrics.totalRawDelayMin > 20 || opt.baselineMetrics.punctualityPct < 88) congestion = 'amber';

      return {
        station: st,
        avgSpeedKmph: opt.baselineMetrics.avgSectionSpeedKmph,
        punctualityPct: opt.baselineMetrics.punctualityPct,
        totalDelayMin: opt.baselineMetrics.totalRawDelayMin,
        delayRecoveredMin: st.code === 'HJP' ? this.recoveredTodayMin : Math.round(opt.recommendations.reduce((a, r) => a + r.delayRecoveredMin, 0)),
        platformUtilizationPct: utilPct,
        vacantSlotsNext4h: slots.length,
        activeConflicts,
        congestion,
      };
    });

    const blockCongestions: BlockSectionCongestion[] = blocks.map((blk) => {
      const sc = allSchedules.filter((s) => s.timetable.blockSectionId === blk.id);
      let dist = 0;
      let hrs = 0;
      for (const s of sc) {
        if (s.live.predictedSectionRunMin > 0) {
          dist += blk.distanceKm;
          hrs += s.live.predictedSectionRunMin / 60;
        }
      }
      const avgSpeed = hrs > 0 ? Math.round((dist / hrs) * 10) / 10 : blk.maxSpeedKmph;
      const hasActiveTsr = allRestrictions.some(
        (r) => r.active && r.type === 'TSR' && r.blockSectionId === blk.id
      );
      const hasActiveBlock = allRestrictions.some(
        (r) => r.active && (r.type === 'TrafficBlock' || r.type === 'EngineeringBlock') && r.blockSectionId === blk.id
      );
      const ratio = avgSpeed / blk.maxSpeedKmph;
      const congestion: 'green' | 'amber' | 'red' =
        hasActiveBlock || ratio < 0.65 ? 'red' : ratio < 0.85 || hasActiveTsr ? 'amber' : 'green';

      return {
        section: blk,
        activeTrains: sc.length,
        avgSpeedKmph: avgSpeed,
        congestion,
        hasActiveBlock,
        hasActiveTsr,
      };
    });

    const avgSpeedKmph =
      Math.round(
        (stationSummaries.reduce((a, s) => a + s.avgSpeedKmph, 0) /
          Math.max(1, stationSummaries.length)) *
          10
      ) / 10;
    const punctualityPct =
      Math.round(
        (stationSummaries.reduce((a, s) => a + s.punctualityPct, 0) /
          Math.max(1, stationSummaries.length)) *
          10
      ) / 10;
    const totalDelayMin = stationSummaries.reduce((a, s) => a + s.totalDelayMin, 0);
    const platformUtilizationPct = Math.round(
      stationSummaries.reduce((a, s) => a + s.platformUtilizationPct, 0) /
        Math.max(1, stationSummaries.length)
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
        vacantSlotsNext4h,
      },
    };
  }
}
