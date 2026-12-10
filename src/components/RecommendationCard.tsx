import React, { useState } from 'react';
import { CheckCircle2, XCircle, Check, X, SlidersHorizontal, ChevronDown, ChevronUp } from 'lucide-react';
import type { PlatformLine, Recommendation, UserRole } from '../types/railway';
import { formatMinutesIST } from '../utils/api';

interface RecommendationCardProps {
  rec: Recommendation;
  platforms: PlatformLine[];
  userRole: UserRole;
  onDecide: (params: {
    id: string;
    decision: 'Accepted' | 'Rejected' | 'Modified';
    reason: string;
    modifiedPlatform?: string;
    modifiedDepartureMin?: number;
  }) => Promise<void>;
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
  rec,
  platforms,
  userRole,
  onDecide,
}) => {
  const [showChecks, setShowChecks] = useState(rec.status === 'Pending');
  const [mode, setMode] = useState<'idle' | 'accept' | 'reject' | 'modify'>('idle');
  const [reason, setReason] = useState('');
  const [modPlatform, setModPlatform] = useState(rec.proposedPlatform);
  const [modDepMin, setModDepMin] = useState(rec.proposedDepartureMin);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const isReadOnly = userRole === 'Admin/Viewer';
  const isDecided = rec.status !== 'Pending';

  const submitDecision = async (decision: 'Accepted' | 'Rejected' | 'Modified') => {
    const finalReason =
      reason.trim() ||
      (decision === 'Accepted'
        ? 'Verified safe on panel; approved by duty officer.'
        : decision === 'Modified'
        ? 'Adjusted routing based on local yard conditions.'
        : '');

    if (decision === 'Rejected' && !reason.trim()) {
      setErr('Please enter a reason when rejecting a recommendation.');
      return;
    }

    setBusy(true);
    setErr(null);
    try {
      await onDecide({
        id: rec.id,
        decision,
        reason: finalReason,
        modifiedPlatform: decision === 'Modified' ? modPlatform : undefined,
        modifiedDepartureMin: decision === 'Modified' ? modDepMin : undefined,
      });
      setMode('idle');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid={`rec-card-${rec.trainNumber}`}
      className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            Train {rec.trainNumber} · Confidence {rec.confidencePct}% · Status: {rec.status}
          </div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {rec.actionSummary}
          </h4>
        </div>
        <span
          className={`text-xs font-mono font-semibold shrink-0 ${
            rec.status === 'Accepted'
              ? 'text-emerald-600 dark:text-emerald-400'
              : rec.status === 'Rejected'
              ? 'text-red-600 dark:text-red-400'
              : rec.status === 'Modified'
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-amber-600 dark:text-amber-400'
          }`}
        >
          {rec.status}
        </span>
      </div>

      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
        {rec.plainExplanation}
      </p>

      <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-200 dark:border-slate-800 text-xs">
        <div>
          <div className="text-slate-500 dark:text-slate-400">Recovered</div>
          <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
            +{rec.delayRecoveredMin} min
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Knock-on</div>
          <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {rec.knockOnDelayMin} min
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Target Dep</div>
          <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {formatMinutesIST(rec.proposedDepartureMin)} IST
          </div>
        </div>
      </div>

      {/* 8-point Hard Safety Check Panel */}
      <div>
        <button
          type="button"
          onClick={() => setShowChecks((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white py-1"
          aria-expanded={showChecks}
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Safety Check ({rec.safetyChecks.filter((c) => c.passed).length}/{rec.safetyChecks.length} Hard Constraints Passed)
          </span>
          {showChecks ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showChecks && (
          <ul className="mt-2 space-y-1.5 text-[11px] bg-slate-50 dark:bg-[#0B111E] border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
            {rec.safetyChecks.map((chk) => (
              <li key={chk.constraintKey} className="flex items-start gap-2">
                {chk.passed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-medium text-slate-800 dark:text-slate-200">{chk.label}: </span>
                  <span className="text-slate-500 dark:text-slate-400">{chk.detail}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {err && (
        <div className="p-2 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {err}
        </div>
      )}

      {/* Action Buttons */}
      {!isDecided && !isReadOnly && mode === 'idle' && (
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => submitDecision('Accepted')}
            className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
          >
            <Check className="w-3.5 h-3.5" /> Accept
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setMode('modify')}
            className="py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center gap-1 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Modify
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setMode('reject')}
            className="py-1.5 px-3 rounded-lg border border-red-300 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-400 text-xs font-medium flex items-center gap-1 transition-colors"
          >
            <X className="w-3.5 h-3.5" /> Reject
          </button>
        </div>
      )}

      {/* Modify or Reject Inline Form */}
      {!isDecided && !isReadOnly && (mode === 'reject' || mode === 'modify') && (
        <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          {mode === 'modify' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Platform / Line
                </label>
                <select
                  value={modPlatform}
                  onChange={(e) => setModPlatform(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {platforms.map((p) => (
                    <option key={p.id} value={p.code}>
                      {p.code} ({p.lengthMeters}m)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Departure (min IST)
                </label>
                <input
                  type="number"
                  value={modDepMin}
                  onChange={(e) => setModDepMin(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              Operational Reason (Audit Log)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                mode === 'reject' ? 'Reason for rejecting AI advice...' : 'Reason for modification...'
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => submitDecision(mode === 'reject' ? 'Rejected' : 'Modified')}
              className="flex-1 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              {busy ? 'Saving...' : mode === 'reject' ? 'Confirm Reject' : 'Verify Safety & Apply'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('idle');
                setErr(null);
              }}
              className="py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
