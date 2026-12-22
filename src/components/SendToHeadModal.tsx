import { useEffect, useMemo, useState } from 'react';
import {
  Send,
  X,
  Share2,
  Copy,
  Check,
  AlertCircle,
  MessageCircle,
  FileJson,
} from 'lucide-react';
import type {
  AttendanceRecord,
  HazriDatabase,
  SchoolClass,
  SchoolSettings,
  Student,
} from '../types/hazri';
import { classNameLabel, formatReadableDate } from '../lib/utils';
import {
  buildClassSyncPacket,
  buildHeadSyncUrl,
  buildWhatsAppHref,
  buildWhatsAppSummaryMessage,
  createClassOnlyDatabase,
  encodeSyncPacket,
  shareJsonBackupFile,
} from '../lib/headSync';

interface SendToHeadModalProps {
  db: HazriDatabase;
  schoolClass: SchoolClass;
  date: string;
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  settings: SchoolSettings;
  onSaveHeadPhone: (headPhone: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
  onClose: () => void;
}

export function SendToHeadModal({
  db,
  schoolClass,
  date,
  students,
  attendanceRecords,
  settings,
  onSaveHeadPhone,
  onNotify,
  onClose,
}: SendToHeadModalProps) {
  const [headPhone, setHeadPhone] = useState(settings.headPhone || '');
  const [syncUrl, setSyncUrl] = useState('');
  const [encoding, setEncoding] = useState(true);
  const [copied, setCopied] = useState(false);
  const [sharingFile, setSharingFile] = useState(false);

  const label = classNameLabel(schoolClass.name, schoolClass.section);

  const stats = useMemo(() => {
    const clsStudents = students.filter((s) => s.classId === schoolClass.id);
    const clsRecords = attendanceRecords.filter(
      (r) => r.classId === schoolClass.id && r.date === date,
    );
    const byId = new Map(clsRecords.map((r) => [r.studentId, r]));
    let present = 0;
    let late = 0;
    let pending = 0;
    const absent: Student[] = [];
    for (const s of clsStudents) {
      const r = byId.get(s.id);
      if (!r) pending += 1;
      else if (r.status === 'present') present += 1;
      else if (r.status === 'late') late += 1;
      else absent.push(s);
    }
    return { total: clsStudents.length, present, late, pending, absent };
  }, [students, attendanceRecords, schoolClass.id, date]);

  useEffect(() => {
    let active = true;
    const generate = async () => {
      setEncoding(true);
      const packet = buildClassSyncPacket({
        schoolClass,
        students,
        attendanceRecords,
        date,
      });
      const token = await encodeSyncPacket(packet);
      if (active) {
        setSyncUrl(buildHeadSyncUrl(token));
        setEncoding(false);
      }
    };
    void generate();
    return () => {
      active = false;
    };
  }, [schoolClass, students, attendanceRecords, date]);

  const message = useMemo(() => {
    if (!syncUrl) return '';
    return buildWhatsAppSummaryMessage({
      settings,
      schoolClass,
      date,
      students,
      records: attendanceRecords,
      syncUrl,
    });
  }, [settings, schoolClass, date, students, attendanceRecords, syncUrl]);

  const whatsappHref = useMemo(() => {
    if (!message) return '#';
    return buildWhatsAppHref(headPhone, message);
  }, [headPhone, message]);

  const handleSavePhoneIfChanged = () => {
    const trimmed = headPhone.trim();
    if (trimmed !== (settings.headPhone || '').trim()) {
      onSaveHeadPhone(trimmed);
    }
  };

  const handleCopy = async () => {
    if (!message) return;
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      onNotify('WhatsApp report & 1-click merge link copied!');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Could not copy automatically.', 'error');
    }
  };

