import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createTrackSenseApp } from '../../server';

async function withTestServer(fn: (baseUrl: string) => Promise<void>) {
  const { app } = createTrackSenseApp(':memory:');
  const srv = http.createServer(app);
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const addr = srv.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
}

test('API: Division overview, Station Dashboard, RBAC login & Accept Recommendation audit flow', async () => {
  await withTestServer(async (base) => {
    // 1. Division overview
    const divRes = await fetch(`${base}/api/division`);
    assert.equal(divRes.status, 200);
    const divData = await divRes.json();
    assert.equal(divData.stations.length, 5);

    // 2. HJP dashboard
    const dashRes = await fetch(`${base}/api/stations/HJP/dashboard`);
    assert.equal(dashRes.status, 200);
    const dashData = await dashRes.json();
    assert.ok(dashData.recommendations.length >= 3);
    assert.ok(dashData.vacantSlots.length >= 4);

    // 3. Unauthenticated decide must return 401
    const unauthRes = await fetch(`${base}/api/recommendations/${dashData.recommendations[0].id}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'Accepted', reason: 'Test' }),
    });
    assert.equal(unauthRes.status, 401);

    // 4. Viewer role must return 403
    const viewerLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'Admin/Viewer', name: 'Observer' }),
    }).then((r) => r.json());

    const viewerRes = await fetch(`${base}/api/recommendations/${dashData.recommendations[0].id}/decide`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viewerLogin.token}`,
      },
      body: JSON.stringify({ decision: 'Accepted', reason: 'Trying to approve' }),
    });
    assert.equal(viewerRes.status, 403);

    // 5. Station Master at HJP accepts recommendation
    const smLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'Station Master', assignedStation: 'HJP', name: 'R. Yadav' }),
    }).then((r) => r.json());

    const acceptRes = await fetch(`${base}/api/recommendations/${dashData.recommendations[0].id}/decide`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${smLogin.token}`,
      },
      body: JSON.stringify({ decision: 'Accepted', reason: 'Path verified clear on panel' }),
    });
    assert.equal(acceptRes.status, 200);
    const acceptJson = await acceptRes.json();
    assert.equal(acceptJson.recommendation.status, 'Accepted');

    // 6. Audit log & CSV export include the action
    const auditRes = await fetch(`${base}/api/audit`).then((r) => r.json());
    assert.ok(auditRes.logs.some((l: { targetId: string }) => l.targetId === dashData.recommendations[0].id));
    const csvRes = await fetch(`${base}/api/audit/export.csv`);
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('ACCEPT_REC'));
  });
});

test('API: Vacant Slot Finder, What-If Simulator, Drag Preview, and Model Performance endpoints', async () => {
  await withTestServer(async (base) => {
    const slotsRes = await fetch(`${base}/api/slots/find`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stationCode: 'HJP',
        trainCategory: 'Mail_Express',
        rakeLengthMeters: 540,
        requiredDwellMin: 5,
        direction: 'UP',
      }),
    });
    assert.equal(slotsRes.status, 200);
    const slotsData = await slotsRes.json();
    assert.ok(slotsData.slots.length >= 4);

    const whatIfRes = await fetch(`${base}/api/whatif/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stationCode: 'HJP',
        applyFogTsr: { speedLimitKmph: 55, startMin: 360, endMin: 480 },
      }),
    });
    assert.equal(whatIfRes.status, 200);
    const whatIfData = await whatIfRes.json();
    assert.ok(whatIfData.aiPlan.hardViolations === 0);

    const dragRes = await fetch(`${base}/api/whatif/preview-drag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stationCode: 'HJP',
        trainNumber: '13019',
        newArrivalMin: 388,
        newPlatform: 'PF-3',
      }),
    });
    assert.equal(dragRes.status, 200);
    const dragData = await dragRes.json();
    assert.equal(dragData.safetyChecks.length, 8);

    const modelRes = await fetch(`${base}/api/model/performance`).then((r) => r.json());
    assert.equal(modelRes.datasetSize, 2880);
  });
});

test('API: Reads BACKEND_PY_URL service binding at runtime for health & model benchmark', async () => {
  const pyMock = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/health') {
      res.end(JSON.stringify({ ok: true, service: 'tracksense-python-fastapi' }));
      return;
    }
    if (req.url === '/api/model/benchmark') {
      res.end(JSON.stringify({ gru_mae: 0.71, lightgbm_mae: 0.92 }));
      return;
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'Not found' }));
  });
  await new Promise<void>((resolve) => pyMock.listen(0, '127.0.0.1', resolve));
  const pyAddr = pyMock.address() as { port: number };
  const prevUrl = process.env.BACKEND_PY_URL;
  process.env.BACKEND_PY_URL = `http://127.0.0.1:${pyAddr.port}`;

  try {
    await withTestServer(async (base) => {
      const healthRes = await fetch(`${base}/api/health?deep=1`).then((r) => r.json());
      assert.equal(healthRes.pythonServiceBound, true);
      assert.equal(healthRes.pythonHealth.service, 'tracksense-python-fastapi');

      const scLogin = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'Section Controller', name: 'A. Verma' }),
      }).then((r) => r.json());

      const retrainRes = await fetch(`${base}/api/model/retrain`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${scLogin.token}` },
      });
      assert.equal(retrainRes.status, 200);
      const retrainData = await retrainRes.json();
      assert.equal(retrainData.dlMaeMinutes, 0.71);
      assert.equal(retrainData.gbdtMaeMinutes, 0.92);
    });
  } finally {
    if (prevUrl === undefined) delete process.env.BACKEND_PY_URL;
    else process.env.BACKEND_PY_URL = prevUrl;
    await new Promise<void>((resolve) => pyMock.close(() => resolve()));
  }
});

test('API: Vercel backend_node/index.mjs Express entrypoint serves /api/auth/login and /api/auth/me', async () => {
  process.env.TRACKSENSE_DB_PATH = ':memory:';
  const { default: app } = await import('../../backend_node/index.mjs');
  const srv = http.createServer(app);
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const addr = srv.address() as { port: number };
  const base = `http://127.0.0.1:${addr.port}`;
  try {
    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'Station Master', assignedStation: 'HJP', name: 'jjj' }),
    });
    assert.equal(loginRes.status, 200);
    const session = await loginRes.json();
    assert.equal(session.name, 'jjj');
    assert.ok(session.token);

    const meRes = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    assert.equal(meRes.status, 200);
    const me = await meRes.json();
    assert.equal(me.name, 'jjj');
  } finally {
    delete process.env.TRACKSENSE_DB_PATH;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
});
