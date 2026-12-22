import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  ClipboardCheck,
  MessageSquare,
  Users,
  HardDrive,
  WifiOff,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  createEmptyDatabase,
  createSampleDatabase,
  downloadJsonBackup,
  loadLocalDatabase,
  makeNewClass,
  mergeDatabases,
  saveLocalDatabase,
} from './lib/localStore';
import {
  classNameLabel,
  formatSchoolTiming,
  getCurrentMonthKey,
  getCurrentTimeLabel,
  getTodayDateStr,
  renderAbsentTemplate,
  toSafeId,
} from './lib/utils';
import type { ParsedStudentRow } from './lib/excelImport';
import {
  SCHOOL_LOGO_URL,
  type AppView,
  type AttendanceRecord,
  type AttendanceStatus,
  type HazriDatabase,
  type Notice,
  type SchoolClass,
  type SchoolSettings,
  type SmsLog,
  type Student,
} from './types/hazri';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PWAInstallButton } from './components/PWAInstallButton';
import { DashboardView } from './components/DashboardView';
import { AttendanceView } from './components/AttendanceView';
import { BroadcastView } from './components/BroadcastView';
import { StudentsView } from './components/StudentsView';
import { BackupView } from './components/BackupView';
import { SchoolTimeModal } from './components/SchoolTimeModal';
import { SendToHeadModal } from './components/SendToHeadModal';
import { MergeSyncModal } from './components/MergeSyncModal';
import {
  clearSyncTokenFromUrl,
  decodeSyncPacket,
  extractSyncTokenFromLocation,
  mergeSyncPacketIntoDb,
  shareJsonBackupFile,
  type ClassSyncPacket,
} from './lib/headSync';

interface ToastMessage {
  id: number;
  tone: 'success' | 'info' | 'error';
  text: string;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'attendance', label: 'Hazri', icon: ClipboardCheck },
  { id: 'broadcast', label: 'Notices', icon: MessageSquare },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'backup', label: 'Backup', icon: HardDrive },
];

