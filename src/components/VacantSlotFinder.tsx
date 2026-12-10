import React, { useState } from 'react';
import { CheckCircle2, Search, MapPin } from 'lucide-react';
import type { TrainCategory, VacantSlot } from '../types/railway';
import { apiFetch, formatMinutesIST } from '../utils/api';

interface VacantSlotFinderProps {
  stationCode: string;
  onHighlightSlot: (slotId: string, stationCode: string) => void;
}

export const VacantSlotFinder: React.FC<VacantSlotFinderProps> = ({
  stationCode,
  onHighlightSlot,
}) => {
  const [selectedStation, setSelectedStation] = useState(stationCode);
  const [trainCategory, setTrainCategory] = useState<TrainCategory>('Mail_Express');
  const [rakeLengthMeters, setRakeLengthMeters] = useState('');
  const [requiredDwellMin, setRequiredDwellMin] = useState('');
  const [direction, setDirection] = useState<'UP' | 'DN'>('UP');
  const [slots, setSlots] = useState<VacantSlot[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFind = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedRake = Number(rakeLengthMeters);
    const parsedDwell = Number(requiredDwellMin);
    if (!rakeLengthMeters.trim() || Number.isNaN(parsedRake) || parsedRake < 150) {
      setError('Please enter a valid rake length in meters (150–750).');
      return;
    }
    if (!requiredDwellMin.trim() || Number.isNaN(parsedDwell) || parsedDwell < 0) {
      setError('Please enter required dwell time in minutes (0–60).');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ slots: VacantSlot[] }>('/api/slots/find', {
        method: 'POST',
        body: JSON.stringify({
          stationCode: selectedStation,
          trainCategory,
          rakeLengthMeters: parsedRake,
          requiredDwellMin: parsedDwell,
          direction,
          windowStartMin: 360,
          windowEndMin: 720,
        }),
      });
      setSlots(res.slots);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Slot search failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Vacant Slot Finder
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Discovers feasible platform and loop insertion windows verified against all 8 hard railway safety constraints.
        </p>
      </div>

      <form
        onSubmit={handleFind}
        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
      >
        <div>
          <label htmlFor="slot-station" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Station
          </label>
          <select
            id="slot-station"
            value={selectedStation}
            onChange={(e) => setSelectedStation(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
          >
            <option value="HJP">Hajipur Jn (HJP)</option>
            <option value="SEE">Sonpur Jn (SEE)</option>
            <option value="CPR">Chhapra Jn (CPR)</option>
            <option value="SV">Siwan Jn (SV)</option>
            <option value="MFP">Muzaffarpur Jn (MFP)</option>
          </select>
        </div>

        <div>
          <label htmlFor="slot-category" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Train Type
          </label>
          <select
            id="slot-category"
            value={trainCategory}
            onChange={(e) => setTrainCategory(e.target.value as TrainCategory)}
            className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
          >
            <option value="VandeBharat_Rajdhani">Rajdhani / Vande Bharat</option>
            <option value="Mail_Express">Mail / Express Special</option>
            <option value="Passenger_MEMU">MEMU / Passenger</option>
            <option value="Freight">Freight Rake</option>
          </select>
        </div>

        <div>
          <label htmlFor="slot-rake" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Rake Length (m)
          </label>
          <input
            id="slot-rake"
            type="number"
            min={150}
            max={750}
            required
            value={rakeLengthMeters}
            onChange={(e) => setRakeLengthMeters(e.target.value)}
            placeholder="e.g. 540"
            className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label htmlFor="slot-dwell" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Required Dwell (min)
          </label>
          <input
            id="slot-dwell"
            type="number"
            min={0}
            max={60}
            required
            value={requiredDwellMin}
            onChange={(e) => setRequiredDwellMin(e.target.value)}
            placeholder="e.g. 5"
            className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label htmlFor="slot-dir" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Direction
          </label>
          <select
            id="slot-dir"
            value={direction}
            onChange={(e) => setDirection(e.target.value as 'UP' | 'DN')}
            className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B111E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
          >
            <option value="UP">UP Direction</option>
            <option value="DN">DN Direction</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <Search className="w-3.5 h-3.5" />
          {loading ? 'Searching...' : 'Find Safe Slots'}
        </button>
      </form>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {slots === null ? (
        <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
          Enter train parameters above and click &ldquo;Find Safe Slots&rdquo; to scan all platforms and loops.
        </div>
      ) : slots.length === 0 ? (
        <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
          No conflict-free slots found for a {rakeLengthMeters}m {trainCategory} rake at {selectedStation}. Try reducing dwell or checking another direction.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="vacant-slots-list">
          {slots.map((slot, idx) => (
            <div
              key={slot.id}
              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-teal-600 dark:text-teal-400 font-semibold">
                    Rank #{idx + 1} · {slot.platformCode} ({slot.lengthMeters}m)
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatMinutesIST(slot.startMin)} – {formatMinutesIST(slot.endMin)} IST ({slot.durationMin} min window)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {slot.platformName} · Safety margin: {slot.safetyMarginMin} min · Knock-on impact: {slot.estimatedImpactMin} min
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onHighlightSlot(slot.id, slot.stationCode)}
                  className="px-3 py-1.5 rounded-lg border border-teal-500/50 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs font-medium inline-flex items-center gap-1 shrink-0"
                >
                  <MapPin className="w-3.5 h-3.5" /> Show on Timeline
                </button>
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                {slot.safetyChecks.slice(0, 4).map((c) => (
                  <span key={c.constraintKey} className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    {c.label}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
