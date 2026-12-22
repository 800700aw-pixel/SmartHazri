import { useState } from 'react';
import { FileSpreadsheet, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import type { SchoolClass } from '../types/hazri';
import type { ExcelParseResult, ParsedStudentRow } from '../lib/excelImport';
import { classNameLabel } from '../lib/utils';

interface ExcelImportModalProps {
  fileName: string;
  parsed: ExcelParseResult;
  classes: SchoolClass[];
  defaultClassId: string;
  onConfirm: (params: {
    rows: ParsedStudentRow[];
    targetClassId: string;
    useClassColumn: boolean;
    skipDuplicates: boolean;
  }) => void;
  onClose: () => void;
}

export function ExcelImportModal({
  fileName,
  parsed,
  classes,
  defaultClassId,
  onConfirm,
  onClose,
}: ExcelImportModalProps) {
  const [targetClassId, setTargetClassId] = useState(defaultClassId || classes[0]?.id || '');
  const hasClassValues = parsed.rows.some((r) => r.classLabel.length > 0);
  const [useClassColumn, setUseClassColumn] = useState(hasClassValues);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel-strong max-w-2xl w-full rounded-3xl p-6 max-h-[90vh] flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate">Import Students from Excel</h2>
              <p className="text-xs text-slate-500 truncate">{fileName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Counts */}
        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            {parsed.rows.length} ready to import
          </span>
          {parsed.skipped.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
              <AlertTriangle className="w-4 h-4" />
              {parsed.skipped.length} rows skipped
            </span>
          )}
        </div>

        {/* Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default Class (when Class column is blank)
            </label>
            <select
              value={targetClassId}
              onChange={(e) => setTargetClassId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {classNameLabel(c.name, c.section)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col justify-center gap-2 pt-2">
            {hasClassValues && (
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useClassColumn}
                  onChange={(e) => setUseClassColumn(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600"
                />
                <span>Use Class column (auto-create if new)</span>
              </label>
            )}
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="w-4 h-4 accent-indigo-600"
              />
              <span>Skip duplicates (same Roll No or Phone)</span>
            </label>
          </div>
        </div>

        {/* Preview table */}
        <div className="flex-1 overflow-auto rounded-2xl border border-slate-200/80 bg-white/80 min-h-[160px]">
          {parsed.rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No valid student rows found. Download the Excel template and check the column headers.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Roll</th>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Parent Name</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3">Class</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {parsed.rows.slice(0, 60).map((row) => (
                  <tr key={`${row.rowNumber}_${row.rollNumber}`}>
                    <td className="py-2 px-3 font-mono text-slate-600">{row.rollNumber}</td>
                    <td className="py-2 px-3 font-medium text-slate-900">{row.name}</td>
                    <td className="py-2 px-3 text-slate-700">{row.parentName}</td>
                    <td className="py-2 px-3 font-mono text-slate-700">{row.parentPhone}</td>
                    <td className="py-2 px-3 text-slate-500">{row.classLabel || 'Default'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {parsed.skipped.length > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 max-h-24 overflow-y-auto">
            {parsed.skipped.slice(0, 8).map((s) => (
              <div key={`${s.rowNumber}_${s.reason}`}>
                Row {s.rowNumber}: {s.reason}
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[42px] rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsed.rows.length === 0 || (!targetClassId && !useClassColumn)}
            onClick={() =>
              onConfirm({
                rows: parsed.rows,
                targetClassId,
                useClassColumn,
                skipDuplicates,
              })
            }
            className="px-5 py-2 min-h-[42px] rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
          >
            Import {parsed.rows.length} Student{parsed.rows.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}
