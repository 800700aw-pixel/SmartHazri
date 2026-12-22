import { useRef, useState } from 'react';
import {
  Download,
  Upload,
  HardDrive,
  School,
  Plus,
  Trash2,
  Settings,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  X,
  Share2,
  MessageCircle,
} from 'lucide-react';
import {
  SCHOOL_LOGO_URL,
  type HazriDatabase,
  type SchoolClass,
  type SchoolSettings,
} from '../types/hazri';
import {
  classNameLabel,
  formatDateTimeLabel,
  formatSchoolTiming,
  renderAbsentTemplate,
} from '../lib/utils';
import { getStorageSizeKb, parseBackupFile } from '../lib/localStore';

interface BackupViewProps {
  db: HazriDatabase;
  onExportBackup: () => void;
  onRestoreBackup: (incoming: HazriDatabase, mode: 'merge' | 'replace') => void;
  onResetAll: (loadSample: boolean) => void;
  onSaveClass: (payload: {
    id?: string;
    name: string;
    section: string;
    academicYear: string;
    room: string;
    teacherName: string;
  }) => void;
  onDeleteClass: (schoolClass: SchoolClass) => void;
  onSaveSettings: (payload: Omit<SchoolSettings, 'lastBackupAt'>) => void;
  onShareFullBackup: () => void;
  onOpenMergeModal: () => void;
}

