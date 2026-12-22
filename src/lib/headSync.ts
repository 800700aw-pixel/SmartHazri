import type {
  AttendanceRecord,
  AttendanceStatus,
  HazriDatabase,
  SchoolClass,
  SchoolSettings,
  Student,
} from '../types/hazri';
import { classNameLabel, formatReadableDate, getTodayDateStr } from './utils';

type ShortStatus = 'p' | 'a' | 'l';

export interface ClassSyncPacket {
  v: 1;
  date: string;
  exportedAt: string;
  cls: {
    id: string;
    name: string;
    section: string;
    academicYear: string;
    room: string;
    teacherName: string;
  };
  students: Array<{
    id: string;
    rollNumber: string;
    name: string;
    parentName: string;
    parentPhone: string;
  }>;
  records: Array<{
    studentId: string;
    status: AttendanceStatus;
    markedTime: string;
    note: string;
    smsLaunched: boolean;
  }>;
}

interface CompactPacket {
  v: 1;
  d: string;
  t: string;
  c: [string, string, string, string, string, string];
  s: Array<[string, string, string, string, string]>;
  r: Array<[string, ShortStatus, string, string, 0 | 1]>;
}

const STATUS_TO_SHORT: Record<AttendanceStatus, ShortStatus> = {
  present: 'p',
  absent: 'a',
  late: 'l',
};

const SHORT_TO_STATUS: Record<string, AttendanceStatus> = {
  p: 'present',
  a: 'absent',
  l: 'late',
};

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function gzipBytes(input: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('gzip');
  const writer = stream.writable.getWriter();
  await writer.write(input as BufferSource);
  await writer.close();
  const buf = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(buf);
}

async function gunzipBytes(input: Uint8Array): Promise<Uint8Array> {
  const stream = new DecompressionStream('gzip');
  const writer = stream.writable.getWriter();
  await writer.write(input as BufferSource);
  await writer.close();
  const buf = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(buf);
}

export function buildClassSyncPacket(params: {
  schoolClass: SchoolClass;
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  date: string;
}): ClassSyncPacket {
  const classStudents = params.students.filter((s) => s.classId === params.schoolClass.id);
  const classRecords = params.attendanceRecords.filter(
    (r) => r.classId === params.schoolClass.id && r.date === params.date,
  );

  return {
    v: 1,
    date: params.date,
    exportedAt: new Date().toISOString(),
    cls: {
      id: params.schoolClass.id,
      name: params.schoolClass.name,
      section: params.schoolClass.section,
      academicYear: params.schoolClass.academicYear,
      room: params.schoolClass.room,
      teacherName: params.schoolClass.teacherName,
    },
    students: classStudents.map((s) => ({
      id: s.id,
      rollNumber: s.rollNumber,
      name: s.name,
      parentName: s.parentName,
      parentPhone: s.parentPhone,
    })),
    records: classRecords.map((r) => ({
      studentId: r.studentId,
      status: r.status,
      markedTime: r.markedTime,
      note: r.note || '',
      smsLaunched: Boolean(r.smsLaunched),
    })),
  };
}

export async function encodeSyncPacket(packet: ClassSyncPacket): Promise<string> {
  const compact: CompactPacket = {
    v: 1,
    d: packet.date,
    t: packet.exportedAt,
    c: [
      packet.cls.id,
      packet.cls.name,
      packet.cls.section,
      packet.cls.academicYear,
      packet.cls.room,
      packet.cls.teacherName,
    ],
    s: packet.students.map((s) => [s.id, s.rollNumber, s.name, s.parentName, s.parentPhone]),
    r: packet.records.map((r) => [
      r.studentId,
      STATUS_TO_SHORT[r.status] || 'p',
      r.markedTime,
      (r.note || '').slice(0, 120),
      r.smsLaunched ? 1 : 0,
    ]),
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(compact));
  if (typeof CompressionStream === 'function') {
    try {
      const compressed = await gzipBytes(jsonBytes);
      return `g1.${bytesToBase64Url(compressed)}`;
    } catch {
      // Fall back to raw base64url when gzip stream fails
    }
  }
  return `r1.${bytesToBase64Url(jsonBytes)}`;
}