function HazriShell() {
  const isOnline = useOnlineStatus();
  const [db, setDb] = useState<HazriDatabase>(() => loadLocalDatabase());
  const [activeView, setActiveView] = useState<AppView>('attendance');
  const [selectedClassId, setSelectedClassId] = useState<string>(() => loadLocalDatabase().classes[0]?.id || '');
  const [dashboardClassId, setDashboardClassId] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [timeModalOpen, setTimeModalOpen] = useState(false);
  const [sendToHeadOpen, setSendToHeadOpen] = useState(false);
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [incomingSyncPacket, setIncomingSyncPacket] = useState<ClassSyncPacket | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), tone, text });
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Persist every local update immediately to device storage
  useEffect(() => {
    saveLocalDatabase(db);
  }, [db]);

  // Auto-detect incoming WhatsApp 1-click merge link (#sync=...) on open or hash change
  useEffect(() => {
    const checkSyncUrl = async () => {
      const token = extractSyncTokenFromLocation();
      if (!token) return;
      clearSyncTokenFromUrl();
      const decoded = await decodeSyncPacket(token);
      if (decoded.ok) {
        setIncomingSyncPacket(decoded.packet);
        setMergeModalOpen(true);
      } else {
        showToast(decoded.error, 'error');
      }
    };
    void checkSyncUrl();
    window.addEventListener('hashchange', checkSyncUrl);
    return () => window.removeEventListener('hashchange', checkSyncUrl);
  }, [showToast]);

  // Keep selectedClassId valid when classes change
  useEffect(() => {
    if (db.classes.length === 0) {
      if (selectedClassId !== '') setSelectedClassId('');
      if (dashboardClassId !== 'all') setDashboardClassId('all');
      return;
    }
    if (!db.classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(db.classes[0].id);
    }
  }, [db.classes, selectedClassId, dashboardClassId]);

  const handleCopyText = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast('Copied to clipboard.');
      } catch {
        showToast('Could not copy automatically.', 'error');
      }
    },
    [showToast],
  );

  // Mark individual student attendance with exact recorded timestamp
  const handleMarkStatus = (student: Student, status: AttendanceStatus, note = '') => {
    const recordId = `${student.classId}_${selectedDate}_${student.id}`;
    const markedTime = getCurrentTimeLabel();
    const markedAtIso = new Date().toISOString();
    const monthKey = selectedDate.slice(0, 7);

    const newRecord: AttendanceRecord = {
      id: recordId,
      classId: student.classId,
      studentId: student.id,
      studentName: student.name,
      rollNumber: student.rollNumber,
      parentPhone: student.parentPhone,
      date: selectedDate,
      monthKey,
      status,
      markedTime,
      markedAtIso,
      note: note.slice(0, 200),
      smsLaunched: false,
    };

    setDb((prev) => {
      const nextAttendance = [
        ...prev.attendance.filter((r) => r.id !== recordId),
        newRecord,
      ];

      let nextLogs = prev.smsLogs;
      if (status === 'absent' && prev.settings.autoPromptAbsentSms) {
        const cls = prev.classes.find((c) => c.id === student.classId);
        const classLabel = cls ? classNameLabel(cls.name, cls.section) : 'Class';
        const smsText = renderAbsentTemplate(prev.settings.absentSmsTemplate, {
          studentName: student.name,
          className: classLabel,
          date: selectedDate,
          time: markedTime,
          schoolName: prev.settings.schoolName,
          schoolTime: formatSchoolTiming(
            prev.settings.schoolStartTime,
            prev.settings.schoolEndTime,
          ),
        });
        const logEntry: SmsLog = {
          id: toSafeId('sms'),
          type: 'absent_alert',
          classId: student.classId,
          studentId: student.id,
          studentName: student.name,
          recipientName: student.parentName,
          recipientPhone: student.parentPhone,
          message: smsText,
          status: 'ready',
          createdAtIso: markedAtIso,
        };
        nextLogs = [logEntry, ...prev.smsLogs].slice(0, 300);
      }

      return { ...prev, attendance: nextAttendance, smsLogs: nextLogs };
    });

    showToast(
      status === 'absent'
        ? `${student.name} Absent (${markedTime}) · Tap "Send Parent SMS"`
        : `${student.name} ${status === 'present' ? 'Present' : 'Late'} at ${markedTime}`,
      status === 'absent' ? 'info' : 'success',
    );
  };

  const handleMarkAllPresent = (list: Student[]) => {
    if (list.length === 0) return;
    const markedTime = getCurrentTimeLabel();
    const markedAtIso = new Date().toISOString();
    const monthKey = selectedDate.slice(0, 7);

    const newRecs: AttendanceRecord[] = list.map((s) => ({
      id: `${s.classId}_${selectedDate}_${s.id}`,
      classId: s.classId,
      studentId: s.id,
      studentName: s.name,
      rollNumber: s.rollNumber,
      parentPhone: s.parentPhone,
      date: selectedDate,
      monthKey,
      status: 'present',
      markedTime,
      markedAtIso,
      note: '',
      smsLaunched: false,
    }));

    const newIds = new Set(newRecs.map((r) => r.id));
    setDb((prev) => ({
      ...prev,
      attendance: [...prev.attendance.filter((r) => !newIds.has(r.id)), ...newRecs],
    }));
    showToast(`Marked ${list.length} students Present at ${markedTime}.`);
  };

  const handleUpdateNote = (record: AttendanceRecord, note: string) => {
    setDb((prev) => ({
      ...prev,
      attendance: prev.attendance.map((r) => (r.id === record.id ? { ...r, note } : r)),
    }));
    showToast('Attendance note saved.');
  };

  const handleMarkSmsLaunched = (record: AttendanceRecord) => {
    setDb((prev) => ({
      ...prev,
      attendance: prev.attendance.map((r) =>
        r.id === record.id ? { ...r, smsLaunched: true } : r,
      ),
    }));
  };

  const handleSaveNotice = (params: {
    schoolClass: SchoolClass;
    title: string;
    message: string;
    recipients: Student[];
  }) => {
    const nowIso = new Date().toISOString();
    const notice: Notice = {
      id: toSafeId('ntc'),
      classId: params.schoolClass.id,
      className: classNameLabel(params.schoolClass.name, params.schoolClass.section),
      title: params.title,
      message: params.message,
      recipientCount: params.recipients.length,
      createdAtIso: nowIso,
    };
    const logs: SmsLog[] = params.recipients.map((s) => ({
      id: toSafeId('bc'),
      type: 'broadcast',
      classId: params.schoolClass.id,
      studentId: s.id,
      studentName: s.name,
      recipientName: s.parentName,
      recipientPhone: s.parentPhone,
      message: params.message,
      status: 'launched',
      createdAtIso: nowIso,
    }));

    setDb((prev) => ({
      ...prev,
      notices: [notice, ...prev.notices].slice(0, 100),
      smsLogs: [...logs, ...prev.smsLogs].slice(0, 300),
    }));
    showToast(`Notice logged for ${params.recipients.length} parents.`);
  };

  // Student CRUD
  const handleSaveStudent = (payload: {
    id?: string;
    classId: string;
    rollNumber: string;
    name: string;
    parentName: string;
    parentPhone: string;
  }) => {
    setDb((prev) => {
      if (payload.id) {
        return {
          ...prev,
          students: prev.students.map((s) =>
            s.id === payload.id
              ? {
                  ...s,
                  classId: payload.classId,
                  rollNumber: payload.rollNumber,
                  name: payload.name,
                  parentName: payload.parentName,
                  parentPhone: payload.parentPhone,
                }
              : s,
          ),
        };
      }
      const newStudent: Student = {
        id: toSafeId('stu'),
        classId: payload.classId,
        rollNumber: payload.rollNumber,
        name: payload.name,
        parentName: payload.parentName,
        parentPhone: payload.parentPhone,
        active: true,
        createdAtIso: new Date().toISOString(),
      };
      return { ...prev, students: [...prev.students, newStudent] };
    });
    showToast(payload.id ? 'Student updated.' : `${payload.name} added.`);
  };

  const handleDeleteStudent = (student: Student) => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== student.id),
    }));
    showToast(`${student.name} removed.`, 'info');
  };

  const handleImportStudents = (params: {
    rows: ParsedStudentRow[];
    targetClassId: string;
    useClassColumn: boolean;
    skipDuplicates: boolean;
  }) => {
    const parseClassLabel = (label: string): { name: string; section: string } => {
      const trimmed = label.trim();
      const dashParts = trimmed.split(/\s*[-–—]\s*/);
      if (dashParts.length >= 2) {
        return {
          name: dashParts[0].trim() || 'Class',
          section: dashParts.slice(1).join(' ').trim() || 'A',
        };
      }
      const spaceMatch = /^(.+?)\s+([A-Za-z])$/.exec(trimmed);
      if (spaceMatch) {
        return { name: spaceMatch[1].trim(), section: spaceMatch[2].toUpperCase() };
      }
      return { name: trimmed, section: 'A' };
    };

    const normalizeKey = (label: string) =>
      label.toLowerCase().replace(/[^a-z0-9]/g, '');

    const digitsOnly = (phone: string) => phone.replace(/\D/g, '').slice(-10);

    let importedCount = 0;
    let skippedCount = 0;
    let createdClassesCount = 0;
    let nextSelectedId = selectedClassId;

    const nextClasses = [...db.classes];
    const nextStudents = [...db.students];
    const classMap = new Map<string, SchoolClass>();
    nextClasses.forEach((c) => {
      classMap.set(normalizeKey(classNameLabel(c.name, c.section)), c);
    });

    const ensureFallbackClass = (): SchoolClass => {
      const existing = nextClasses.find((c) => c.id === params.targetClassId) || nextClasses[0];
      if (existing) return existing;
      const created = makeNewClass({
        name: 'Class 8',
        section: 'A',
        academicYear: db.settings.academicYear,
        room: 'Room 1',
        teacherName: 'Class Teacher',
      });
      nextClasses.push(created);
      classMap.set(normalizeKey(classNameLabel(created.name, created.section)), created);
      createdClassesCount += 1;
      return created;
    };

    const seenRollsByClass = new Map<string, Set<string>>();
    const seenPhonesByClass = new Map<string, Set<string>>();
    nextStudents.forEach((s) => {
      if (!seenRollsByClass.has(s.classId)) seenRollsByClass.set(s.classId, new Set());
      if (!seenPhonesByClass.has(s.classId)) seenPhonesByClass.set(s.classId, new Set());
      seenRollsByClass.get(s.classId)!.add(s.rollNumber.trim().toLowerCase());
      const d = digitsOnly(s.parentPhone);
      if (d.length >= 10) seenPhonesByClass.get(s.classId)!.add(d);
    });

    const nowIso = new Date().toISOString();

    for (const row of params.rows) {
      let targetClass: SchoolClass | undefined;

      if (params.useClassColumn && row.classLabel.trim()) {
        const parsed = parseClassLabel(row.classLabel);
        const key = normalizeKey(classNameLabel(parsed.name, parsed.section));
        targetClass = classMap.get(key);
        if (!targetClass) {
          targetClass = makeNewClass({
            name: parsed.name,
            section: parsed.section,
            academicYear: db.settings.academicYear,
            room: '',
            teacherName: '',
          });
          nextClasses.push(targetClass);
          classMap.set(key, targetClass);
          createdClassesCount += 1;
        }
      } else {
        targetClass = ensureFallbackClass();
      }

      if (!nextSelectedId) {
        nextSelectedId = targetClass.id;
      }

      if (!seenRollsByClass.has(targetClass.id)) seenRollsByClass.set(targetClass.id, new Set());
      if (!seenPhonesByClass.has(targetClass.id)) seenPhonesByClass.set(targetClass.id, new Set());

      const rollKey = row.rollNumber.trim().toLowerCase();
      const phoneKey = digitsOnly(row.parentPhone);

      if (params.skipDuplicates) {
        const isDupRoll = rollKey && seenRollsByClass.get(targetClass.id)!.has(rollKey);
        const isDupPhone = phoneKey.length >= 10 && seenPhonesByClass.get(targetClass.id)!.has(phoneKey);
        if (isDupRoll || isDupPhone) {
          skippedCount += 1;
          continue;
        }
      }

      seenRollsByClass.get(targetClass.id)!.add(rollKey);
      if (phoneKey.length >= 10) seenPhonesByClass.get(targetClass.id)!.add(phoneKey);

      nextStudents.push({
        id: toSafeId('stu'),
        classId: targetClass.id,
        rollNumber: row.rollNumber,
        name: row.name,
        parentName: row.parentName,
        parentPhone: row.parentPhone,
        active: true,
        createdAtIso: nowIso,
      });
      importedCount += 1;
    }

    setDb((prev) => ({ ...prev, classes: nextClasses, students: nextStudents }));

    if (nextSelectedId && !selectedClassId) {
      setSelectedClassId(nextSelectedId);
    }

    const parts = [`${importedCount} student${importedCount === 1 ? '' : 's'} imported`];
    if (createdClassesCount > 0) parts.push(`${createdClassesCount} new class${createdClassesCount === 1 ? '' : 'es'} created`);
    if (skippedCount > 0) parts.push(`${skippedCount} duplicate${skippedCount === 1 ? '' : 's'} skipped`);
    showToast(parts.join(' · '), importedCount > 0 ? 'success' : 'info');
  };

  // Class CRUD
  const handleSaveClass = (payload: {
    id?: string;
    name: string;
    section: string;
    academicYear: string;
    room: string;
    teacherName: string;
  }) => {
    if (payload.id) {
      setDb((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === payload.id
            ? {
                ...c,
                name: payload.name,
                section: payload.section,
                academicYear: payload.academicYear,
                room: payload.room,
                teacherName: payload.teacherName,
              }
            : c,
        ),
      }));
      showToast('Class updated.');
    } else {
      const created = makeNewClass(payload);
      setDb((prev) => ({ ...prev, classes: [...prev.classes, created] }));
      setSelectedClassId(created.id);
      showToast(`${classNameLabel(created.name, created.section)} created.`);
    }
  };

  const handleDeleteClass = (schoolClass: SchoolClass) => {
    setDb((prev) => ({
      ...prev,
      classes: prev.classes.filter((c) => c.id !== schoolClass.id),
      students: prev.students.filter((s) => s.classId !== schoolClass.id),
      attendance: prev.attendance.filter((a) => a.classId !== schoolClass.id),
    }));
    showToast(`${classNameLabel(schoolClass.name, schoolClass.section)} deleted.`, 'info');
  };

  const handleSaveSettings = (payload: Omit<SchoolSettings, 'lastBackupAt'>) => {
    setDb((prev) => ({
      ...prev,
      settings: { ...payload, lastBackupAt: prev.settings.lastBackupAt },
    }));
    showToast('School & SMS settings saved.');
  };

  const handleSaveSchoolTimes = (times: {
    schoolStartTime: string;
    schoolEndTime: string;
    cutoffTime: string;
  }) => {
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        schoolStartTime: times.schoolStartTime,
        schoolEndTime: times.schoolEndTime,
        cutoffTime: times.cutoffTime,
      },
    }));
    showToast(
      `School time updated to ${formatSchoolTiming(times.schoolStartTime, times.schoolEndTime)}.`,
    );
  };

  // Offline Backup & Restore
  const handleExportBackup = () => {
    const exportedAt = downloadJsonBackup(db);
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastBackupAt: exportedAt },
    }));
    showToast('Offline backup file (.json) downloaded!');
  };

  const handleRestoreBackup = (incoming: HazriDatabase, mode: 'merge' | 'replace') => {
    setDb((prev) => (mode === 'merge' ? mergeDatabases(prev, incoming) : incoming));
    if (mode === 'merge') {
      setActiveView('dashboard');
      setDashboardClassId('all');
    }
    showToast(
      mode === 'merge'
        ? `Merged ${incoming.classes.length} class${incoming.classes.length === 1 ? '' : 'es'} & ${incoming.attendance.length} records!`
        : 'Backup restored successfully!',
    );
  };

  const handleSaveHeadPhone = (headPhone: string) => {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, headPhone },
    }));
    if (headPhone) {
      showToast('Headmaster WhatsApp number saved.');
    }
  };

  const handleMergeSyncPacket = (packet: ClassSyncPacket) => {
    setDb((prev) => mergeSyncPacketIntoDb(prev, packet));
    setActiveView('dashboard');
    setDashboardClassId(packet.cls.id);
    setSelectedMonth(packet.date.slice(0, 7));
    setIncomingSyncPacket(null);
    showToast(
      `${classNameLabel(packet.cls.name, packet.cls.section)} report merged into Dashboard!`,
    );
  };

  const handleShareFullBackup = async () => {
    const exportedAt = new Date().toISOString();
    const payload: HazriDatabase = {
      ...db,
      version: 1,
      exportedAt,
      settings: { ...db.settings, lastBackupAt: exportedAt },
    };
    const result = await shareJsonBackupFile({
      payload,
      fileNamePrefix: 'full_backup',
      title: `SmartHazri Backup — ${db.settings.schoolName}`,
      text: `${db.settings.schoolName}\nFull SmartHazri backup (${db.classes.length} classes, ${db.students.length} students). Headmaster app mein "Merge Report" tap karke merge karein.`,
    });
    if (result === 'shared' || result === 'downloaded') {
      setDb((prev) => ({
        ...prev,
        settings: { ...prev.settings, lastBackupAt: exportedAt },
      }));
    }
    if (result === 'shared') {
      showToast('Backup file shared!');
    } else if (result === 'downloaded') {
      showToast('Backup (.json) downloaded! Send it on WhatsApp.', 'info');
    }
  };

  const handleResetAll = (loadSample: boolean) => {
    const next = loadSample ? createSampleDatabase() : createEmptyDatabase();
    setDb(next);
    setSelectedClassId(next.classes[0]?.id || '');
    setDashboardClassId('all');
    showToast(loadSample ? 'Sample Class 8 - A loaded.' : 'All local data cleared.', 'info');
  };

  return (
    <div className="hazri-canvas relative min-h-screen flex flex-col">
      <div className="hazri-orb hazri-orb-a" aria-hidden="true" />
      <div className="hazri-orb hazri-orb-b" aria-hidden="true" />
      <div className="hazri-orb hazri-orb-c" aria-hidden="true" />

      {/* Top Navigation Bar (Strict 3-zone contract on desktop, compact 56px on mobile) */}
      <header className="glass-nav sticky top-0 z-30 h-14 md:h-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2.5"
          >
            <img
              src={SCHOOL_LOGO_URL}
              alt="Anjum Ul Uloom Girls School"
              className="w-9 h-9 rounded-xl bg-white object-contain p-0.5 shadow-sm border border-slate-100"
            />
            <span>SmartHazri</span>
          </button>

          <nav className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute left-0 right-0 -bottom-1 h-0.5 rounded-full bg-indigo-600"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 md:pb-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeView === 'dashboard' && (
              <DashboardView
                classes={db.classes}
                selectedClassId={dashboardClassId}
                onSelectClass={setDashboardClassId}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                todayDate={getTodayDateStr()}
                students={db.students}
                attendanceRecords={db.attendance}
                settings={db.settings}
                onNavigate={setActiveView}
                onExportBackup={handleExportBackup}
                onLoadSample={() => handleResetAll(true)}
                onOpenTimeModal={() => setTimeModalOpen(true)}
                onOpenMergeModal={() => {
                  setIncomingSyncPacket(null);
                  setMergeModalOpen(true);
                }}
              />
            )}

            {activeView === 'attendance' && (
              <AttendanceView
                classes={db.classes}
                selectedClassId={selectedClassId}
                onSelectClass={setSelectedClassId}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                students={db.students}
                attendanceRecords={db.attendance}
                settings={db.settings}
                onMarkStatus={handleMarkStatus}
                onMarkAllPresent={handleMarkAllPresent}
                onUpdateNote={handleUpdateNote}
                onMarkSmsLaunched={handleMarkSmsLaunched}
                onCopyText={handleCopyText}
                onOpenTimeModal={() => setTimeModalOpen(true)}
                onOpenSendToHead={() => setSendToHeadOpen(true)}
              />
            )}

            {activeView === 'broadcast' && (
              <BroadcastView
                classes={db.classes}
                selectedClassId={selectedClassId}
                onSelectClass={setSelectedClassId}
                students={db.students}
                notices={db.notices}
                smsLogs={db.smsLogs}
                settings={db.settings}
                onSaveNotice={handleSaveNotice}
                onCopyText={handleCopyText}
              />
            )}

            {activeView === 'students' && (
              <StudentsView
                classes={db.classes}
                selectedClassId={selectedClassId}
                onSelectClass={setSelectedClassId}
                students={db.students}
                onSaveStudent={handleSaveStudent}
                onDeleteStudent={handleDeleteStudent}
                onImportStudents={handleImportStudents}
                onToastError={(msg) => showToast(msg, 'error')}
              />
            )}

            {activeView === 'backup' && (
              <BackupView
                db={db}
                onExportBackup={handleExportBackup}
                onRestoreBackup={handleRestoreBackup}
                onResetAll={handleResetAll}
                onSaveClass={handleSaveClass}
                onDeleteClass={handleDeleteClass}
                onSaveSettings={handleSaveSettings}
                onShareFullBackup={() => void handleShareFullBackup()}
                onOpenMergeModal={() => {
                  setIncomingSyncPacket(null);
                  setMergeModalOpen(true);
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-bottom-nav pb-safe"
        aria-label="Primary mobile navigation"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
                  active ? 'text-indigo-600' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Connectivity Indicator */}
      {!isOnline && (
        <div className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-lg no-print">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline Mode — Everything works locally</span>
        </div>
      )}

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 glass-panel-strong rounded-2xl px-4 py-3 flex items-center gap-2.5 text-sm font-medium text-slate-900 shadow-xl no-print"
          >
            {toast.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
            {toast.tone === 'info' && <MessageSquare className="w-4 h-4 text-sky-600 shrink-0" />}
            {toast.tone === 'error' && <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            <span className="leading-snug">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {timeModalOpen && (
        <SchoolTimeModal
          startTime={db.settings.schoolStartTime}
          endTime={db.settings.schoolEndTime}
          cutoffTime={db.settings.cutoffTime}
          onSave={handleSaveSchoolTimes}
          onClose={() => setTimeModalOpen(false)}
        />
      )}

      {sendToHeadOpen && (() => {
        const cls = db.classes.find((c) => c.id === selectedClassId);
        if (!cls) return null;
        return (
          <SendToHeadModal
            db={db}
            schoolClass={cls}
            date={selectedDate}
            students={db.students}
            attendanceRecords={db.attendance}
            settings={db.settings}
            onSaveHeadPhone={handleSaveHeadPhone}
            onNotify={showToast}
            onClose={() => setSendToHeadOpen(false)}
          />
        );
      })()}

      {mergeModalOpen && (
        <MergeSyncModal
          initialPacket={incomingSyncPacket}
          onMergePacket={handleMergeSyncPacket}
          onMergeDatabase={(incoming) => handleRestoreBackup(incoming, 'merge')}
          onClose={() => {
            setMergeModalOpen(false);
            setIncomingSyncPacket(null);
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HazriShell />
    </ErrorBoundary>
  );
}
