import { useMemo, useState } from 'react';
import {
  CheckSquare,
  Square,
  Smartphone,
  MessageSquare,
  History,
  Copy,
  Save,
} from 'lucide-react';
import type { Notice, SchoolClass, SchoolSettings, SmsLog, Student } from '../types/hazri';
import { buildSmsHref, classNameLabel, sortStudentsByRoll } from '../lib/utils';

interface BroadcastViewProps {
  classes: SchoolClass[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  students: Student[];
  notices: Notice[];
  smsLogs: SmsLog[];
  settings: SchoolSettings;
  onSaveNotice: (params: {
    schoolClass: SchoolClass;
    title: string;
    message: string;
    recipients: Student[];
  }) => void;
  onCopyText: (text: string) => void;
}

const QUICK_TEMPLATES = [
  {
    label: 'Holiday Notice',
    title: 'School Holiday Tomorrow',
    body: 'Dear Parents, school will remain closed tomorrow due to an official holiday. Regular classes resume the next day.',
  },
  {
    label: 'PTM Reminder',
    title: 'Parent Teacher Meeting',
    body: 'Dear Parents, Parent Teacher Meeting (PTM) is scheduled this Saturday from 9:00 AM to 12:30 PM. Kindly attend on time.',
  },
  {
    label: 'Exam Alert',
    title: 'Upcoming Unit Test',
    body: 'Dear Parents, unit tests begin next Monday. Please ensure your child revises the syllabus and arrives 15 minutes early.',
  },
  {
    label: 'Fee Reminder',
    title: 'Monthly Fee Reminder',
    body: 'Dear Parents, this is a gentle reminder to clear pending monthly school dues by the 10th of this month. Thank you.',
  },
];

export function BroadcastView({
  classes,
  selectedClassId,
  onSelectClass,
  students,
  notices,
  smsLogs,
  settings,
  onSaveNotice,
  onCopyText,
}: BroadcastViewProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [allMode, setAllMode] = useState(true);
  const [tab, setTab] = useState<'compose' | 'logs'>('compose');

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId],
  );

  const classStudents = useMemo(
    () => sortStudentsByRoll(students.filter((s) => s.classId === selectedClassId && s.active)),
    [students, selectedClassId],
  );

  const effectiveSelected = useMemo(() => {
    if (allMode) return classStudents;
    const set = new Set(selectedIds);
    return classStudents.filter((s) => set.has(s.id));
  }, [allMode, classStudents, selectedIds]);

  const toggleAll = () => {
    if (allMode) {
      setAllMode(false);
      setSelectedIds([]);
    } else {
      setAllMode(true);
      setSelectedIds(classStudents.map((s) => s.id));
    }
  };

  const toggleStudent = (id: string) => {
    if (allMode) {
      setAllMode(false);
      setSelectedIds(classStudents.filter((s) => s.id !== id).map((s) => s.id));
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const finalMessage = useMemo(() => {
    const base = message.trim();
    if (!base) return '';
    return `${title.trim() ? `${title.trim()}: ` : ''}${base} - ${settings.schoolName}`.slice(0, 480);
  }, [message, title, settings.schoolName]);

  const smsCombinedHref = useMemo(() => {
    if (effectiveSelected.length === 0 || !finalMessage) return '';
    const phones = effectiveSelected.map((s) => s.parentPhone.replace(/[^\d+]/g, '')).join(',');
    return `sms:${phones}?body=${encodeURIComponent(finalMessage)}`;
  }, [effectiveSelected, finalMessage]);

  const handleSaveAndLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || effectiveSelected.length === 0 || !title.trim() || !message.trim()) return;
    onSaveNotice({
      schoolClass: activeClass,
      title: title.trim(),
      message: finalMessage,
      recipients: effectiveSelected,
    });
    setTitle('');
    setMessage('');
  };

  if (classes.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center max-w-xl mx-auto mt-6">
        <MessageSquare className="w-10 h-10 text-indigo-500 mx-auto mb-3" />
        <h2 className="text-xl font-semibold text-slate-900">No Classes Yet</h2>
        <p className="mt-2 text-sm text-slate-600">
          Add classes and students first to broadcast notices via Phone SMS.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Class Notices & SMS</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Select all or specific students and send directly via your phone&apos;s free SMS app
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('compose')}
            className={`px-3.5 py-1.5 min-h-[36px] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'compose' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Compose Notice
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`px-3.5 py-1.5 min-h-[36px] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'logs' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            History ({smsLogs.length})
          </button>
        </div>
      </div>

      {tab === 'compose' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleSaveAndLog} className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Target Class</label>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {classes.map((cls) => {
                  const active = cls.id === selectedClassId;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => {
                        onSelectClass(cls.id);
                        setAllMode(true);
                      }}
                      className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white/80 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {classNameLabel(cls.name, cls.section)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Quick Templates</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setTitle(tpl.title);
                      setMessage(tpl.body);
                    }}
                    className="px-3 py-1.5 min-h-[36px] rounded-xl bg-white/80 border border-slate-200/80 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 transition-colors cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="notice-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Notice Heading
              </label>
              <input
                id="notice-title"
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Tomorrow PTM / Holiday Notice"
                className="w-full px-4 py-2.5 min-h-[44px] rounded-xl bg-white/90 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="notice-msg" className="text-xs font-semibold text-slate-700">
                  SMS Message
                </label>
                <span className="text-xs text-slate-500 font-mono tabular-nums">{message.length} / 420</span>
              </div>
              <textarea
                id="notice-msg"
                required
                rows={4}
                maxLength={420}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write important information for parents..."
                className="w-full p-4 rounded-xl bg-white/90 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              {smsCombinedHref ? (
                <a
                  href={smsCombinedHref}
                  onClick={() => {
                    if (activeClass && title.trim() && message.trim()) {
                      onSaveNotice({
                        schoolClass: activeClass,
                        title: title.trim(),
                        message: finalMessage,
                        recipients: effectiveSelected,
                      });
                    }
                  }}
                  className="flex-1 min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-semibold shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-blue-500 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Open Phone SMS ({effectiveSelected.length})</span>
                </a>
              ) : (
                <button
                  type="submit"
                  disabled
                  className="flex-1 min-h-[48px] px-5 rounded-xl bg-indigo-400 text-white text-sm font-semibold opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Open Phone SMS ({effectiveSelected.length})</span>
                </button>
              )}

              <button
                type="submit"
                disabled={effectiveSelected.length === 0 || !title.trim() || !message.trim()}
                className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-medium hover:bg-slate-50 inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4 text-indigo-600" />
                Save Only
              </button>

              {effectiveSelected.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onCopyText(effectiveSelected.map((s) => s.parentPhone).join(', '))
                  }
                  className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Copy className="w-4 h-4" />
                  Copy Numbers
                </button>
              )}
            </div>
          </form>

          {/* Recipients list */}
          <div className="lg:col-span-5 glass-panel rounded-3xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Recipients</h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {effectiveSelected.length} of {classStudents.length} selected
                </p>
              </div>
              <button
                type="button"
                onClick={toggleAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                {allMode ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                <span>{allMode ? 'All Selected' : 'Select All'}</span>
              </button>
            </div>

            {classStudents.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No students in this class.</p>
            ) : (
              <div className="mt-2 max-h-[380px] overflow-y-auto divide-y divide-slate-100">
                {classStudents.map((s) => {
                  const checked = allMode || selectedIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleStudent(s.id)}
                      className="w-full flex items-center gap-3 py-2.5 px-2 text-left hover:bg-white/60 rounded-xl transition-colors cursor-pointer min-h-[48px]"
                    >
                      {checked ? (
                        <CheckSquare className="w-5 h-5 text-indigo-600 shrink-0" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-300 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {s.rollNumber}. {s.name}
                        </p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums truncate">
                          {s.parentName} · {s.parentPhone}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {notices.length > 0 && (
            <div className="glass-panel rounded-3xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <History className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">Saved Class Notices</h2>
              </div>
              <div className="divide-y divide-slate-200/70">
                {notices.slice(0, 20).map((n) => (
                  <div key={n.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums shrink-0 sm:text-right">
                      {n.className} · {n.recipientCount} parents
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="glass-panel rounded-3xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/70">
              <h2 className="text-base font-semibold text-slate-900">SMS Log</h2>
            </div>
            {smsLogs.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">No absent alerts or notices logged yet.</p>
            ) : (
              <div className="divide-y divide-slate-200/60 max-h-[520px] overflow-y-auto">
                {smsLogs.slice(0, 100).map((log) => (
                  <div key={log.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                        <strong className="text-slate-900 font-semibold text-sm">{log.recipientName}</strong>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono tabular-nums">{log.recipientPhone}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span>{log.type === 'absent_alert' ? 'Absent Alert' : 'Broadcast'}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{log.message}</p>
                    </div>
                    <a
                      href={buildSmsHref(log.recipientPhone, log.message)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500 whitespace-nowrap shrink-0"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      Send SMS
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