export function extractSyncToken(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  const hashMatch = /[#?&]sync=([gr]1\.[A-Za-z0-9_-]+)/.exec(trimmed);
  if (hashMatch) return hashMatch[1];

  const directMatch = /\b([gr]1\.[A-Za-z0-9_-]{20,})\b/.exec(trimmed);
  if (directMatch) return directMatch[1];

  return null;
}

export async function decodeSyncPacket(
  rawInput: string,
): Promise<{ ok: true; packet: ClassSyncPacket } | { ok: false; error: string }> {
  try {
    const token = extractSyncToken(rawInput);
    if (!token) {
      return { ok: false, error: 'No valid Hazri sync link or code found.' };
    }

    const prefix = token.slice(0, 3);
    const body = token.slice(3);
    let bytes = base64UrlToBytes(body);

    if (prefix === 'g1.') {
      if (typeof DecompressionStream !== 'function') {
        return {
          ok: false,
          error: 'This browser cannot open compressed sync links. Ask teacher to send the .json backup file.',
        };
      }
      bytes = await gunzipBytes(bytes);
    } else if (prefix !== 'r1.') {
      return { ok: false, error: 'Unsupported sync link format.' };
    }

    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<CompactPacket>;
    if (
      !parsed ||
      parsed.v !== 1 ||
      typeof parsed.d !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(parsed.d) ||
      !Array.isArray(parsed.c) ||
      parsed.c.length < 2 ||
      typeof parsed.c[0] !== 'string' ||
      typeof parsed.c[1] !== 'string' ||
      !Array.isArray(parsed.s) ||
      !Array.isArray(parsed.r)
    ) {
      return { ok: false, error: 'Sync link data is incomplete or corrupted.' };
    }

    const students = parsed.s
      .filter((row) => Array.isArray(row) && typeof row[0] === 'string' && typeof row[2] === 'string')
      .map((row) => ({
        id: String(row[0]).slice(0, 80),
        rollNumber: String(row[1] ?? '').slice(0, 20),
        name: String(row[2]).slice(0, 100),
        parentName: String(row[3] ?? 'Parent').slice(0, 100),
        parentPhone: String(row[4] ?? '').slice(0, 24),
      }));

    const records = parsed.r
      .filter(
        (row) =>
          Array.isArray(row) &&
          typeof row[0] === 'string' &&
          typeof row[1] === 'string' &&
          Boolean(SHORT_TO_STATUS[row[1]]),
      )
      .map((row) => ({
        studentId: String(row[0]).slice(0, 80),
        status: SHORT_TO_STATUS[row[1]],
        markedTime: String(row[2] ?? '').slice(0, 24),
        note: String(row[3] ?? '').slice(0, 160),
        smsLaunched: Boolean(row[4]),
      }));

    return {
      ok: true,
      packet: {
        v: 1,
        date: parsed.d,
        exportedAt: typeof parsed.t === 'string' ? parsed.t : new Date().toISOString(),
        cls: {
          id: String(parsed.c[0]).slice(0, 80),
          name: String(parsed.c[1]).slice(0, 80),
          section: String(parsed.c[2] ?? '').slice(0, 20),
          academicYear: String(parsed.c[3] ?? '').slice(0, 24),
          room: String(parsed.c[4] ?? '').slice(0, 40),
          teacherName: String(parsed.c[5] ?? '').slice(0, 80),
        },
        students,
        records,
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Could not read this sync link. Please check that the full WhatsApp message or link was copied.',
    };
  }
}

export function buildHeadSyncUrl(token: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#sync=${token}`;
}

export function extractSyncTokenFromLocation(): string | null {
  const hashToken = extractSyncToken(window.location.hash);
  if (hashToken) return hashToken;
  const searchToken = extractSyncToken(window.location.search);
  return searchToken;
}

export function clearSyncTokenFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('sync');
    const nextHash = url.hash.includes('sync=') ? '' : url.hash;
    window.history.replaceState(null, '', `${url.pathname}${url.search}${nextHash}`);
  } catch {
    // ignore history errors
  }
}

