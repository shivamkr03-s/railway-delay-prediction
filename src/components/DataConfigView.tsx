import React, { useState } from 'react';
import { Save, Upload } from 'lucide-react';
import type { BlockSection, PlatformLine, UserRole } from '../types/railway';
import { apiFetch } from '../utils/api';

interface DataConfigViewProps {
  stationCode: string;
  platforms: PlatformLine[];
  blockSections: BlockSection[];
  userRole: UserRole;
  onSaved: () => Promise<void>;
}

const SAMPLE_CSV = `trainNumber,name,category,direction,schedArr,schedDep,platform,delayMin
15505,Raxaul–LTT Special,Mail_Express,UP,08:15,08:20,PF-1,9
G-4990,Foodgrain Extra,Freight,UP,08:30,08:38,LOOP-UP,4`;

export const DataConfigView: React.FC<DataConfigViewProps> = ({
  stationCode,
  platforms,
  blockSections,
  userRole,
  onSaved,
}) => {
  const [csvText, setCsvText] = useState('');
  const [editPlatforms, setEditPlatforms] = useState<PlatformLine[]>(platforms);
  const [editBlocks, setEditBlocks] = useState<BlockSection[]>(blockSections);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isReadOnly = userRole === 'Admin/Viewer';

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const res = await apiFetch<{ imported: number }>('/api/config/import-csv', {
        method: 'POST',
        body: JSON.stringify({ stationCode, csvText }),
      });
      setMessage(`Imported ${res.imported} train entries into ${stationCode} via CSV adapter.`);
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async () => {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await apiFetch('/api/config/station', {
        method: 'PUT',
        body: JSON.stringify({ platforms: editPlatforms, blockSections: editBlocks }),
      });
      setMessage('Station platform lengths and block speeds saved & optimizer refreshed.');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Data Adapter & Infrastructure Config ({stationCode})
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Import timetable/live feeds via the clean CSV adapter interface, or edit platform lengths and block max speeds.
        </p>
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* CSV Import */}
        <form
          onSubmit={handleImportCsv}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            CSV Timetable & Running Data Import
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Format: trainNumber, name, category, direction, schedArr, schedDep, platform, delayMin
          </p>
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={SAMPLE_CSV}
            required
            className="w-full p-3 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={busy || isReadOnly}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV to {stationCode}
          </button>
        </form>

        {/* Editable Station Layout */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Station Platforms & Loops ({stationCode})
            </h3>
            <button
              type="button"
              disabled={busy || isReadOnly}
              onClick={handleSaveConfig}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" /> Save Layout
            </button>
          </div>

          <div className="space-y-2 text-xs">
            {editPlatforms.map((p, idx) => (
              <div
                key={p.id}
                className="grid grid-cols-12 gap-2 items-center py-1.5 border-b border-slate-100 dark:border-slate-800"
              >
                <span className="col-span-3 font-mono font-semibold">{p.code}</span>
                <span className="col-span-3 text-slate-500 capitalize">{p.lineType}</span>
                <label className="col-span-3 flex items-center gap-1">
                  <input
                    type="number"
                    value={p.lengthMeters}
                    disabled={isReadOnly}
                    onChange={(e) => {
                      const next = [...editPlatforms];
                      next[idx] = { ...next[idx], lengthMeters: Number(e.target.value) };
                      setEditPlatforms(next);
                    }}
                    className="w-20 px-2 py-1 font-mono rounded bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700"
                  />
                  <span>m</span>
                </label>
                <select
                  value={p.direction}
                  disabled={isReadOnly}
                  onChange={(e) => {
                    const next = [...editPlatforms];
                    next[idx] = { ...next[idx], direction: e.target.value as PlatformLine['direction'] };
                    setEditPlatforms(next);
                  }}
                  className="col-span-3 px-2 py-1 font-mono rounded bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700"
                >
                  <option value="UP">UP</option>
                  <option value="DN">DN</option>
                  <option value="BOTH">BOTH</option>
                </select>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Block Sections (Distance & Max Speed)
            </h4>
            <div className="space-y-2 text-xs">
              {editBlocks.map((b, idx) => (
                <div
                  key={b.id}
                  className="grid grid-cols-12 gap-2 items-center py-1 border-b border-slate-100 dark:border-slate-800"
                >
                  <span className="col-span-6 truncate">{b.name}</span>
                  <div className="col-span-3 flex items-center gap-1 font-mono">
                    <input
                      type="number"
                      value={b.distanceKm}
                      disabled={isReadOnly}
                      onChange={(e) => {
                        const next = [...editBlocks];
                        next[idx] = { ...next[idx], distanceKm: Number(e.target.value) };
                        setEditBlocks(next);
                      }}
                      className="w-14 px-1.5 py-1 rounded bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700"
                    />
                    <span>km</span>
                  </div>
                  <div className="col-span-3 flex items-center gap-1 font-mono">
                    <input
                      type="number"
                      value={b.maxSpeedKmph}
                      disabled={isReadOnly}
                      onChange={(e) => {
                        const next = [...editBlocks];
                        next[idx] = { ...next[idx], maxSpeedKmph: Number(e.target.value) };
                        setEditBlocks(next);
                      }}
                      className="w-14 px-1.5 py-1 rounded bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700"
                    />
                    <span>km/h</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
