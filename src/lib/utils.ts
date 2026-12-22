import type { AttendanceRecord, SchoolSettings, Student } from '../types/hazri';

export function toSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function getTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCurrentMonthKey(): string {
  return getTodayDateStr().slice(0, 7);
}

export function getCurrentTimeLabel(date = new Date()): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatTime12h(hhmm: string): string {
  const match = /^([0-2]\d):([0-5]\d)$/.exec((hhmm || '').trim());
  if (!match) return hhmm;
  let hour = Number(match[1]);
  const minute = match[2];
  const suffix = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12;
  if (hour === 0) hour = 12;
  return `${hour}:${minute} ${suffix}`;
}

export function formatSchoolTiming(startTime: string, endTime: string): string {
  return `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`;
}

export function isAfterCutoff(cutoffTime: string, date = new Date()): boolean {
  const match = /^([0-2]\d):([0-5]\d)$/.exec((cutoffTime || '').trim());
  if (!match) return false;
  const cutoffMinutes = Number(match[1]) * 60 + Number(match[2]);
  const nowMinutes = date.getHours() * 60 + date.getMinutes();
  return nowMinutes > cutoffMinutes;
}

export function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateTimeLabel(iso: string | null): string {
  if (!iso) return 'Never backed up yet';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Never backed up yet';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function getDaysInMonth(monthKey: string): string[] {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return [];
  const total = new Date(y, m, 0).getDate();
  const list: string[] = [];
  for (let d = 1; d <= total; d++) {
    list.push(`${monthKey}-${String(d).padStart(2, '0')}`);
  }
  return list;
}

export function renderAbsentTemplate(
  template: string,
  vars: {
    studentName: string;
    className: string;
    date: string;
    time: string;
    schoolName: string;
    schoolTime?: string;
  },
): string {
  return template
    .replaceAll('{studentName}', vars.studentName)
    .replaceAll('{className}', vars.className)
    .replaceAll('{date}', vars.date)
    .replaceAll('{time}', vars.time)
    .replaceAll('{schoolName}', vars.schoolName)
    .replaceAll('{schoolTime}', vars.schoolTime || '9:00 AM – 2:00 PM')
    .slice(0, 480);
}

export function sanitizePhoneForHref(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export function buildSmsHref(phone: string, body: string): string {
  const cleanPhone = sanitizePhoneForHref(phone);
  return `sms:${cleanPhone}?body=${encodeURIComponent(body)}`;
}

export function csvEscape(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadMonthlyCsv(params: {
  settings: SchoolSettings;
  className: string;
  monthKey: string;
  students: Student[];
  records: AttendanceRecord[];
}): void {
  const { settings, className, monthKey, students, records } = params;
  const days = getDaysInMonth(monthKey);
  const recordMap = new Map<string, AttendanceRecord>();
  for (const r of records) {
    recordMap.set(`${r.studentId}_${r.date}`, r);
  }

  const header = [
    'Roll No',
    'Student Name',
    'Parent Name',
    'Parent Phone',
    ...days.map((d) => d.slice(8)),
    'Present',
    'Late',
    'Absent',
    'Attendance %',
  ];

  const rows = [...students]
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true }))
    .map((s) => {
      let present = 0;
      let late = 0;
      let absent = 0;
      const dayCells = days.map((d) => {
        const rec = recordMap.get(`${s.id}_${d}`);
        if (!rec) return '-';
        if (rec.status === 'present') {
          present++;
          return `P (${rec.markedTime})`;
        }
        if (rec.status === 'late') {
          late++;
          return `L (${rec.markedTime})`;
        }
        absent++;
        return `A (${rec.markedTime})`;
      });
      const total = present + late + absent;
      const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
      return [
        s.rollNumber,
        s.name,
        s.parentName,
        s.parentPhone,
        ...dayCells,
        present,
        late,
        absent,
        `${pct}%`,
      ];
    });

  const timingLabel = formatSchoolTiming(settings.schoolStartTime, settings.schoolEndTime);
  const csvLines = [
    [csvEscape(`${settings.societyName} ${settings.schoolName}, ${settings.schoolAddress}`)],
    [csvEscape(`Monthly Attendance Register · ${className} · ${formatMonthLabel(monthKey)} · School Time: ${timingLabel}`)],
    [],
    header.map(csvEscape),
    ...rows.map((r) => r.map(csvEscape)),
  ]
    .map((line) => line.join(','))
    .join('\n');

  const blob = new Blob([`\uFEFF${csvLines}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeClass = className.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  a.href = url;
  a.download = `hazri_${safeClass}_${monthKey}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function classNameLabel(name: string, section: string): string {
  return section ? `${name} - ${section}` : name;
}

export function sortStudentsByRoll(list: Student[]): Student[] {
  return [...list].sort((a, b) =>
    a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true }),
  );
}
