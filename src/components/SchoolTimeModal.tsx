import { useState } from 'react';
import { Clock, X } from 'lucide-react';
import { formatSchoolTiming } from '../lib/utils';

interface SchoolTimeModalProps {
  startTime: string;
  endTime: string;
  cutoffTime: string;
  onSave: (times: { schoolStartTime: string; schoolEndTime: string; cutoffTime: string }) => void;
  onClose: () => void;
}

export function SchoolTimeModal({
  startTime,
  endTime,
  cutoffTime,
  onSave,
  onClose,
}: SchoolTimeModalProps) {
  const [schoolStartTime, setSchoolStartTime] = useState(startTime);
  const [schoolEndTime, setSchoolEndTime] = useState(endTime);
  const [lateCutoff, setLateCutoff] = useState(cutoffTime);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      schoolStartTime,
      schoolEndTime,
      cutoffTime: lateCutoff,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="glass-panel-strong max-w-sm w-full rounded-3xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">School Timing</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {formatSchoolTiming(schoolStartTime, schoolEndTime)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time</label>
            <input
              type="time"
              required
              value={schoolStartTime}
              onChange={(e) => setSchoolStartTime(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">End Time</label>
            <input
              type="time"
              required
              value={schoolEndTime}
              onChange={(e) => setSchoolEndTime(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Late Mark Cutoff Time
          </label>
          <input
            type="time"
            required
            value={lateCutoff}
            onChange={(e) => setLateCutoff(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900"
          />
          <p className="mt-1 text-xs text-slate-500">
            Attendance marked after this time is shown as late arrival guidance.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {[
            { label: '9 AM – 2 PM', s: '09:00', e: '14:00', c: '09:15' },
            { label: '7:30 AM – 12:30 PM', s: '07:30', e: '12:30', c: '07:45' },
            { label: '10 AM – 4 PM', s: '10:00', e: '16:00', c: '10:15' },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setSchoolStartTime(preset.s);
                setSchoolEndTime(preset.e);
                setLateCutoff(preset.c);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-xs font-medium text-slate-700 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[42px] rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 min-h-[42px] rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500 cursor-pointer"
          >
            Update Time
          </button>
        </div>
      </form>
    </div>
  );
}
