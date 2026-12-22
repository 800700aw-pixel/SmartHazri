import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Download,
  Printer,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
  ArrowRight,
  HardDrive,
  Upload,
} from 'lucide-react';
import {
  SCHOOL_LOGO_URL,
  type AppView,
  type AttendanceRecord,
  type SchoolClass,
  type SchoolSettings,
  type Student,
} from '../types/hazri';
import {
  classNameLabel,
  downloadMonthlyCsv,
  formatDateTimeLabel,
  formatMonthLabel,
  formatSchoolTiming,
  formatTime12h,
  getDaysInMonth,
  sortStudentsByRoll,
} from '../lib/utils';

interface DashboardViewProps {
  classes: SchoolClass[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  selectedMonth: string;
  onSelectMonth: (monthKey: string) => void;
  todayDate: string;
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  settings: SchoolSettings;
  onNavigate: (view: AppView) => void;
  onExportBackup: () => void;
  onLoadSample: () => void;
  onOpenTimeModal: () => void;
  onOpenMergeModal: () => void;
}

export function DashboardView({
  classes,
  selectedClassId,
  onSelectClass,
  selectedMonth,
  onSelectMonth,
  todayDate,
  students,
  attendanceRecords,
  settings,
  onNavigate,
  onExportBackup,
  onLoadSample,
  onOpenTimeModal,
  onOpenMergeModal,
}: DashboardViewProps) {
  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId],
  );

  const scopedStudents = useMemo(() => {
    const active = students.filter((s) => s.active);
    if (selectedClassId === 'all') return active;
    return sortStudentsByRoll(active.filter((s) => s.classId === selectedClassId));
  }, [students, selectedClassId]);

  const scopedRecords = useMemo(() => {
    return attendanceRecords.filter((r) => {
      if (r.monthKey !== selectedMonth) return false;
      if (selectedClassId !== 'all' && r.classId !== selectedClassId) return false;
      return true;
    });
  }, [attendanceRecords, selectedClassId, selectedMonth]);

  const todayStats = useMemo(() => {
    const todayRecs = attendanceRecords.filter((r) => {
      if (r.date !== todayDate) return false;
      if (selectedClassId !== 'all' && r.classId !== selectedClassId) return false;
      return true;
    });
    const present = todayRecs.filter((r) => r.status === 'present').length;
    const late = todayRecs.filter((r) => r.status === 'late').length;
    const absent = todayRecs.filter((r) => r.status === 'absent').length;
    const marked = present + late + absent;
    const rate = marked > 0 ? Math.round(((present + late) / marked) * 100) : 0;
    return { present, late, absent, marked, rate, total: scopedStudents.length };
  }, [attendanceRecords, todayDate, selectedClassId, scopedStudents.length]);

  const chartData = useMemo(() => {
    const days = getDaysInMonth(selectedMonth);
    const bucket = new Map<string, { day: string; Present: number; Late: number; Absent: number }>();
    for (const d of days) {
      bucket.set(d, { day: d.slice(8), Present: 0, Late: 0, Absent: 0 });
    }
    for (const r of scopedRecords) {
      const entry = bucket.get(r.date);
      if (!entry) continue;
      if (r.status === 'present') entry.Present++;
      else if (r.status === 'late') entry.Late++;
      else if (r.status === 'absent') entry.Absent++;
    }
    return Array.from(bucket.values());
  }, [selectedMonth, scopedRecords]);

  const studentSummaryRows = useMemo(() => {
    const map = new Map<string, { present: number; late: number; absent: number; lastTime: string }>();
    for (const r of scopedRecords) {
      const cur = map.get(r.studentId) || { present: 0, late: 0, absent: 0, lastTime: '' };
      if (r.status === 'present') cur.present++;
      else if (r.status === 'late') cur.late++;
      else cur.absent++;
      if (r.markedTime) cur.lastTime = r.markedTime;
      map.set(r.studentId, cur);
    }
    return scopedStudents.map((s) => {
      const stats = map.get(s.id) || { present: 0, late: 0, absent: 0, lastTime: '-' };
      const total = stats.present + stats.late + stats.absent;
      const pct = total > 0 ? Math.round(((stats.present + stats.late) / total) * 100) : 0;
      const cls = classes.find((c) => c.id === s.classId);
      return {
        student: s,
        className: cls ? classNameLabel(cls.name, cls.section) : '-',
        ...stats,
        total,
        pct,
      };
    });
  }, [scopedRecords, scopedStudents, classes]);

  const schoolTimingLabel = formatSchoolTiming(settings.schoolStartTime, settings.schoolEndTime);

  const handleDownloadCsv = () => {
    const label =
      selectedClassId === 'all'
        ? 'All Classes'
        : activeClass
          ? classNameLabel(activeClass.name, activeClass.section)
          : 'Class';
    downloadMonthlyCsv({
      settings,
      className: label,
      monthKey: selectedMonth,
      students: scopedStudents,
      records: scopedRecords,
    });
  };

  if (classes.length === 0) {
    return (
      <div className="glass-panel-strong rounded-3xl p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6">
        <img
          src={SCHOOL_LOGO_URL}
          alt={settings.schoolName}
          className="w-24 h-24 object-contain mx-auto mb-4 bg-white rounded-2xl p-2 shadow-sm"
        />
        <p className="text-xs font-medium text-emerald-700">{settings.societyName}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{settings.schoolName}</h1>
        <p className="text-xs text-slate-500 mt-1">
          {settings.schoolAddress} · School Time: {schoolTimingLabel}
        </p>
        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onLoadSample}
            className="min-h-[48px] px-6 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-semibold shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-blue-500 transition-all cursor-pointer"
          >
            Load Sample Class (8 Students)
          </button>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="min-h-[48px] px-6 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-medium hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Upload Excel Roster</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenMergeModal}
            className="min-h-[48px] px-6 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold hover:bg-emerald-100 inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Merge Teacher Report</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Official School Banner + Controls */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={SCHOOL_LOGO_URL}
              alt={settings.schoolName}
              className="w-16 h-16 sm:w-20 sm:h-20 object-contain rounded-2xl bg-white p-1.5 shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-rose-700 truncate">{settings.societyName}</p>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight leading-snug">
                {settings.schoolName}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-600 tabular-nums">
                <span>{settings.schoolAddress}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={onOpenTimeModal}
                  className="no-print inline-flex items-center gap-1 text-indigo-700 font-semibold hover:text-indigo-500 underline underline-offset-2 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{schoolTimingLabel} (Change)</span>
                </button>
                <span className="hidden print:inline font-medium">School Time: {schoolTimingLabel}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <select
              value={selectedClassId}
              onChange={(e) => onSelectClass(e.target.value)}
              aria-label="Select class"
              className="min-h-[42px] px-3.5 rounded-xl bg-white/90 border border-slate-200 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {classNameLabel(c.name, c.section)}
                </option>
              ))}
            </select>

            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onSelectMonth(e.target.value)}
              aria-label="Select month"
              className="min-h-[42px] px-3.5 rounded-xl bg-white/90 border border-slate-200 text-sm font-medium text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />

            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={scopedStudents.length === 0}
              className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-semibold shadow-sm hover:from-indigo-500 hover:to-blue-500 inline-flex items-center gap-2 transition-all active:scale-[0.97] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Download CSV</span>
            </button>

            <button
              type="button"
              onClick={onOpenMergeModal}
              className="min-h-[42px] px-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold hover:bg-emerald-100 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>Merge Report</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[42px] px-3.5 rounded-xl bg-white/90 border border-slate-200 text-slate-700 text-sm font-medium hover:bg-white inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Print</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-3xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Present Today</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2.5 text-3xl font-bold text-slate-900 tabular-nums">{todayStats.present}</div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">of {todayStats.total} students</p>
        </div>

        <div className="glass-panel rounded-3xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Absent Today</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2.5 text-3xl font-bold text-slate-900 tabular-nums">{todayStats.absent}</div>
          <p className="mt-1 text-xs text-slate-500">SMS alerts ready</p>
        </div>

        <div className="glass-panel rounded-3xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Late Arrivals</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2.5 text-3xl font-bold text-slate-900 tabular-nums">{todayStats.late}</div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            After {formatTime12h(settings.cutoffTime)}
          </p>
        </div>

        <div className="glass-panel rounded-3xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Today&apos;s Rate</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2.5 text-3xl font-bold text-slate-900 tabular-nums">{todayStats.rate}%</div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {todayStats.marked > 0 ? `${todayStats.marked} marked` : 'Not marked yet'}
          </p>
        </div>
      </div>

      {/* Chart + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 glass-panel rounded-3xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Monthly Attendance Trend</h2>
              <p className="text-xs text-slate-500">{formatMonthLabel(selectedMonth)}</p>
            </div>
            <div className="hidden sm:flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Present
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Late
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Absent
              </span>
            </div>
          </div>

          <div className="w-full h-64 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid rgba(255,255,255,0.9)',
                    background: 'rgba(255,255,255,0.92)',
                    backdropFilter: 'blur(12px)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Present" stackId="a" fill="#10b981" />
                <Bar dataKey="Late" stackId="a" fill="#f59e0b" />
                <Bar dataKey="Absent" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 glass-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 no-print">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-slate-900">Your Classes</h2>
              <Users className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="divide-y divide-slate-200/70">
              {classes.slice(0, 5).map((c) => {
                const count = students.filter((s) => s.classId === c.id && s.active).length;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelectClass(c.id);
                      onNavigate('attendance');
                    }}
                    className="w-full py-3 flex items-center justify-between text-left hover:bg-white/50 px-2 rounded-xl transition-colors cursor-pointer min-h-[48px]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {classNameLabel(c.name, c.section)}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {c.teacherName || 'No teacher set'} · {count} students
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Mark Today&apos;s Hazri
            </button>
            <button
              type="button"
              onClick={onExportBackup}
              className="w-full min-h-[42px] rounded-xl bg-white/85 border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-white inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <HardDrive className="w-3.5 h-3.5 text-indigo-600" />
              <span>Save Backup ({formatDateTimeLabel(settings.lastBackupAt)})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Monthly Register Summary (Printable) */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/70 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Monthly Register Summary</h2>
            <p className="text-xs text-slate-500">
              {formatMonthLabel(selectedMonth)} · {studentSummaryRows.length} students
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={scopedStudents.length === 0}
            className="no-print text-xs font-semibold text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Daily CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 text-xs font-semibold text-slate-500">
                <th className="py-3 px-5">Roll</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4 text-right">Present</th>
                <th className="py-3 px-4 text-right">Late</th>
                <th className="py-3 px-4 text-right">Absent</th>
                <th className="py-3 px-4 text-right">Last Time</th>
                <th className="py-3 px-5 text-right">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 tabular-nums">
              {studentSummaryRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    No students enrolled yet.
                  </td>
                </tr>
              ) : (
                studentSummaryRows.map(({ student, className, present, late, absent, lastTime, pct }) => (
                  <tr key={student.id} className="hover:bg-white/40 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs text-slate-600">{student.rollNumber}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{student.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{className}</td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-700 font-medium">{present}</td>
                    <td className="py-3 px-4 text-right font-mono text-amber-700 font-medium">{late}</td>
                    <td className="py-3 px-4 text-right font-mono text-rose-700 font-medium">{absent}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-500">{lastTime}</td>
                    <td className="py-3 px-5 text-right font-mono font-semibold text-slate-900">{pct}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