  const handleShareClassJson = async () => {
    setSharingFile(true);
    try {
      const classDb = createClassOnlyDatabase(db, schoolClass);
      const result = await shareJsonBackupFile({
        payload: classDb,
        fileNamePrefix: label,
        title: `SmartHazri Backup — ${label}`,
        text: `${settings.schoolName}\n${label} full class backup (${formatReadableDate(date)}). Open SmartHazri → Merge Report to import.`,
      });
      if (result === 'shared') {
        onNotify(`${label} backup file shared!`);
      } else if (result === 'downloaded') {
        onNotify(`${label} backup (.json) downloaded! Send it on WhatsApp.`, 'info');
      }
    } finally {
      setSharingFile(false);
    }
  };

  const isLinkTooLong = syncUrl.length > 3500;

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
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Send to Head (WhatsApp)</h2>
              <p className="text-xs text-slate-600 tabular-nums">
                {label} · {formatReadableDate(date)}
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

        {/* Summary Chips */}
        <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-100 py-2.5 px-1">
            <div className="text-lg font-bold text-emerald-700">{stats.present}</div>
            <div className="text-[11px] font-medium text-emerald-800/80">Present</div>
          </div>
          <div className="rounded-2xl bg-amber-50 border border-amber-100 py-2.5 px-1">
            <div className="text-lg font-bold text-amber-700">{stats.late}</div>
            <div className="text-[11px] font-medium text-amber-800/80">Late</div>
          </div>
          <div className="rounded-2xl bg-rose-50 border border-rose-100 py-2.5 px-1">
            <div className="text-lg font-bold text-rose-700">{stats.absent.length}</div>
            <div className="text-[11px] font-medium text-rose-800/80">Absent</div>
          </div>
          <div className="rounded-2xl bg-slate-100 border border-slate-200/70 py-2.5 px-1">
            <div className="text-lg font-bold text-slate-700">{stats.pending}</div>
            <div className="text-[11px] font-medium text-slate-600">Pending</div>
          </div>
        </div>

        {stats.absent.length > 0 && (
          <div className="rounded-2xl bg-rose-50/70 border border-rose-100 px-3.5 py-2.5 text-xs text-rose-800 leading-relaxed">
            <strong>Absent:</strong>{' '}
            {stats.absent.map((s) => `${s.rollNumber}. ${s.name}`).join(', ')}
          </div>
        )}

        {/* Headmaster WhatsApp Number */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Headmaster WhatsApp Number (saves automatically)
          </label>
          <input
            type="tel"
            value={headPhone}
            onChange={(e) => setHeadPhone(e.target.value)}
            onBlur={handleSavePhoneIfChanged}
            placeholder="e.g. 9811100101 (leave blank to pick contact)"
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
        </div>

        {isLinkTooLong && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              This class is large, so the link is long. Use <strong>Share Backup File (.json)</strong> below if WhatsApp trims the link.
            </span>
          </div>
        )}

        {/* Primary 1-Click WhatsApp Action */}
        <div className="space-y-2.5 pt-1">
          <a
            href={encoding ? undefined : whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (encoding) {
                e.preventDefault();
                return;
              }
              handleSavePhoneIfChanged();
              onNotify(`WhatsApp opened with ${label} report & 1-click merge link!`);
            }}
            className={`w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-semibold shadow-md shadow-emerald-500/25 hover:from-emerald-500 hover:to-teal-500 inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
              encoding ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <Send className="w-4 h-4" />
            <span>{encoding ? 'Preparing 1-Click Link...' : 'Send on WhatsApp (1-Click)'}</span>
          </a>

          <p className="text-[11px] text-center text-slate-500 leading-snug">
            Headmaster jaise hi WhatsApp link par tap karenge, unke SmartHazri app mein 1-click Merge popup khul jayega.
          </p>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleShareClassJson}
              disabled={sharingFile}
              className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {sharingFile ? (
                <span>Sharing...</span>
              ) : (
                <>
                  <FileJson className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>Full .json File</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={encoding || !message}
              className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-slate-600">
          <Share2 className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
          <span>
            Pure mahine ka history bhejne ke liye <strong>Full .json File</strong> tap karein aur WhatsApp par share karein.
          </span>
        </div>
      </div>
    </div>
  );
}