export function BackupView({
  db,
  onExportBackup,
  onRestoreBackup,
  onResetAll,
  onSaveClass,
  onDeleteClass,
  onSaveSettings,
  onShareFullBackup,
  onOpenMergeModal,
}: BackupViewProps) {
  const [tab, setTab] = useState<'backup' | 'classes' | 'settings'>('settings');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<HazriDatabase | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Class modal
  const [classModal, setClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [classForm, setClassForm] = useState({
    name: '',
    section: 'A',
    academicYear: db.settings.academicYear,
    room: '',
    teacherName: '',
  });

  // Settings form
  const [settingsForm, setSettingsForm] = useState({
    societyName: db.settings.societyName,
    schoolName: db.settings.schoolName,
    schoolAddress: db.settings.schoolAddress,
    academicYear: db.settings.academicYear,
    schoolStartTime: db.settings.schoolStartTime,
    schoolEndTime: db.settings.schoolEndTime,
    cutoffTime: db.settings.cutoffTime,
    absentSmsTemplate: db.settings.absentSmsTemplate,
    autoPromptAbsentSms: db.settings.autoPromptAbsentSms,
    headName: db.settings.headName || '',
    headPhone: db.settings.headPhone || '',
  });

  const storageKb = getStorageSizeKb();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError(null);
    const text = await file.text();
    const parsed = parseBackupFile(text);
    if (!parsed.ok) {
      setRestoreError(parsed.error);
      return;
    }
    setPendingRestore(parsed.data);
  };

  const openAddClass = () => {
    setEditingClass(null);
    setClassForm({
      name: '',
      section: 'A',
      academicYear: db.settings.academicYear,
      room: '',
      teacherName: '',
    });
    setClassModal(true);
  };

  const openEditClass = (c: SchoolClass) => {
    setEditingClass(c);
    setClassForm({
      name: c.name,
      section: c.section,
      academicYear: c.academicYear,
      room: c.room,
      teacherName: c.teacherName,
    });
    setClassModal(true);
  };

  const handleClassSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveClass({
      id: editingClass?.id,
      name: classForm.name,
      section: classForm.section,
      academicYear: classForm.academicYear,
      room: classForm.room,
      teacherName: classForm.teacherName,
    });
    setClassModal(false);
  };

  const timingLabel = formatSchoolTiming(settingsForm.schoolStartTime, settingsForm.schoolEndTime);
  const previewSms = renderAbsentTemplate(settingsForm.absentSmsTemplate, {
    studentName: 'Fatima Shaikh',
    className: 'Class 8 - A',
    date: new Date().toISOString().slice(0, 10),
    time: '09:18 AM',
    schoolName: settingsForm.schoolName || 'School',
    schoolTime: timingLabel,
  });

  return (
    <div className="space-y-5">
      {/* Header + Tabs */}
      <div className="glass-panel rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700">100% Free · Offline Device Storage</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Backup, Classes & School Settings
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'backup', label: 'Offline Backup' },
              { id: 'classes', label: 'Classes' },
              { id: 'settings', label: 'School & Time' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 min-h-[38px] rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Backup & Restore Tab */}
      {tab === 'backup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Offline Data Backup (.json)</h2>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Saara data aapke phone ya computer mein save rehta hai. Regular backup file download karke Google Drive, WhatsApp ya phone storage mein safe rakhein.
                </p>
              </div>
              <HardDrive className="w-6 h-6 text-indigo-600 shrink-0 mt-0.5" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="rounded-2xl bg-white/75 p-3.5">
                <div className="text-xl font-bold text-slate-900 tabular-nums">{db.classes.length}</div>
                <div className="text-xs text-slate-500 mt-0.5">Classes</div>
              </div>
              <div className="rounded-2xl bg-white/75 p-3.5">
                <div className="text-xl font-bold text-slate-900 tabular-nums">{db.students.length}</div>
                <div className="text-xs text-slate-500 mt-0.5">Students</div>
              </div>
              <div className="rounded-2xl bg-white/75 p-3.5">
                <div className="text-xl font-bold text-slate-900 tabular-nums">{db.attendance.length}</div>
                <div className="text-xs text-slate-500 mt-0.5">Hazri Rows</div>
              </div>
              <div className="rounded-2xl bg-white/75 p-3.5">
                <div className="text-xl font-bold text-slate-900 tabular-nums">{storageKb} KB</div>
                <div className="text-xs text-slate-500 mt-0.5">Used Space</div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Last backup: <strong>{formatDateTimeLabel(db.settings.lastBackupAt)}</strong></span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={onExportBackup}
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-semibold shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-blue-500 inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Full Backup</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold hover:bg-slate-50 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 text-indigo-600" />
                <span>Restore Backup File</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200/70 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <MessageCircle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-emerald-900">Teacher ↔ Headmaster WhatsApp Sync</h3>
                  <p className="text-xs text-emerald-800/80 mt-0.5">
                    Teacher 1 click mein full backup WhatsApp par share karein, aur Headmaster 1 click mein Merge karein.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onShareFullBackup}
                  className="flex-1 min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Backup on WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenMergeModal}
                  className="flex-1 min-h-[42px] px-4 rounded-xl bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Merge WhatsApp Link / File</span>
                </button>
              </div>
            </div>

            {restoreError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{restoreError}</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">How Offline Backup Works</h2>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-600 leading-relaxed">
                <li>1. No internet, login, or paid server required — everything runs locally for free.</li>
                <li>2. Tap <strong>Download Full Backup</strong> weekly to get a single `.json` file.</li>
                <li>3. On a new phone or browser, install SmartHazri and tap <strong>Restore Backup File</strong> to bring everything back.</li>
              </ul>
            </div>

            <div className="pt-5 border-t border-slate-200/70 space-y-3">
              <p className="text-xs font-semibold text-slate-700">Reset or Reload Sample</p>
              {!confirmClear ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onResetAll(true)}
                    className="min-h-[42px] px-4 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Load Sample Class
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="min-h-[42px] px-4 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear All Data
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-3">
                  <p className="text-xs text-rose-800 leading-relaxed">
                    Are you sure? Download a backup first if you want to keep existing students and attendance records.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetAll(false);
                        setConfirmClear(false);
                      }}
                      className="px-4 py-2 min-h-[38px] rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 cursor-pointer"
                    >
                      Yes, Clear All
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-4 py-2 min-h-[38px] rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Classes Tab */}
      {tab === 'classes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1 gap-3">
            <p className="text-sm text-slate-600">Create classes and label the class teacher for each section.</p>
            <button
              type="button"
              onClick={openAddClass}
              className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-semibold shadow-sm hover:from-indigo-500 hover:to-blue-500 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Class</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {db.classes.length === 0 ? (
              <div className="md:col-span-2 lg:col-span-3 glass-panel rounded-3xl p-8 text-center text-sm text-slate-500">
                No classes created yet. Tap <strong>Add Class</strong> to start.
              </div>
            ) : (
              db.classes.map((c) => {
                const count = db.students.filter((s) => s.classId === c.id && s.active).length;
                return (
                  <div key={c.id} className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <School className="w-5 h-5 text-indigo-600" />
                        <span className="text-xs text-slate-500 tabular-nums">{count} students</span>
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-slate-900">
                        {classNameLabel(c.name, c.section)}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Teacher: {c.teacherName || 'Unassigned'}
                        {c.room ? ` · Room ${c.room}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditClass(c)}
                        className="px-3 py-1.5 min-h-[38px] rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteClass(c)}
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                        aria-label={`Delete ${c.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* School & Timing Settings Tab */}
      {tab === 'settings' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveSettings(settingsForm);
          }}
          className="glass-panel rounded-3xl p-6 space-y-5 max-w-2xl"
        >
          <div className="flex items-center gap-4 pb-4 border-b border-slate-200/70">
            <img
              src={SCHOOL_LOGO_URL}
              alt={settingsForm.schoolName}
              className="w-16 h-16 object-contain rounded-2xl bg-white p-1.5 shadow-sm shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-indigo-600" />
                <h2 className="text-lg font-semibold text-slate-900">School Profile & Timing</h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Current Time: <strong>{timingLabel}</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Society / Trust Name</label>
              <input
                type="text"
                required
                maxLength={120}
                value={settingsForm.societyName}
                onChange={(e) => setSettingsForm({ ...settingsForm, societyName: e.target.value })}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year</label>
              <input
                type="text"
                required
                maxLength={20}
                value={settingsForm.academicYear}
                onChange={(e) => setSettingsForm({ ...settingsForm, academicYear: e.target.value })}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">School Name</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={140}
              value={settingsForm.schoolName}
              onChange={(e) => setSettingsForm({ ...settingsForm, schoolName: e.target.value })}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address / Location</label>
            <input
              type="text"
              required
              maxLength={140}
              value={settingsForm.schoolAddress}
              onChange={(e) => setSettingsForm({ ...settingsForm, schoolAddress: e.target.value })}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">School Start Time</label>
              <input
                type="time"
                required
                value={settingsForm.schoolStartTime}
                onChange={(e) => setSettingsForm({ ...settingsForm, schoolStartTime: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">School End Time</label>
              <input
                type="time"
                required
                value={settingsForm.schoolEndTime}
                onChange={(e) => setSettingsForm({ ...settingsForm, schoolEndTime: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Late Cutoff Time</label>
              <input
                type="time"
                required
                value={settingsForm.cutoffTime}
                onChange={(e) => setSettingsForm({ ...settingsForm, cutoffTime: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 p-4">
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                Headmaster / Principal Name
              </label>
              <input
                type="text"
                maxLength={80}
                value={settingsForm.headName}
                onChange={(e) => setSettingsForm({ ...settingsForm, headName: e.target.value })}
                placeholder="e.g. Principal / Head Madam"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-emerald-200 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                Headmaster WhatsApp Number
              </label>
              <input
                type="tel"
                maxLength={20}
                value={settingsForm.headPhone}
                onChange={(e) => setSettingsForm({ ...settingsForm, headPhone: e.target.value })}
                placeholder="e.g. 9811100101"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-emerald-200 text-sm text-slate-900"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settingsForm.autoPromptAbsentSms}
              onChange={(e) => setSettingsForm({ ...settingsForm, autoPromptAbsentSms: e.target.checked })}
              className="w-5 h-5 rounded accent-indigo-600"
            />
            <span className="text-sm text-slate-800 font-medium">Log SMS alert automatically when Absent</span>
          </label>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Absent Parent SMS Template
            </label>
            <textarea
              required
              rows={3}
              minLength={10}
              maxLength={420}
              value={settingsForm.absentSmsTemplate}
              onChange={(e) => setSettingsForm({ ...settingsForm, absentSmsTemplate: e.target.value })}
              className="w-full p-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
            />
            <p className="mt-1 text-xs text-slate-500 font-mono">
              Variables: {'{studentName}'}, {'{className}'}, {'{date}'}, {'{time}'}, {'{schoolTime}'}, {'{schoolName}'}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-100/85 p-4">
            <p className="text-xs font-semibold text-slate-600 mb-1">Live SMS Preview</p>
            <p className="text-sm text-slate-800 leading-relaxed">{previewSms}</p>
          </div>

          <button
            type="submit"
            className="min-h-[46px] px-6 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500 transition-colors cursor-pointer"
          >
            Save School Settings
          </button>
        </form>
      )}

      {/* Restore Modal */}
      {pendingRestore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
          onClick={() => setPendingRestore(null)}
        >
          <div
            className="glass-panel-strong max-w-md w-full rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Restore Backup</h2>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Backup found with <strong>{pendingRestore.classes.length} classes</strong>,{' '}
              <strong>{pendingRestore.students.length} students</strong>, and{' '}
              <strong>{pendingRestore.attendance.length} attendance records</strong>.
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onRestoreBackup(pendingRestore, 'merge');
                  setPendingRestore(null);
                }}
                className="min-h-[46px] w-full rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500 cursor-pointer"
              >
                Merge with Current Data (Recommended)
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestoreBackup(pendingRestore, 'replace');
                  setPendingRestore(null);
                }}
                className="min-h-[46px] w-full rounded-xl bg-white border border-rose-200 text-rose-700 text-sm font-semibold hover:bg-rose-50 cursor-pointer"
              >
                Replace All Current Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Class Modal */}
      {classModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
          onClick={() => setClassModal(false)}
        >
          <form
            onSubmit={handleClassSubmit}
            className="glass-panel-strong max-w-md w-full rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">
                {editingClass ? 'Edit Class' : 'Create New Class'}
              </h2>
              <button
                type="button"
                onClick={() => setClassModal(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class Name</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={classForm.name}
                  onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                  placeholder="Class 8"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={classForm.section}
                  onChange={(e) => setClassForm({ ...classForm, section: e.target.value })}
                  placeholder="A"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year</label>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={classForm.academicYear}
                  onChange={(e) => setClassForm({ ...classForm, academicYear: e.target.value })}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Room</label>
                <input
                  type="text"
                  maxLength={30}
                  value={classForm.room}
                  onChange={(e) => setClassForm({ ...classForm, room: e.target.value })}
                  placeholder="204"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Class Teacher Name</label>
              <input
                type="text"
                maxLength={100}
                value={classForm.teacherName}
                onChange={(e) => setClassForm({ ...classForm, teacherName: e.target.value })}
                placeholder="e.g. Farida Shaikh"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClassModal(false)}
                className="px-4 py-2 min-h-[42px] rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 min-h-[42px] rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500 cursor-pointer"
              >
                {editingClass ? 'Update Class' : 'Create Class'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