export function mergeSyncPacketIntoDb(
  current: HazriDatabase,
  packet: ClassSyncPacket,
): HazriDatabase {
  const existingClass = current.classes.find((c) => c.id === packet.cls.id);
  const mergedClass: SchoolClass = {
    id: packet.cls.id,
    name: packet.cls.name,
    section: packet.cls.section,
    academicYear: packet.cls.academicYear || current.settings.academicYear,
    room: packet.cls.room || existingClass?.room || '',
    teacherName: packet.cls.teacherName || existingClass?.teacherName || '',
    createdAtIso: existingClass?.createdAtIso || packet.exportedAt,
  };

  const nextClasses = [
    ...current.classes.filter((c) => c.id !== mergedClass.id),
    mergedClass,
  ];

  const studentMap = new Map<string, Student>();
  for (const s of current.students) {
    studentMap.set(s.id, s);
  }
  const incomingStudentById = new Map<string, Student>();
  for (const s of packet.students) {
    const prev = studentMap.get(s.id);
    const mergedStudent: Student = {
      id: s.id,
      classId: mergedClass.id,
      rollNumber: s.rollNumber,
      name: s.name,
      parentName: s.parentName,
      parentPhone: s.parentPhone,
      active: prev?.active ?? true,
      createdAtIso: prev?.createdAtIso || packet.exportedAt,
    };
    studentMap.set(s.id, mergedStudent);
    incomingStudentById.set(s.id, mergedStudent);
  }

  const monthKey = packet.date.slice(0, 7);
  const attendanceMap = new Map<string, AttendanceRecord>();
  for (const a of current.attendance) {
    attendanceMap.set(a.id, a);
  }
  for (const r of packet.records) {
    const student = incomingStudentById.get(r.studentId) || studentMap.get(r.studentId);
    const recordId = `${mergedClass.id}_${packet.date}_${r.studentId}`;
    attendanceMap.set(recordId, {
      id: recordId,
      classId: mergedClass.id,
      studentId: r.studentId,
      studentName: student?.name || 'Student',
      rollNumber: student?.rollNumber || '',
      parentPhone: student?.parentPhone || '',
      date: packet.date,
      monthKey,
      status: r.status,
      markedTime: r.markedTime,
      markedAtIso: packet.exportedAt,
      note: r.note,
      smsLaunched: r.smsLaunched,
    });
  }

  return {
    ...current,
    classes: nextClasses,
    students: Array.from(studentMap.values()),
    attendance: Array.from(attendanceMap.values()),
  };
}

export function buildWhatsAppSummaryMessage(params: {
  settings: SchoolSettings;
  schoolClass: SchoolClass;
  date: string;
  students: Student[];
  records: AttendanceRecord[];
  syncUrl: string;
}): string {
  const classStudents = params.students.filter((s) => s.classId === params.schoolClass.id);
  const classRecords = params.records.filter(
    (r) => r.classId === params.schoolClass.id && r.date === params.date,
  );
  const recordByStudent = new Map(classRecords.map((r) => [r.studentId, r]));

  let present = 0;
  let late = 0;
  const absentStudents: Student[] = [];
  let pending = 0;

  for (const s of classStudents) {
    const rec = recordByStudent.get(s.id);
    if (!rec) pending += 1;
    else if (rec.status === 'present') present += 1;
    else if (rec.status === 'late') late += 1;
    else if (rec.status === 'absent') absentStudents.push(s);
  }

  const label = classNameLabel(params.schoolClass.name, params.schoolClass.section);
  const absentLine =
    absentStudents.length > 0
      ? `Absent (${absentStudents.length}): ${absentStudents
          .map((s) => `${s.rollNumber}. ${s.name}`)
          .join(', ')}`
      : 'Absent: None (All present!)';

  const lines = [
    `*${params.settings.schoolName}*`,
    `Hazri Report — *${label}*`,
    `Date: ${formatReadableDate(params.date)}`,
    ...(params.schoolClass.teacherName ? [`Teacher: ${params.schoolClass.teacherName}`] : []),
    '',
    `Present: ${present} | Late: ${late} | Absent: ${absentStudents.length}${pending > 0 ? ` | Pending: ${pending}` : ''}`,
    absentLine,
    '',
    '1-Click Merge (Head SmartHazri App mein kholein):',
    params.syncUrl,
  ];

  return lines.join('\n');
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppHref(phone: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function createClassOnlyDatabase(
  db: HazriDatabase,
  schoolClass: SchoolClass,
): HazriDatabase {
  const classStudents = db.students.filter((s) => s.classId === schoolClass.id);
  const classAttendance = db.attendance.filter((a) => a.classId === schoolClass.id);
  const classNotices = db.notices.filter((n) => n.classId === schoolClass.id);
  const classLogs = db.smsLogs.filter((l) => l.classId === schoolClass.id);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: { ...db.settings },
    classes: [schoolClass],
    students: classStudents,
    attendance: classAttendance,
    notices: classNotices,
    smsLogs: classLogs,
  };
}

export async function shareJsonBackupFile(params: {
  payload: HazriDatabase;
  fileNamePrefix: string;
  title: string;
  text: string;
}): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const safePrefix = params.fileNamePrefix.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const fileName = `hazri_${safePrefix || 'backup'}_${getTodayDateStr()}.json`;
  const jsonText = JSON.stringify(params.payload, null, 2);
  const file = new File([jsonText], fileName, { type: 'application/json' });

  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };

  if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
    try {
      await nav.share({
        title: params.title,
        text: params.text,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to direct download
    }
  }

  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return 'downloaded';
}
