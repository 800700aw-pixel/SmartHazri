import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  X,
  Clock,
  MessageSquare,
  Search,
  Calendar,
  CheckCheck,
  Smartphone,
  StickyNote,
  AlertCircle,
  Copy,
  MessageCircle,
} from 'lucide-react';
import type {
  AttendanceRecord,
  AttendanceStatus,
  SchoolClass,
  SchoolSettings,
  Student,
} from '../types/hazri';
import {
  buildSmsHref,
  classNameLabel,
  formatReadableDate,
  formatSchoolTiming,
  formatTime12h,
  getCurrentTimeLabel,
  renderAbsentTemplate,
  sortStudentsByRoll,
} from '../lib/utils';

interface AttendanceViewProps {
  classes: SchoolClass[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  settings: SchoolSettings;
  onMarkStatus: (student: Student, status: AttendanceStatus, note?: string) => void;
  onMarkAllPresent: (studentsToMark: Student[]) => void;
  onUpdateNote: (record: AttendanceRecord, note: string) => void;
  onMarkSmsLaunched: (record: AttendanceRecord) => void;
  onCopyText: (text: string) => void;
  onOpenTimeModal: () => void;
  onOpenSendToHead: () => void;
}

export function AttendanceView({
  classes,
  selectedClassId,
  onSelectClass,
  selectedDate,
  onSelectDate,
  students,
  attendanceRecords,
  settings,
  onMarkStatus,
  onMarkAllPresent,
  onUpdateNote,
  onMarkSmsLaunched,
  onCopyText,
  onOpenTimeModal,
  onOpenSendToHead,
}: AttendanceViewProps) {
  const [search, setSearch] = useState('');
  const [noteModal, setNoteModal] = useState<{ student: Student; record: AttendanceRecord; value: string } | null>(null);

  const schoolTimingLabel = formatSchoolTiming(settings.schoolStartTime, settings.schoolEndTime);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId],
  );

  const classStudents = useMemo(
    () => sortStudentsByRoll(students.filter((s) => s.classId === selectedClassId && s.active)),
    [students, selectedClassId],
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.parentPhone.includes(q),
    );
  }, [classStudents, search]);

  const recordByStudent = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendanceRecords) {
      if (r.classId === selectedClassId && r.date === selectedDate) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [attendanceRecords, selectedClassId, selectedDate]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    for (const s of classStudents) {
      const rec = recordByStudent.get(s.id);
      if (!rec) continue;
      if (rec.status === 'present') present++;
      else if (rec.status === 'late') late++;
      else if (rec.status === 'absent') absent++;
    }
    const unmarked = classStudents.length - (present + absent + late);
    return { present, absent, late, unmarked };
  }, [classStudents, recordByStudent]);

  if (classes.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center max-w-xl mx-auto mt-6">
        <Calendar className="w-10 h-10 text-indigo-500 mx-auto mb-3" />
        <h2 className="text-xl font-semibold text-slate-900">No Classes Yet</h2>
        <p className="mt-2 text-sm text-slate-600">
          Open the <strong>Students</strong> tab to upload an Excel sheet, or open <strong>Backup → Classes</strong> to add a class.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Daily Hazri</h1>
            <div className="text-sm text-slate-600 mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{formatReadableDate(selectedDate)}</span>
              {activeClass && (
                <>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>{classNameLabel(activeClass.name, activeClass.section)}</span>
                </>
              )}
              <span aria-hidden="true" className="text-slate-300">·</span>
              <button
                type="button"
                onClick={onOpenTimeModal}
                className="inline-flex items-center gap-1 text-indigo-700 font-medium hover:text-indigo-500 underline underline-offset-2 cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{schoolTimingLabel}</span>
              </button>
              <span className="text-xs text-slate-500">(Late after {formatTime12h(settings.cutoffTime)})</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="relative flex items-center">
              <Calendar className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => onSelectDate(e.target.value)}
                className="pl-9 pr-3 py-2 min-h-[42px] rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-800 font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </label>

            <button
              type="button"
              onClick={() => onMarkAllPresent(classStudents.filter((s) => !recordByStudent.has(s.id)))}
              disabled={counts.unmarked === 0}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-emerald-600 text-white text-sm font-medium shadow-sm hover:bg-emerald-500 transition-all active:scale-[0.97] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark All Present ({counts.unmarked})</span>
            </button>

            <button
              type="button"
              onClick={onOpenSendToHead}
              disabled={!activeClass}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white text-sm font-semibold shadow-sm hover:from-teal-500 hover:to-emerald-500 transition-all active:scale-[0.97] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Send to Head</span>
            </button>
          </div>
        </div>

        {/* Class Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {classes.map((cls) => {
            const active = cls.id === selectedClassId;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => onSelectClass(cls.id)}
                className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                    : 'bg-white/75 text-slate-700 hover:bg-white'
                }`}
              >
                {classNameLabel(cls.name, cls.section)}
              </button>
            );
          })}
        </div>

        {/* Search + Counts */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search roll no, student, phone..."
              className="w-full pl-10 pr-4 py-2 min-h-[42px] rounded-xl bg-white/85 border border-slate-200/80 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>

          <div className="flex items-center gap-4 text-xs sm:text-sm tabular-nums text-slate-700 flex-wrap">
            <span><strong className="text-emerald-700 font-semibold">{counts.present}</strong> Present</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span><strong className="text-amber-700 font-semibold">{counts.late}</strong> Late</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span><strong className="text-rose-700 font-semibold">{counts.absent}</strong> Absent</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span><strong className="text-slate-900 font-semibold">{counts.unmarked}</strong> Pending</span>
          </div>
        </div>
      </div>

      {/* Helper tip */}
      <div className="flex items-center gap-2.5 px-4 text-xs text-slate-600">
        <MessageSquare className="w-4 h-4 text-indigo-600 shrink-0" />
        <span>
          <strong>Absent</strong> mark karte hi exact time record hota hai aur free <strong>Phone SMS</strong> button parent ke number aur message ke saath ready ho jata hai.
        </span>
      </div>

      {/* Roll list */}
      {filteredStudents.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center">
          <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm text-slate-600">
            {classStudents.length === 0
              ? 'No students enrolled in this class yet. Add students in the Students tab.'
              : 'No matching students found.'}
          </p>
        </div>
      ) : (
        <div className="glass-panel rounded-3xl divide-y divide-slate-200/70 overflow-hidden">
          {filteredStudents.map((student, idx) => {
            const record = recordByStudent.get(student.id);
            const smsText = activeClass
              ? renderAbsentTemplate(settings.absentSmsTemplate, {
                  studentName: student.name,
                  className: classNameLabel(activeClass.name, activeClass.section),
                  date: selectedDate,
                  time: record?.markedTime || getCurrentTimeLabel(),
                  schoolName: settings.schoolName,
                  schoolTime: schoolTimingLabel,
                })
              : '';

            return (
              <motion.div
                key={student.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(idx * 0.02, 0.2) }}
                className="p-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/45 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-100 to-sky-100 text-indigo-800 flex items-center justify-center font-mono text-sm font-semibold tabular-nums shrink-0">
                    {student.rollNumber}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 truncate">{student.name}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 tabular-nums">
                      <span>{student.parentName}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono">{student.parentPhone}</span>
                      {record?.markedTime && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1 text-indigo-700 font-medium font-mono">
                            <Clock className="w-3 h-3" />
                            {record.markedTime}
                          </span>
                        </>
                      )}
                    </div>

                    {record?.status === 'absent' && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <a
                          href={buildSmsHref(student.parentPhone, smsText)}
                          onClick={() => onMarkSmsLaunched(record)}
                          className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-500 font-semibold underline underline-offset-2"
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          {record.smsLaunched ? 'SMS Opened — Resend' : 'Send Parent SMS'}
                        </a>
                        <button
                          type="button"
                          onClick={() => onCopyText(smsText)}
                          className="inline-flex items-center gap-1 text-slate-600 hover:text-indigo-600 font-medium cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          Copy SMS
                        </button>
                      </div>
                    )}

                    {record?.note && (
                      <p className="mt-1 text-xs text-slate-500">Note: {record.note}</p>
                    )}
                  </div>
                </div>

                {/* 44px thumb-friendly buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onMarkStatus(student, 'present', record?.note || '')}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.95] cursor-pointer whitespace-nowrap shrink-0 ${
                      record?.status === 'present'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25'
                        : 'bg-white/90 text-emerald-700 border border-emerald-200/80 hover:bg-emerald-50'
                    }`}
                    aria-pressed={record?.status === 'present'}
                  >
                    <Check className="w-4 h-4" />
                    <span>Present</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onMarkStatus(student, 'late', record?.note || '')}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.95] cursor-pointer whitespace-nowrap shrink-0 ${
                      record?.status === 'late'
                        ? 'bg-amber-500 text-white shadow-md shadow-amber-500/25'
                        : 'bg-white/90 text-amber-700 border border-amber-200/80 hover:bg-amber-50'
                    }`}
                    aria-pressed={record?.status === 'late'}
                  >
                    <Clock className="w-4 h-4" />
                    <span>Late</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onMarkStatus(student, 'absent', record?.note || '')}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.95] cursor-pointer whitespace-nowrap shrink-0 ${
                      record?.status === 'absent'
                        ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25'
                        : 'bg-white/90 text-rose-700 border border-rose-200/80 hover:bg-rose-50'
                    }`}
                    aria-pressed={record?.status === 'absent'}
                  >
                    <X className="w-4 h-4" />
                    <span>Absent</span>
                  </button>

                  {record && (
                    <button
                      type="button"
                      onClick={() => setNoteModal({ student, record, value: record.note || '' })}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-white/80 border border-slate-200/80 text-slate-600 hover:bg-white hover:text-indigo-600 flex items-center justify-center cursor-pointer"
                      aria-label={`Add note for ${student.name}`}
                      title="Add remark"
                    >
                      <StickyNote className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Note modal */}
      {noteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-sm p-4"
          onClick={() => setNoteModal(null)}
        >
          <div
            className="glass-panel-strong max-w-sm w-full rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900">Attendance Note</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {noteModal.student.name} · {noteModal.record.markedTime}
            </p>
            <textarea
              value={noteModal.value}
              onChange={(e) => setNoteModal({ ...noteModal, value: e.target.value.slice(0, 200) })}
              placeholder="e.g. Medical leave, parent called..."
              rows={3}
              className="mt-4 w-full rounded-xl bg-white border border-slate-200 p-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteModal(null)}
                className="px-4 py-2 min-h-[40px] rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateNote(noteModal.record, noteModal.value.trim());
                  setNoteModal(null);
                }}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 cursor-pointer"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
