import { useMemo, useRef, useState } from 'react';
import {
  UserPlus,
  Search,
  Phone,
  Smartphone,
  Pencil,
  Trash2,
  X,
  Users,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import type { SchoolClass, Student } from '../types/hazri';
import {
  downloadStudentExcelTemplate,
  parseStudentExcelFile,
  type ExcelParseResult,
  type ParsedStudentRow,
} from '../lib/excelImport';
import { ExcelImportModal } from './ExcelImportModal';
import { buildSmsHref, classNameLabel, sanitizePhoneForHref, sortStudentsByRoll } from '../lib/utils';

interface StudentsViewProps {
  classes: SchoolClass[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  students: Student[];
  onSaveStudent: (payload: {
    id?: string;
    classId: string;
    rollNumber: string;
    name: string;
    parentName: string;
    parentPhone: string;
  }) => void;
  onDeleteStudent: (student: Student) => void;
  onImportStudents: (params: {
    rows: ParsedStudentRow[];
    targetClassId: string;
    useClassColumn: boolean;
    skipDuplicates: boolean;
  }) => void;
  onToastError: (msg: string) => void;
}

export function StudentsView({
  classes,
  selectedClassId,
  onSelectClass,
  students,
  onSaveStudent,
  onDeleteStudent,
  onImportStudents,
  onToastError,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState({
    classId: selectedClassId,
    rollNumber: '',
    name: '',
    parentName: '',
    parentPhone: '',
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [excelPreview, setExcelPreview] = useState<{ fileName: string; parsed: ExcelParseResult } | null>(null);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId],
  );

  const classStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortStudentsByRoll(
      students.filter((s) => {
        if (!s.active) return false;
        if (selectedClassId && s.classId !== selectedClassId) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.rollNumber.toLowerCase().includes(q) ||
          s.parentName.toLowerCase().includes(q) ||
          s.parentPhone.includes(q)
        );
      }),
    );
  }, [students, selectedClassId, search]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      classId: selectedClassId || classes[0]?.id || '',
      rollNumber: String(classStudents.length + 1),
      name: '',
      parentName: '',
      parentPhone: '',
    });
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      classId: s.classId,
      rollNumber: s.rollNumber,
      name: s.name,
      parentName: s.parentName,
      parentPhone: s.parentPhone,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.classId || !form.name.trim() || !form.parentPhone.trim()) return;
    onSaveStudent({
      id: editing?.id,
      classId: form.classId,
      rollNumber: form.rollNumber.trim(),
      name: form.name.trim(),
      parentName: form.parentName.trim(),
      parentPhone: form.parentPhone.trim(),
    });
    setModalOpen(false);
  };

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await parseStudentExcelFile(file);
      setExcelPreview({ fileName: file.name, parsed });
    } catch {
      onToastError('Could not read Excel file. Please use the provided .xlsx template.');
    }
  };

  const handleDownloadTemplate = () => {
    const label = activeClass ? classNameLabel(activeClass.name, activeClass.section) : 'Class 8 - A';
    downloadStudentExcelTemplate(label);
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
        onChange={handleExcelFile}
        className="hidden"
      />

      <div className="glass-panel rounded-3xl p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Students Roster</h1>
            <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
              {classStudents.length} students enrolled · Bulk Excel upload supported
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="min-h-[42px] px-3.5 rounded-xl bg-white/90 border border-slate-200 text-slate-800 text-xs sm:text-sm font-medium hover:bg-white inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Excel Template</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold shadow-sm hover:bg-emerald-500 inline-flex items-center gap-2 transition-all active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Excel</span>
            </button>

            {classes.length > 0 && (
              <button
                type="button"
                onClick={openAdd}
                className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-xs sm:text-sm font-semibold shadow-sm hover:from-indigo-500 hover:to-blue-500 inline-flex items-center gap-2 transition-all active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Student</span>
              </button>
            )}
          </div>
        </div>

        {classes.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 flex-1">
              {classes.map((cls) => {
                const active = cls.id === selectedClassId;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => onSelectClass(cls.id)}
                    className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white/75 text-slate-700 hover:bg-white'
                    }`}
                  >
                    {classNameLabel(cls.name, cls.section)}
                  </button>
                );
              })}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student..."
                className="w-full pl-10 pr-4 py-2 min-h-[42px] rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>
        )}
      </div>

      {classes.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center max-w-xl mx-auto">
          <Users className="w-10 h-10 text-indigo-500 mx-auto mb-3" />
          <h2 className="text-xl font-semibold text-slate-900">Upload Excel or Create a Class</h2>
          <p className="mt-2 text-sm text-slate-600">
            Download the Excel template, fill in student details with the <strong>Class</strong> column (e.g. <code>Class 8 - A</code>), and click <strong>Upload Excel</strong> — classes will be created automatically!
          </p>
        </div>
      ) : (
        <div className="glass-panel rounded-3xl overflow-hidden">
          {classStudents.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No students found in this class. Tap <strong>Add Student</strong> or <strong>Upload Excel</strong> to add students quickly.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/65">
              {classStudents.map((s) => (
                <div
                  key={s.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/45 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-700 font-mono text-sm font-semibold tabular-nums flex items-center justify-center shrink-0">
                      {s.rollNumber}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 truncate">{s.name}</h3>
                      <p className="text-xs text-slate-600 tabular-nums truncate">
                        Parent: {s.parentName} · <span className="font-mono">{s.parentPhone}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`tel:${sanitizePhoneForHref(s.parentPhone)}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center"
                      aria-label={`Call ${s.parentName}`}
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                    <a
                      href={buildSmsHref(s.parentPhone, `Hello ${s.parentName}, regarding ${s.name}: `)}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 flex items-center justify-center"
                      aria-label={`SMS ${s.parentName}`}
                    >
                      <Smartphone className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-white/85 border border-slate-200 text-slate-700 hover:text-indigo-600 flex items-center justify-center cursor-pointer"
                      aria-label={`Edit ${s.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteStudent(s)}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                      aria-label={`Delete ${s.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Excel Preview Import Modal */}
      {excelPreview && (
        <ExcelImportModal
          fileName={excelPreview.fileName}
          parsed={excelPreview.parsed}
          classes={classes}
          defaultClassId={selectedClassId}
          onConfirm={(params) => {
            onImportStudents(params);
            setExcelPreview(null);
          }}
          onClose={() => setExcelPreview(null)}
        />
      )}

      {/* Manual Add/Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            className="glass-panel-strong max-w-md w-full rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">
                {editing ? 'Edit Student' : 'Add New Student'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                <select
                  required
                  value={form.classId}
                  onChange={(e) => setForm({ ...form, classId: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {classNameLabel(c.name, c.section)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Roll No</label>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={form.rollNumber}
                  onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Student Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Fatima Shaikh"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Parent / Guardian Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={form.parentName}
                onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                placeholder="e.g. Imran Shaikh"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Parent Mobile Number (SMS)</label>
              <input
                type="tel"
                required
                minLength={10}
                maxLength={20}
                pattern="^[0-9+\-\s]{10,20}$"
                value={form.parentPhone}
                onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                placeholder="+91 9876543210"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 min-h-[42px] rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 min-h-[42px] rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500 cursor-pointer"
              >
                {editing ? 'Update Student' : 'Save Student'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
