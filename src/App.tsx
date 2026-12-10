import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  CloudFog,
  Database,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Search,
  ShieldAlert,
  Sun,
  TrainFront,
  X,
} from 'lucide-react';
import { AlertsView } from './components/AlertsView';
import { DataConfigView } from './components/DataConfigView';
import { DivisionOverview } from './components/DivisionOverview';
import { LoginView } from './components/LoginModal';
import { ModelPerformanceView } from './components/ModelPerformanceView';
import { ReportsAuditView } from './components/ReportsAuditView';
import { StationDashboard, type StationDashboardData } from './components/StationDashboard';
import { VacantSlotFinder } from './components/VacantSlotFinder';
import { WhatIfSimulator } from './components/WhatIfSimulator';
import type { BlockSectionCongestion, DivisionStationSummary, UserSession } from './types/railway';
import { apiFetch, loginRole, setAuthToken } from './utils/api';

type NavTab =
  | 'station'
  | 'division'
  | 'slots'
  | 'whatif'
  | 'alerts'
  | 'audit'
  | 'model'
  | 'config';

function getISTTimeString(): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toTimeString().slice(0, 8);
  }
}

export default function App() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('station');
  const [stationCode, setStationCode] = useState('HJP');
  const [darkMode, setDarkMode] = useState(true);
  const [simFeedActive, setSimFeedActive] = useState(true);
  const [istClock, setIstClock] = useState(getISTTimeString);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stationData, setStationData] = useState<StationDashboardData | null>(null);
  const [stationLoading, setStationLoading] = useState(false);
  const [stationError, setStationError] = useState<string | null>(null);

  const [divisionData, setDivisionData] = useState<{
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
    activeScenario: 'foggy_hajipur' | 'normal_day';
  } | null>(null);
  const [divisionLoading, setDivisionLoading] = useState(false);
  const [highlightedSlotId, setHighlightedSlotId] = useState<string | null>(null);
  const [scenarioBusy, setScenarioBusy] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Live 24-hr IST clock
  useEffect(() => {
    const timer = setInterval(() => setIstClock(getISTTimeString()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Support ?autostart=1 for automated UI testing and instant demo launch
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !session) {
      loginRole({
        name: 'R. S. Yadav (SM)',
        role: 'Station Master',
        assignedStation: 'HJP',
      })
        .then((s) => {
          setSession(s);
          setStationCode('HJP');
        })
        .catch(() => {});
    }
  }, [session]);

  const loadStationDashboard = useCallback(async (code: string) => {
    setStationLoading(true);
    setStationError(null);
    try {
      const data = await apiFetch<StationDashboardData>(`/api/stations/${code}/dashboard`);
      setStationData(data);
    } catch (err) {
      setStationError(err instanceof Error ? err.message : 'Failed to load station');
    } finally {
      setStationLoading(false);
    }
  }, []);

  const loadDivisionOverview = useCallback(async () => {
    setDivisionLoading(true);
    try {
      const data = await apiFetch<NonNullable<typeof divisionData>>('/api/division');
      setDivisionData(data);
    } finally {
      setDivisionLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    loadStationDashboard(stationCode);
    loadDivisionOverview();
  }, [session, stationCode, loadStationDashboard, loadDivisionOverview]);

  // Real-time WebSocket subscription (falls back to quiet polling when serverless WS is unavailable)
  useEffect(() => {
    if (!session) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let closed = false;
    let openedOnce = false;
    let failedAttempts = 0;

    const startPollingFallback = () => {
      if (pollTimer || closed) return;
      pollTimer = setInterval(() => {
        loadStationDashboard(stationCode);
        loadDivisionOverview();
      }, 15000);
    };

    const connect = () => {
      if (closed) return;
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onopen = () => {
        openedOnce = true;
        failedAttempts = 0;
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { type: string };
          if (
            msg.type === 'recommendation:decided' ||
            msg.type === 'delay:injected' ||
            msg.type === 'scenario:loaded' ||
            msg.type === 'state:updated'
          ) {
            loadStationDashboard(stationCode);
            loadDivisionOverview();
          }
        } catch {
          // ignore malformed messages
        }
      };
      ws.onclose = () => {
        if (closed) return;
        if (!openedOnce) {
          failedAttempts += 1;
          if (failedAttempts >= 2) {
            startPollingFallback();
            return;
          }
        }
        reconnectTimer = setTimeout(connect, 2500);
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pollTimer) clearInterval(pollTimer);
      ws?.close();
    };
  }, [session, stationCode, loadStationDashboard, loadDivisionOverview]);

  const handleDecideRecommendation = async (params: {
    id: string;
    decision: 'Accepted' | 'Rejected' | 'Modified';
    reason: string;
    modifiedPlatform?: string;
    modifiedDepartureMin?: number;
  }) => {
    await apiFetch(`/api/recommendations/${params.id}/decide`, {
      method: 'POST',
      body: JSON.stringify({
        decision: params.decision,
        reason: params.reason,
        modifiedPlatform: params.modifiedPlatform,
        modifiedDepartureMin: params.modifiedDepartureMin,
      }),
    });
    await Promise.all([loadStationDashboard(stationCode), loadDivisionOverview()]);
  };

  const handleLoadScenario = async (scenario: 'foggy_hajipur' | 'normal_day') => {
    setScenarioBusy(true);
    try {
      await apiFetch('/api/scenarios/load', {
        method: 'POST',
        body: JSON.stringify({ scenario }),
      });
      if (scenario === 'foggy_hajipur') {
        setStationCode('HJP');
      }
      await Promise.all([loadStationDashboard(scenario === 'foggy_hajipur' ? 'HJP' : stationCode), loadDivisionOverview()]);
    } finally {
      setScenarioBusy(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    setSession(null);
  };

  if (!session) {
    return (
      <LoginView
        onSuccess={(s) => {
          setSession(s);
          if (s.assignedStation !== 'ALL') {
            setStationCode(s.assignedStation);
          }
        }}
      />
    );
  }

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'station', label: 'Station Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'division', label: 'Division Overview', icon: <MapIcon className="w-4 h-4" /> },
    { id: 'slots', label: 'Vacant Slot Finder', icon: <Search className="w-4 h-4" /> },
    { id: 'whatif', label: 'What-If Simulator', icon: <GitBranch className="w-4 h-4" /> },
    { id: 'alerts', label: 'Alerts', icon: <AlertTriangle className="w-4 h-4" /> },
    { id: 'audit', label: 'Reports & Audit', icon: <FileText className="w-4 h-4" /> },
    { id: 'model', label: 'Model Performance', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'config', label: 'Data & Config', icon: <Database className="w-4 h-4" /> },
  ];

  const activeScenario = stationData?.activeScenario ?? divisionData?.activeScenario ?? 'foggy_hajipur';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B111E] text-slate-900 dark:text-slate-100">
      {/* Permanent Advisory Safety Banner */}
      <div
        role="status"
        data-testid="advisory-banner"
        className="bg-amber-500/15 dark:bg-amber-950/70 border-b border-amber-500/30 px-3 py-1.5 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2 text-center"
      >
        <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
        <span>
          Advisory – final decision rests with the Station Master / Section Controller.
          <span className="hidden sm:inline"> System never controls signals, points, or interlocking.</span>
        </span>
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:flex lg:w-60 lg:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shrink-0">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0">
              <TrainFront className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight truncate">TrackSense</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Sonpur Division · ECR
              </div>
            </div>
          </div>

          <nav aria-label="Primary Navigation" className="flex-1 p-3 space-y-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
            <div className="px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-200 dark:border-slate-800">
              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {session.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {session.role} · {session.assignedStation}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            >
              <LogOut className="w-3.5 h-3.5" /> Switch Role
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-50 w-64 bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="font-bold text-sm">TrackSense · ECR</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <nav className="space-y-1">
                  {navItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium ${
                        activeTab === item.id
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </nav>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
              >
                Switch Role ({session.role})
              </button>
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Operational Workspace Header */}
          <header className="bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700"
                aria-label="Open navigation menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div>
                <label htmlFor="station-selector" className="sr-only">
                  Active Station
                </label>
                <select
                  id="station-selector"
                  value={stationCode}
                  onChange={(e) => setStationCode(e.target.value)}
                  className="px-3 py-1.5 text-sm font-semibold rounded-lg bg-slate-100 dark:bg-[#0B111E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  <option value="HJP">Hajipur Jn (HJP)</option>
                  <option value="SEE">Sonpur Jn (SEE)</option>
                  <option value="CPR">Chhapra Jn (CPR)</option>
                  <option value="SV">Siwan Jn (SV)</option>
                  <option value="MFP">Muzaffarpur Jn (MFP)</option>
                </select>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono text-slate-600 dark:text-slate-300">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>{istClock} IST (24-hr)</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {session.role !== 'Admin/Viewer' && (
                <button
                  type="button"
                  disabled={scenarioBusy}
                  onClick={() =>
                    handleLoadScenario(
                      activeScenario === 'foggy_hajipur' ? 'normal_day' : 'foggy_hajipur'
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    activeScenario === 'foggy_hajipur'
                      ? 'border-amber-500/50 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <CloudFog className="w-3.5 h-3.5" />
                  {activeScenario === 'foggy_hajipur'
                    ? 'Scenario: Foggy Morning at Hajipur'
                    : 'Load Foggy Morning Scenario'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setSimFeedActive((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Activity className="w-3.5 h-3.5 text-blue-500" />
                {simFeedActive ? 'Simulated Feed' : 'Live Feed'}
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="flex-1 p-4 lg:p-5 max-w-[1600px] w-full mx-auto">
            {activeTab === 'station' && (
              <StationDashboard
                data={stationData}
                loading={stationLoading}
                error={stationError}
                userRole={session.role}
                simFeedActive={simFeedActive}
                highlightedSlotId={highlightedSlotId}
                onRefresh={() => loadStationDashboard(stationCode)}
                onDecideRecommendation={handleDecideRecommendation}
              />
            )}

            {activeTab === 'division' && (
              <DivisionOverview
                data={divisionData}
                loading={divisionLoading}
                onSelectStation={(code) => {
                  setStationCode(code);
                  setActiveTab('station');
                }}
              />
            )}

            {activeTab === 'slots' && (
              <VacantSlotFinder
                stationCode={stationCode}
                onHighlightSlot={(slotId, code) => {
                  setHighlightedSlotId(slotId);
                  setStationCode(code);
                  setActiveTab('station');
                }}
              />
            )}

            {activeTab === 'whatif' && <WhatIfSimulator stationCode={stationCode} />}

            {activeTab === 'alerts' && (
              <AlertsView
                onOpenStation={(code) => {
                  setStationCode(code);
                  setActiveTab('station');
                }}
              />
            )}

            {activeTab === 'audit' && <ReportsAuditView />}

            {activeTab === 'model' && <ModelPerformanceView userRole={session.role} />}

            {activeTab === 'config' && stationData && (
              <DataConfigView
                stationCode={stationCode}
                platforms={stationData.platforms}
                blockSections={stationData.blockSections}
                userRole={session.role}
                onSaved={async () => {
                  await Promise.all([loadStationDashboard(stationCode), loadDivisionOverview()]);
                }}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
