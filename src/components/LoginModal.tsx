import React, { useState } from 'react';
import { ShieldAlert, TrainFront, UserCheck } from 'lucide-react';
import type { UserRole, UserSession } from '../types/railway';
import { loginRole } from '../utils/api';

interface LoginViewProps {
  onSuccess: (session: UserSession) => void;
}

const STATIONS = [
  { code: 'HJP', name: 'Hajipur Jn (HJP)' },
  { code: 'SEE', name: 'Sonpur Jn (SEE)' },
  { code: 'CPR', name: 'Chhapra Jn (CPR)' },
  { code: 'SV', name: 'Siwan Jn (SV)' },
  { code: 'MFP', name: 'Muzaffarpur Jn (MFP)' },
];

export const LoginView: React.FC<LoginViewProps> = ({ onSuccess }) => {
  const [role, setRole] = useState<UserRole>('Station Master');
  const [station, setStation] = useState('HJP');
  const [name, setName] = useState('R. S. Yadav');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const session = await loginRole({
        name: name.trim() || 'Duty Officer',
        role,
        assignedStation: role === 'Section Controller' ? 'ALL' : station,
      });
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (presetRole: UserRole, presetStation: string, presetName: string) => {
    setLoading(true);
    setError(null);
    try {
      const session = await loginRole({
        name: presetName,
        role: presetRole,
        assignedStation: presetStation,
      });
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-[#0B111E] px-4 py-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {/* Left Briefing Panel */}
        <div className="lg:col-span-5 p-8 bg-slate-900 dark:bg-[#0F172A] text-slate-100 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                <TrainFront className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">TrackSense</h1>
                <p className="text-xs text-slate-400">Sonpur Division · East Central Railway</p>
              </div>
            </div>

            <h2 className="text-lg font-semibold text-white mb-3 text-balance">
              Decision-Support Assistant for Railway Traffic Control
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              Predicts fog and rake-link delays, computes conflict-free recovery moves via constraint
              optimization, and discovers safe vacant slots across platforms and loops.
            </p>

            <div className="space-y-3 text-xs text-slate-300 border-t border-slate-800 pt-5">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Advisory Only:</strong> Never controls signals,
                  points, or interlocking. Final authority rests with the Station Master / Section
                  Controller.
                </span>
              </div>
              <p className="text-slate-400">
                Every action requires human verification against 8 hard safety constraints and is
                written to an immutable audit trail.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-slate-800 text-xs text-slate-400">
            Demo scenario preloaded: Foggy Morning at Hajipur (HJP)
          </div>
        </div>

        {/* Right Login Form */}
        <div className="lg:col-span-7 p-8">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Operator Role Sign-In
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
            Select your operational role and station jurisdiction for this session.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="operator-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Operator Name
              </label>
              <input
                id="operator-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="e.g. R. S. Yadav"
              />
            </div>

            <div>
              <label
                htmlFor="operator-role"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Operational Role
              </label>
              <select
                id="operator-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="Station Master">Station Master (Single Station Authority)</option>
                <option value="Section Controller">Section Controller (Multi-Station Division)</option>
                <option value="Admin/Viewer">Admin / Viewer (Read-Only Audit & Analytics)</option>
              </select>
            </div>

            {role !== 'Section Controller' && (
              <div>
                <label
                  htmlFor="assigned-station"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Assigned Station
                </label>
                <select
                  id="assigned-station"
                  value={station}
                  onChange={(e) => setStation(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {STATIONS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              {loading ? 'Signing in...' : 'Enter Control Console'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
              Quick Demo Access
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => quickLogin('Station Master', 'HJP', 'R. S. Yadav (SM)')}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B111E] hover:border-blue-500 text-slate-800 dark:text-slate-200 text-left transition-colors"
              >
                <div className="font-semibold">SM · Hajipur</div>
                <div className="text-slate-500 dark:text-slate-400">HJP Console</div>
              </button>
              <button
                type="button"
                onClick={() => quickLogin('Section Controller', 'ALL', 'A. K. Verma (SC)')}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B111E] hover:border-blue-500 text-slate-800 dark:text-slate-200 text-left transition-colors"
              >
                <div className="font-semibold">Section Ctrl</div>
                <div className="text-slate-500 dark:text-slate-400">All 5 Stations</div>
              </button>
              <button
                type="button"
                onClick={() => quickLogin('Admin/Viewer', 'HJP', 'Divisional Audit')}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B111E] hover:border-blue-500 text-slate-800 dark:text-slate-200 text-left transition-colors"
              >
                <div className="font-semibold">Viewer</div>
                <div className="text-slate-500 dark:text-slate-400">Read-Only</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
