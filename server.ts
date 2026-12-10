import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { SqliteRailwayStore } from './src/db/database.ts';
import { evaluateTrainHardConstraints } from './src/engine/constraints.ts';
import {
  computePlanMetrics,
  findVacantSlots,
  formatMinutesIST,
  optimizeStationSchedule,
  runWhatIfComparison,
} from './src/engine/optimizer.ts';
import type {
  BlockSection,
  PlatformLine,
  TrainCategory,
  TrainScheduleView,
  UserRole,
  UserSession,
} from './src/types/railway.ts';

export function createTrackSenseApp(dbPath = 'tracksense.db') {
  const store = new SqliteRailwayStore(dbPath);
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Session registry backed by SQLite + memory cache + HMAC fallback across serverless instances
  const sessionSigningKey =
    process.env.SESSION_SECRET ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    crypto.randomBytes(24).toString('hex');
  const sessions = new Map<string, UserSession>();
  const revokedTokens = new Set<string>();

  function signPayload(payloadB64: string): string {
    return crypto.createHmac('sha256', sessionSigningKey).update(payloadB64).digest('base64url');
  }

  function issueSession(name: string, role: UserRole, assignedStation: string): UserSession {
    const payload = {
      name,
      role,
      assignedStation,
      nonce: crypto.randomBytes(12).toString('hex'),
      iat: Date.now(),
    };
    const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const token = `${payloadB64}.${signPayload(payloadB64)}`;
    const session: UserSession = { token, name, role, assignedStation };
    sessions.set(token, session);
    store.saveSession(token, JSON.stringify(session));
    return session;
  }

  function extractUser(req: Request): UserSession | null {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) return null;
    const token = auth.slice(7).trim();
    if (!token || revokedTokens.has(token)) return null;
    const cached = sessions.get(token);
    if (cached) return cached;
    const raw = store.getSession(token);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as UserSession;
        sessions.set(token, parsed);
        return parsed;
      } catch {
        return null;
      }
    }
    const dotIdx = token.indexOf('.');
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
      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        name?: string;
        role?: UserRole;
        assignedStation?: string;
      };
      if (!payload.name || !payload.role || !payload.assignedStation) return null;
      const recovered: UserSession = {
        token,
        name: payload.name,
        role: payload.role,
        assignedStation: payload.assignedStation,
      };
      sessions.set(token, recovered);
      store.saveSession(token, JSON.stringify(recovered));
      return recovered;
    } catch {
      return null;
    }
  }

  function requireAuth(req: Request, res: Response, next: NextFunction): void {
    const user = extractUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    (req as Request & { user?: UserSession }).user = user;
    next();
  }

  function requireOperatorRole(stationCode?: string) {
    return (req: Request, res: Response, next: NextFunction): void => {
      const user = (req as Request & { user?: UserSession }).user ?? extractUser(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      if (user.role === 'Admin/Viewer') {
        res.status(403).json({
          error: 'Read-only Viewer role cannot execute operational control actions',
        });
        return;
      }
      const targetSt = stationCode ?? req.params.code ?? (req.body?.stationCode as string | undefined);
      if (
        user.role === 'Station Master' &&
        targetSt &&
        user.assignedStation !== 'ALL' &&
        user.assignedStation !== targetSt
      ) {
        res.status(403).json({
          error: `Station Master (${user.assignedStation}) cannot modify ${targetSt}. Switch to Section Controller for multi-station authority.`,
        });
        return;
      }
      (req as Request & { user?: UserSession }).user = user;
      next();
    };
  }

  const wsClients = new Set<WebSocket>();
  function broadcastEvent(type: string, payload: unknown): void {
    const msg = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
    for (const client of wsClients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    }
  }

  async function fetchPythonModelBenchmark(): Promise<{
    gru_mae: number;
    lightgbm_mae: number;
  } | null> {
    const baseUrl = process.env.BACKEND_PY_URL?.trim();
    if (!baseUrl) return null;
    try {
      const targetUrl = new URL('/api/model/benchmark', baseUrl);
      const response = await fetch(targetUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) return null;
      const data = (await response.json()) as { gru_mae?: number; lightgbm_mae?: number };
      if (typeof data.gru_mae === 'number' && typeof data.lightgbm_mae === 'number') {
        return { gru_mae: data.gru_mae, lightgbm_mae: data.lightgbm_mae };
      }
      return null;
    } catch {
      return null;
    }
  }

  // Health
  app.get('/api/health', async (req, res) => {
    const backendPyUrl = process.env.BACKEND_PY_URL?.trim();
    let pythonHealth: unknown = null;
    if (req.query.deep === '1' && backendPyUrl) {
      try {
        const pyRes = await fetch(new URL('/api/health', backendPyUrl), {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(3000),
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
      ...(pythonHealth ? { pythonHealth } : {}),
    });
  });

  // Auth
  app.post('/api/auth/login', (req, res) => {
    const { name, role, assignedStation } = req.body as {
      name?: string;
      role?: UserRole;
      assignedStation?: string;
    };
    const validRoles: UserRole[] = ['Station Master', 'Section Controller', 'Admin/Viewer'];
    if (!role || !validRoles.includes(role)) {
      res.status(400).json({ error: 'Invalid role selected' });
      return;
    }
    const cleanName = (name ?? '').trim() || (role === 'Station Master' ? 'R. S. Yadav (SM)' : role === 'Section Controller' ? 'A. K. Verma (SC)' : 'Divisional Observer');
    const station =
      role === 'Section Controller' ? 'ALL' : (assignedStation || 'HJP').toUpperCase();
    const session = issueSession(cleanName, role, station);
    res.json(session);
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) {
      const token = auth.slice(7).trim();
      sessions.delete(token);
      revokedTokens.add(token);
      store.deleteSession(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json((req as Request & { user: UserSession }).user);
  });

  // Division Overview
  app.get('/api/division', (_req, res) => {
    res.json({
      ...store.getDivisionOverview(),
      activeScenario: store.activeScenario,
    });
  });

  // Station Dashboard (full state for a station)
  app.get('/api/stations/:code/dashboard', (req, res) => {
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
      trainCategory: 'Mail_Express',
      rakeLengthMeters: 540,
      requiredDwellMin: 5,
      direction: 'UP',
      windowStartMin: 360,
      windowEndMin: 720,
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
      activeScenario: store.activeScenario,
    });
  });

  // Decide on a Recommendation (Accept / Reject / Modify)
  app.post('/api/recommendations/:id/decide', requireAuth, (req, res) => {
    const recId = req.params.id;
    const { decision, reason, modifiedPlatform, modifiedDepartureMin } = req.body as {
      decision?: 'Accepted' | 'Rejected' | 'Modified';
      reason?: string;
      modifiedPlatform?: string;
      modifiedDepartureMin?: number;
    };
    const user = (req as Request & { user: UserSession }).user;

    if (!decision || !['Accepted', 'Rejected', 'Modified'].includes(decision)) {
      res.status(400).json({ error: 'Invalid decision' });
      return;
    }
    if (!reason || reason.trim().length < 2) {
      res.status(400).json({ error: 'An operational reason is required for the audit log' });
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
      res.status(404).json({ error: 'Recommendation not found' });
      return;
    }

    // Check role + station permission
    if (user.role === 'Admin/Viewer') {
      res.status(403).json({ error: 'Admin/Viewer role cannot approve or reject dispatch actions' });
      return;
    }
    if (
      user.role === 'Station Master' &&
      user.assignedStation !== 'ALL' &&
      user.assignedStation !== targetRec.stationCode
    ) {
      res.status(403).json({
        error: `Station Master (${user.assignedStation}) cannot act on ${targetRec.stationCode}`,
      });
      return;
    }

    const station = stations.find((s) => s.code === targetRec!.stationCode)!;
    const schedules = store.getSchedules(station.code);
    const platforms = store.getPlatforms(station.code);
    const blockSections = store.getBlockSections();
    const restrictions = store.getRestrictions(station.code);

    if (decision === 'Accepted' || decision === 'Modified') {
      const nextPlatform =
        decision === 'Modified' && modifiedPlatform
          ? modifiedPlatform
          : targetRec.proposedPlatform;
      const nextDepMin =
        decision === 'Modified' && typeof modifiedDepartureMin === 'number'
          ? modifiedDepartureMin
          : targetRec.proposedDepartureMin;

      const targetSched = schedules.find((s) => s.train.trainNumber === targetRec!.trainNumber);
      if (!targetSched) {
        res.status(404).json({ error: 'Target train schedule missing' });
        return;
      }

      const overrides = new Map();
      overrides.set(targetSched.train.trainNumber, {
        trainNumber: targetSched.train.trainNumber,
        platformCode: nextPlatform,
        arrivalMin: targetRec.proposedArrivalMin,
        departureMin: nextDepMin,
        sectionRunMin: Math.max(
          30,
          targetSched.live.predictedSectionRunMin -
            Math.max(0, targetRec.delayRecoveredMin - Math.max(0, targetSched.live.predictedDepartureMin - nextDepMin))
        ),
      });

      if (targetRec.holdTrainNumber && targetRec.holdPlatform) {
        const blockerSched = schedules.find(
          (s) => s.train.trainNumber === targetRec!.holdTrainNumber
        );
        if (blockerSched) {
          overrides.set(blockerSched.train.trainNumber, {
            trainNumber: blockerSched.train.trainNumber,
            platformCode: targetRec.holdPlatform,
            arrivalMin: Math.min(
              blockerSched.live.predictedArrivalMin,
              targetRec.proposedArrivalMin - 2
            ),
            departureMin: blockerSched.live.predictedDepartureMin + targetRec.holdMinutes,
          });
        }
      }

      // Hard-constraint verification BEFORE committing any modified or accepted move!
      const safety = evaluateTrainHardConstraints(
        targetSched,
        { station, platforms, blockSections, restrictions, schedules },
        overrides
      );
      if (!safety.allPassed) {
        res.status(422).json({
          error: 'Modified action violates hard railway safety constraints and was blocked.',
          safetyChecks: safety.checks,
        });
        return;
      }

      // Commit updates to schedules
      for (const [trainNo, mv] of overrides.entries()) {
        const sc = schedules.find((s) => s.train.trainNumber === trainNo);
        if (!sc) continue;
        sc.live.assignedPlatform = mv.platformCode;
        sc.live.predictedArrivalMin = mv.arrivalMin;
        sc.live.predictedDepartureMin = mv.departureMin;
        sc.live.departureDelayMin = mv.departureMin - sc.timetable.scheduledDepartureMin;
        if (mv.sectionRunMin) sc.live.predictedSectionRunMin = mv.sectionRunMin;
        if (trainNo === targetRec.holdTrainNumber) {
          sc.live.status = 'Held';
        } else {
          sc.live.status =
            sc.live.departureDelayMin <= 5
              ? 'On Time'
              : sc.live.departureDelayMin < 12
              ? 'Minor Delay'
              : 'Major Delay';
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
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: targetRec.stationCode,
      actionType:
        decision === 'Accepted'
          ? 'ACCEPT_REC'
          : decision === 'Rejected'
          ? 'REJECT_REC'
          : 'MODIFY_REC',
      targetId: targetRec.id,
      summary: `${decision}: ${targetRec.actionSummary} (${targetRec.delayRecoveredMin}m recovered)`,
      reason: reason.trim(),
    });

    broadcastEvent('recommendation:decided', {
      stationCode: targetRec.stationCode,
      recommendationId: targetRec.id,
      decision,
    });

    res.json({
      recommendation: targetRec,
      recoveredTodayMin: store.recoveredTodayMin,
    });
  });

  // Vacant Slot Finder
  app.post('/api/slots/find', (req, res) => {
    const {
      stationCode = 'HJP',
      trainCategory = 'Mail_Express',
      rakeLengthMeters = 540,
      requiredDwellMin = 5,
      direction = 'UP',
      windowStartMin = 360,
      windowEndMin = 720,
    } = req.body as {
      stationCode?: string;
      trainCategory?: TrainCategory;
      rakeLengthMeters?: number;
      requiredDwellMin?: number;
      direction?: 'UP' | 'DN';
      windowStartMin?: number;
      windowEndMin?: number;
    };

    const station = store.getStations().find((s) => s.code === stationCode.toUpperCase());
    if (!station) {
      res.status(404).json({ error: 'Station not found' });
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
      windowEndMin: Number(windowEndMin),
    });

    res.json({ slots });
  });

  // What-If Simulator
  app.post('/api/whatif/run', (req, res) => {
    const {
      stationCode = 'HJP',
      injectDelay,
      blockPlatform,
      applyFogTsr,
      cancelTrainNumber,
      addExtraTrain,
    } = req.body as {
      stationCode?: string;
      injectDelay?: { trainNumber: string; extraDelayMin: number } | null;
      blockPlatform?: { platformCode: string; startMin: number; endMin: number } | null;
      applyFogTsr?: { speedLimitKmph: number; startMin: number; endMin: number } | null;
      cancelTrainNumber?: string | null;
      addExtraTrain?: {
        trainNumber: string;
        category: TrainCategory;
        arrivalMin: number;
        dwellMin: number;
        platformCode: string;
        direction: 'UP' | 'DN';
      } | null;
    };

    const station = store.getStations().find((s) => s.code === stationCode.toUpperCase());
    if (!station) {
      res.status(404).json({ error: 'Station not found' });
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
      addExtraTrain,
    });

    res.json(result);
  });

  // Drag-to-Preview on Time-Space Gantt
  app.post('/api/whatif/preview-drag', (req, res) => {
    const { stationCode, trainNumber, newArrivalMin, newPlatform } = req.body as {
      stationCode?: string;
      trainNumber?: string;
      newArrivalMin?: number;
      newPlatform?: string;
    };

    if (!stationCode || !trainNumber || typeof newArrivalMin !== 'number') {
      res.status(400).json({ error: 'Missing drag preview parameters' });
      return;
    }

    const station = store.getStations().find((s) => s.code === stationCode.toUpperCase());
    if (!station) {
      res.status(404).json({ error: 'Station not found' });
      return;
    }

    const schedules = store.getSchedules(station.code).map((s) => ({
      ...s,
      train: { ...s.train },
      timetable: { ...s.timetable },
      live: { ...s.live },
    }));
    const target = schedules.find((s) => s.train.trainNumber === trainNumber);
    if (!target) {
      res.status(404).json({ error: 'Train not found' });
      return;
    }

    const dwell = Math.max(
      target.train.minDwellMin,
      target.live.predictedDepartureMin - target.live.predictedArrivalMin
    );
    target.live.predictedArrivalMin = Math.round(newArrivalMin);
    target.live.predictedDepartureMin = Math.round(newArrivalMin + dwell);
    target.live.arrivalDelayMin =
      target.live.predictedArrivalMin - target.timetable.scheduledArrivalMin;
    target.live.departureDelayMin =
      target.live.predictedDepartureMin - target.timetable.scheduledDepartureMin;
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
      schedules,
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
      recommendations: opt.recommendations,
    });
  });

  // Alerts
  app.get('/api/alerts', (req, res) => {
    const st = typeof req.query.station === 'string' ? req.query.station.toUpperCase() : undefined;
    res.json({ alerts: store.getAlerts(st) });
  });

  // Audit Log + CSV Export
  app.get('/api/audit', (_req, res) => {
    const logs = store.getAuditLogs();
    const accepted = logs.filter((l) => l.actionType === 'ACCEPT_REC').length;
    const rejected = logs.filter((l) => l.actionType === 'REJECT_REC').length;
    const modified = logs.filter((l) => l.actionType === 'MODIFY_REC').length;
    res.json({
      logs,
      summary: {
        totalActions: logs.length,
        accepted,
        rejected,
        modified,
        delayRecoveredMin: store.recoveredTodayMin,
      },
    });
  });

  app.get('/api/audit/export.csv', (_req, res) => {
    const logs = store.getAuditLogs();
    const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const header = 'ID,Timestamp,User,Role,Station,Action,Target,Summary,Reason\n';
    const body = logs
      .map((l) =>
        [
          l.id,
          l.timestamp,
          l.userName,
          l.userRole,
          l.stationCode,
          l.actionType,
          l.targetId,
          l.summary,
          l.reason,
        ]
          .map(escapeCsv)
          .join(',')
      )
      .join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tracksense-audit-log.csv"');
    res.send(header + body);
  });

  // Model Performance & Retrain
  app.get('/api/model/performance', (_req, res) => {
    res.json(store.getLatestModelRun());
  });

  app.post('/api/model/retrain', requireAuth, requireOperatorRole(), async (req, res) => {
    const user = (req as Request & { user: UserSession }).user;
    let run = store.triggerModelRetrain();
    const pyMetrics = await fetchPythonModelBenchmark();
    if (pyMetrics) {
      run = {
        ...run,
        modelName: 'GRU-TS Neural (PyTorch via backend_py)',
        baselineName: 'LightGBM Regressor (backend_py)',
        dlMaeMinutes: pyMetrics.gru_mae,
        gbdtMaeMinutes: pyMetrics.lightgbm_mae,
      };
      store.saveModelRun(run);
    }
    store.appendAuditLog({
      id: `AUD-MODEL-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: 'ALL',
      actionType: 'MODEL_RETRAIN',
      targetId: run.id,
      summary: `Retrained ${run.modelName} on ${run.datasetSize} synthetic observations (MAE ${run.dlMaeMinutes}m)`,
      reason: pyMetrics
        ? 'Operator requested model refresh via bound Python FastAPI ML service'
        : 'Operator requested model refresh from Model Performance console',
    });
    res.json(run);
  });

  // Scenarios (Foggy Morning at Hajipur / Normal Day)
  app.post('/api/scenarios/load', requireAuth, requireOperatorRole(), (req, res) => {
    const { scenario } = req.body as { scenario?: 'foggy_hajipur' | 'normal_day' };
    const user = (req as Request & { user: UserSession }).user;
    const targetScenario = scenario === 'normal_day' ? 'normal_day' : 'foggy_hajipur';
    store.resetToScenario(targetScenario, false);
    store.appendAuditLog({
      id: `AUD-SCEN-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: 'HJP',
      actionType: 'SCENARIO_LOAD',
      targetId: targetScenario,
      summary: `Loaded scenario preset: ${targetScenario === 'foggy_hajipur' ? 'Foggy Morning at Hajipur' : 'Normal Clear Day'}`,
      reason: 'Operational scenario switch',
    });
    broadcastEvent('scenario:loaded', { scenario: targetScenario });
    res.json({ ok: true, scenario: targetScenario });
  });

  // Live simulation delay injection (for simulated feed / testing live WS updates)
  app.post('/api/simulation/inject-delay', requireAuth, requireOperatorRole(), (req, res) => {
    const { stationCode, trainNumber, extraDelayMin } = req.body as {
      stationCode?: string;
      trainNumber?: string;
      extraDelayMin?: number;
    };
    const user = (req as Request & { user: UserSession }).user;
    if (!stationCode || !trainNumber || typeof extraDelayMin !== 'number') {
      res.status(400).json({ error: 'stationCode, trainNumber, and extraDelayMin are required' });
      return;
    }
    const schedules = store.getSchedules(stationCode.toUpperCase());
    const target = schedules.find((s) => s.train.trainNumber === trainNumber);
    if (!target) {
      res.status(404).json({ error: 'Train not found at station' });
      return;
    }

    target.live.predictedArrivalMin += extraDelayMin;
    target.live.predictedDepartureMin += extraDelayMin;
    target.live.arrivalDelayMin += extraDelayMin;
    target.live.departureDelayMin += extraDelayMin;
    target.live.status =
      target.live.arrivalDelayMin >= 12
        ? 'Major Delay'
        : target.live.arrivalDelayMin >= 4
        ? 'Minor Delay'
        : 'On Time';

    store.saveSchedule(target);
    const recs = store.recomputeStationRecommendations(stationCode.toUpperCase());

    store.appendAuditLog({
      id: `AUD-INJ-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: stationCode.toUpperCase(),
      actionType: 'INJECT_DELAY',
      targetId: trainNumber,
      summary: `Injected +${extraDelayMin}m delay on ${trainNumber} at ${stationCode.toUpperCase()}`,
      reason: 'Live running update / simulation feed',
    });

    broadcastEvent('delay:injected', {
      stationCode: stationCode.toUpperCase(),
      trainNumber,
      extraDelayMin,
      recommendationCount: recs.length,
    });

    res.json({ schedule: target, recommendations: recs });
  });

  // Data & Config: CSV Import + Station Layout Editor
  app.post('/api/config/import-csv', requireAuth, requireOperatorRole(), (req, res) => {
    const { stationCode, csvText } = req.body as { stationCode?: string; csvText?: string };
    const user = (req as Request & { user: UserSession }).user;
    if (!stationCode || !csvText) {
      res.status(400).json({ error: 'stationCode and csvText are required' });
      return;
    }
    const code = stationCode.toUpperCase();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      res.status(400).json({ error: 'CSV must contain a header row and at least one data row' });
      return;
    }

    const existingBlock =
      store.getBlockSections().find((b) => b.fromStation === code || b.toStation === code)?.id ??
      'BLK-HJP-MFP';

    let imported = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim());
      if (cols.length < 6) continue;
      const [trainNumber, name, categoryRaw, directionRaw, schedArrStr, schedDepStr, platformRaw, delayRaw] = cols;
      const category: TrainCategory =
        categoryRaw === 'VandeBharat_Rajdhani' ||
        categoryRaw === 'Mail_Express' ||
        categoryRaw === 'Passenger_MEMU' ||
        categoryRaw === 'Freight'
          ? categoryRaw
          : 'Mail_Express';
      const direction: 'UP' | 'DN' = directionRaw === 'DN' ? 'DN' : 'UP';
      const parseHHMM = (s: string): number => {
        if (/^\d+$/.test(s)) return Number(s);
        const [hh, mm] = s.split(':').map(Number);
        return (hh || 0) * 60 + (mm || 0);
      };
      const schedArr = parseHHMM(schedArrStr);
      const schedDep = Math.max(schedArr + 3, parseHHMM(schedDepStr));
      const delay = Number(delayRaw) || 0;
      const platform = platformRaw || 'PF-1';

      const entry: TrainScheduleView = {
        train: {
          trainNumber,
          name: name || `Train ${trainNumber}`,
          category,
          priorityWeight:
            category === 'VandeBharat_Rajdhani'
              ? 10
              : category === 'Mail_Express'
              ? 5
              : category === 'Passenger_MEMU'
              ? 2
              : 1,
          rakeLengthMeters: category === 'Freight' ? 680 : 540,
          direction,
          minDwellMin: category === 'Freight' ? 0 : 4,
          maxSpeedKmph: category === 'Freight' ? 65 : 110,
        },
        timetable: {
          id: `TT-${code}-${trainNumber}`,
          trainNumber,
          stationCode: code,
          scheduledArrivalMin: schedArr,
          scheduledDepartureMin: schedDep,
          scheduledPlatform: platform,
          blockSectionId: existingBlock,
          direction,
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
          status: delay >= 12 ? 'Major Delay' : delay >= 4 ? 'Minor Delay' : 'On Time',
          rakeLinkDelayMin: 0,
          fogFlag: false,
          prevStationDelayMin: delay,
          predictionConfidenceLow: Math.max(0, delay - 2),
          predictionConfidenceHigh: delay + 3,
          predictedSectionRunMin: 34,
        },
      };
      store.saveSchedule(entry);
      imported += 1;
    }

    store.recomputeStationRecommendations(code);
    store.appendAuditLog({
      id: `AUD-CSV-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: code,
      actionType: 'CSV_IMPORT',
      targetId: `${code}-CSV`,
      summary: `Imported ${imported} train entries via CSV adapter at ${code}`,
      reason: 'Timetable & live feed CSV upload',
    });

    broadcastEvent('state:updated', { stationCode: code });
    res.json({ imported });
  });

  app.put('/api/config/station', requireAuth, requireOperatorRole(), (req, res) => {
    const { platforms, blockSections } = req.body as {
      platforms?: PlatformLine[];
      blockSections?: BlockSection[];
    };
    const user = (req as Request & { user: UserSession }).user;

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
      timestamp: new Date().toISOString(),
      userName: user.name,
      userRole: user.role,
      stationCode: user.assignedStation,
      actionType: 'CONFIG_EDIT',
      targetId: 'LAYOUT',
      summary: `Updated station layout (${platforms?.length ?? 0} lines, ${blockSections?.length ?? 0} blocks)`,
      reason: 'Station infrastructure configuration edit',
    });
    broadcastEvent('state:updated', { stationCode: 'ALL' });
    res.json({ ok: true });
  });

  return { app, store, wsClients, broadcastEvent, formatMinutesIST };
}

async function startServer() {
  const dbPath =
    process.env.TRACKSENSE_DB_PATH ||
    (process.env.VERCEL ? '/tmp/tracksense.db' : 'tracksense.db');
  const { app, wsClients } = createTrackSenseApp(dbPath);
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  wss.on('connection', (ws) => {
    wsClients.add(ws);
    ws.send(JSON.stringify({ type: 'connected', payload: { message: 'TrackSense live feed active' } }));
    ws.on('close', () => wsClients.delete(ws));
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = (await import(
      /* @vite-ignore */ vitePkg
    )) as typeof import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: {
          server: httpServer,
          path: '/vite-hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TrackSense – Sonpur Division listening on http://0.0.0.0:${PORT}`);
  });
}

if (process.argv[1] && process.argv[1].endsWith('server.ts')) {
  startServer().catch((err) => {
    console.error('Failed to start TrackSense server:', err);
    process.exit(1);
  });
}
