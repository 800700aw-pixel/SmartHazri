import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  X,
  Upload,
  Link2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import type { HazriDatabase } from '../types/hazri';
import { classNameLabel, formatReadableDate } from '../lib/utils';
import { decodeSyncPacket, type ClassSyncPacket } from '../lib/headSync';
import { parseBackupFile } from '../lib/localStore';

interface MergeSyncModalProps {
  initialPacket: ClassSyncPacket | null;
  onMergePacket: (packet: ClassSyncPacket) => void;
  onMergeDatabase: (incoming: HazriDatabase) => void;
  onClose: () => void;
}

export function MergeSyncModal({
  initialPacket,
  onMergePacket,
  onMergeDatabase,
  onClose,
}: MergeSyncModalProps) {
  const [packet, setPacket] = useState<ClassSyncPacket | null>(initialPacket);
  const [pasteText, setPasteText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    if (!packet) return null;
    const byId = new Map(packet.records.map((r) => [r.studentId, r]));
    let present = 0;
    let late = 0;
    const absentNames: string[] = [];
    for (const s of packet.students) {
      const r = byId.get(s.id);
      if (!r) continue;
      if (r.status === 'present') present += 1;
      else if (r.status === 'late') late += 1;
      else absentNames.push(`${s.rollNumber}. ${s.name}`);
    }
    return {
      total: packet.students.length,
      marked: packet.records.length,
      present,
      late,
      absentNames,
    };
  }, [packet]);

  const handleDecodePaste = async () => {
    if (!pasteText.trim()) return;
    setError(null);
    setLoading(true);
    const decoded = await decodeSyncPacket(pasteText);
    setLoading(false);
    if (!decoded.ok) {
      setError(decoded.error);
      return;
    }
    setPacket(decoded.packet);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    const text = await file.text();
    const parsed = parseBackupFile(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    onMergeDatabase(parsed.data);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel-strong max-w-md w-full rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              {packet ? <Sparkles className="w-5 h-5" /> : <Link2 className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {packet ? 'Class Report Ready to Merge' : 'Merge Teacher Report'}
              </h2>
              <p className="text-xs text-slate-600">
                {packet
                  ? '1 click mein aapke Dashboard mein jud jayega'
                  : 'WhatsApp .json file chunein ya sync link paste karein'}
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

        {packet && stats ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white/85 border border-slate-200/70 p-4 space-y-1">
              <div className="text-base font-bold text-slate-900">
                {classNameLabel(packet.cls.name, packet.cls.section)}
              </div>
              <div className="text-xs text-slate-600 tabular-nums">
                {formatReadableDate(packet.date)}
                {packet.cls.teacherName ? ` · Teacher: ${packet.cls.teacherName}` : ''}
                {` · ${stats.total} students`}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-100 py-3">
                <div className="text-xl font-bold text-emerald-700">{stats.present}</div>
                <div className="text-xs font-medium text-emerald-800/80">Present</div>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-100 py-3">
                <div className="text-xl font-bold text-amber-700">{stats.late}</div>
                <div className="text-xs font-medium text-amber-800/80">Late</div>
              </div>
              <div className="rounded-2xl bg-rose-50 border border-rose-100 py-3">
                <div className="text-xl font-bold text-rose-700">{stats.absentNames.length}</div>
                <div className="text-xs font-medium text-rose-800/80">Absent</div>
              </div>
            </div>

            {stats.absentNames.length > 0 && (
              <div className="rounded-2xl bg-rose-50/75 border border-rose-100 px-3.5 py-2.5 text-xs text-rose-800 leading-relaxed">
                <strong>Absent:</strong> {stats.absentNames.join(', ')}
              </div>
            )}

            <p className="text-xs text-slate-500 leading-relaxed">
              Baaki sab classes aur purani dates safe rahengi — sirf{' '}
              <strong>{classNameLabel(packet.cls.name, packet.cls.section)}</strong> ka{' '}
              <strong>{formatReadableDate(packet.date)}</strong> ka data update/merge hoga.
            </p>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  onMergePacket(packet);
                  onClose();
                }}
                className="w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-semibold shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-blue-500 inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Merge Now (1-Click)</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[40px] rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Option 1: Pick .json file directly for 1-click merge */}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full min-h-[52px] px-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-semibold shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-blue-500 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Pick Teacher Backup (.json) & Merge</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-400">
              <div className="flex-1 h-px bg-slate-200" />
              <span>OR PASTE WHATSAPP MESSAGE</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            <div className="space-y-2.5">
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  setError(null);
                }}
                placeholder="WhatsApp message ya #sync= link yahan paste karein..."
                className="w-full p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              <button
                type="button"
                onClick={handleDecodePaste}
                disabled={loading || !pasteText.trim()}
                className="w-full min-h-[42px] px-4 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-sm font-semibold hover:bg-indigo-50 disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Reading Report...' : 'Preview & Merge Link'}
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
