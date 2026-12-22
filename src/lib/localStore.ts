import {
  DEFAULT_SETTINGS,
  type HazriDatabase,
  type SchoolClass,
  type SchoolSettings,
  type Student,
} from '../types/hazri';
import { getTodayDateStr, toSafeId } from './utils';

const STORAGE_KEY = 'hazri_offline_db_v1';

export function createEmptyDatabase(): HazriDatabase {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    classes: [],
    students: [],
    attendance: [],
    smsLogs: [],
    notices: [],
  };
}

export function createSampleDatabase(): HazriDatabase {
  const nowIso = new Date().toISOString();
  const classId = 'cls_8a_sample';
  const sampleClass: SchoolClass = {
    id: classId,
    name: 'Class 8',
    section: 'A',
    academicYear: DEFAULT_SETTINGS.academicYear,
    room: '204',
    teacherName: 'Farida Shaikh',
    createdAtIso: nowIso,
  };

  const sampleStudents: Student[] = [
    { id: 'stu_1', classId, rollNumber: '1', name: 'Fatima Shaikh', parentName: 'Imran Shaikh', parentPhone: '+91 9811100101', active: true, createdAtIso: nowIso },
    { id: 'stu_2', classId, rollNumber: '2', name: 'Aisha Khan', parentName: 'Salman Khan', parentPhone: '+91 9811100102', active: true, createdAtIso: nowIso },
    { id: 'stu_3', classId, rollNumber: '3', name: 'Zainab Patel', parentName: 'Yusuf Patel', parentPhone: '+91 9811100103', active: true, createdAtIso: nowIso },
    { id: 'stu_4', classId, rollNumber: '4', name: 'Mariyam Ansari', parentName: 'Farooq Ansari', parentPhone: '+91 9811100104', active: true, createdAtIso: nowIso },
    { id: 'stu_5', classId, rollNumber: '5', name: 'Sana Siddiqui', parentName: 'Nadeem Siddiqui', parentPhone: '+91 9811100105', active: true, createdAtIso: nowIso },
    { id: 'stu_6', classId, rollNumber: '6', name: 'Hina Pathan', parentName: 'Irfan Pathan', parentPhone: '+91 9811100106', active: true, createdAtIso: nowIso },
    { id: 'stu_7', classId, rollNumber: '7', name: 'Iqra Qureshi', parentName: 'Rashid Qureshi', parentPhone: '+91 9811100107', active: true, createdAtIso: nowIso },
    { id: 'stu_8', classId, rollNumber: '8', name: 'Nida Deshmukh', parentName: 'Aslam Deshmukh', parentPhone: '+91 9811100108', active: true, createdAtIso: nowIso },
  ];

  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    classes: [sampleClass],
    students: sampleStudents,
    attendance: [],
    smsLogs: [],
    notices: [],
  };
}

export function loadLocalDatabase(): HazriDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createSampleDatabase();
      saveLocalDatabase(sample);
      return sample;
    }
    const parsed = JSON.parse(raw) as Partial<HazriDatabase>;
    // Upgrade untouched old placeholder defaults without removing user data
    const isOldDefaultSchool =
      parsed.settings?.schoolName === 'Sunrise Public School' || !parsed.settings?.societyName;
    if (
      isOldDefaultSchool &&
      (!parsed.attendance || parsed.attendance.length === 0) &&
      parsed.classes?.length === 1 &&
      parsed.classes[0].id === 'cls_8a_sample'
    ) {
      const upgraded = createSampleDatabase();
      saveLocalDatabase(upgraded);
      return upgraded;
    }
    const normalized = normalizeDatabase(parsed);
    if (isOldDefaultSchool) {
      normalized.settings = {
        ...normalized.settings,
        societyName: DEFAULT_SETTINGS.societyName,
        schoolName:
          normalized.settings.schoolName === 'Sunrise Public School'
            ? DEFAULT_SETTINGS.schoolName
            : normalized.settings.schoolName,
        schoolAddress: DEFAULT_SETTINGS.schoolAddress,
        schoolStartTime: parsed.settings?.schoolStartTime || DEFAULT_SETTINGS.schoolStartTime,
        schoolEndTime: parsed.settings?.schoolEndTime || DEFAULT_SETTINGS.schoolEndTime,
      };
      saveLocalDatabase(normalized);
    }
    return normalized;
  } catch {
    return createSampleDatabase();
  }
}

export function saveLocalDatabase(db: HazriDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Could not save Hazri local data:', err);
  }
}

export function getStorageSizeKb(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || '';
    return Math.round(((raw.length * 2) / 1024) * 10) / 10;
  } catch {
    return 0;
  }
}

function normalizeTime(val: unknown, fallback: string): string {
  return typeof val === 'string' && /^[0-2]\d:[0-5]\d$/.test(val) ? val : fallback;
}

function normalizeSettings(input?: Partial<SchoolSettings>): SchoolSettings {
  return {
    societyName:
      typeof input?.societyName === 'string' && input.societyName.trim()
        ? input.societyName.trim().slice(0, 120)
        : DEFAULT_SETTINGS.societyName,
    schoolName:
      typeof input?.schoolName === 'string' && input.schoolName.trim()
        ? input.schoolName.trim().slice(0, 140)
        : DEFAULT_SETTINGS.schoolName,
    schoolAddress:
      typeof input?.schoolAddress === 'string' && input.schoolAddress.trim()
        ? input.schoolAddress.trim().slice(0, 140)
        : DEFAULT_SETTINGS.schoolAddress,
    academicYear:
      typeof input?.academicYear === 'string' && input.academicYear.trim()
        ? input.academicYear.trim().slice(0, 20)
        : DEFAULT_SETTINGS.academicYear,
    schoolStartTime: normalizeTime(input?.schoolStartTime, DEFAULT_SETTINGS.schoolStartTime),
    schoolEndTime: normalizeTime(input?.schoolEndTime, DEFAULT_SETTINGS.schoolEndTime),
    cutoffTime: normalizeTime(input?.cutoffTime, DEFAULT_SETTINGS.cutoffTime),
    absentSmsTemplate:
      typeof input?.absentSmsTemplate === 'string' && input.absentSmsTemplate.trim().length >= 5
        ? input.absentSmsTemplate.slice(0, 420)
        : DEFAULT_SETTINGS.absentSmsTemplate,
    autoPromptAbsentSms:
      typeof input?.autoPromptAbsentSms === 'boolean'
        ? input.autoPromptAbsentSms
        : DEFAULT_SETTINGS.autoPromptAbsentSms,
    headName:
      typeof input?.headName === 'string' ? input.headName.trim().slice(0, 80) : DEFAULT_SETTINGS.headName,
    headPhone:
      typeof input?.headPhone === 'string' ? input.headPhone.trim().slice(0, 20) : DEFAULT_SETTINGS.headPhone,
    lastBackupAt: typeof input?.lastBackupAt === 'string' ? input.lastBackupAt : null,
  };
}

export function normalizeDatabase(parsed: Partial<HazriDatabase>): HazriDatabase {
  return {
    version: 1,
    settings: normalizeSettings(parsed.settings),
    classes: Array.isArray(parsed.classes)
      ? parsed.classes.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
      : [],
    students: Array.isArray(parsed.students)
      ? parsed.students.filter(
          (s) => s && typeof s.id === 'string' && typeof s.classId === 'string' && typeof s.name === 'string',
        )
      : [],
    attendance: Array.isArray(parsed.attendance)
      ? parsed.attendance.filter(
          (a) => a && typeof a.id === 'string' && typeof a.studentId === 'string' && typeof a.date === 'string',
        )
      : [],
    smsLogs: Array.isArray(parsed.smsLogs)
      ? parsed.smsLogs.filter((l) => l && typeof l.id === 'string' && typeof l.message === 'string')
      : [],
    notices: Array.isArray(parsed.notices)
      ? parsed.notices.filter((n) => n && typeof n.id === 'string' && typeof n.title === 'string')
      : [],
  };
}

export function downloadJsonBackup(db: HazriDatabase): string {
  const exportedAt = new Date().toISOString();
  const payload: HazriDatabase = {
    ...db,
    version: 1,
    exportedAt,
    settings: { ...db.settings, lastBackupAt: exportedAt },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hazri_backup_${getTodayDateStr()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return exportedAt;
}

export function parseBackupFile(text: string): { ok: true; data: HazriDatabase } | { ok: false; error: string } {
  try {
    const raw = JSON.parse(text) as unknown;
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'Backup file format is invalid.' };
    }
    const obj = raw as Partial<HazriDatabase>;
    if (!Array.isArray(obj.classes) && !Array.isArray(obj.students) && !Array.isArray(obj.attendance)) {
      return { ok: false, error: 'This file does not look like a Hazri backup (.json).' };
    }
    return { ok: true, data: normalizeDatabase(obj) };
  } catch {
    return { ok: false, error: 'Could not read JSON file. Please choose a valid Hazri backup file.' };
  }
}

export function mergeDatabases(current: HazriDatabase, incoming: HazriDatabase): HazriDatabase {
  const mergeById = <T extends { id: string }>(base: T[], added: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of base) map.set(item.id, item);
    for (const item of added) map.set(item.id, item);
    return Array.from(map.values());
  };

  return {
    version: 1,
    settings: {
      ...current.settings,
      lastBackupAt: incoming.settings.lastBackupAt || current.settings.lastBackupAt,
    },
    classes: mergeById(current.classes, incoming.classes),
    students: mergeById(current.students, incoming.students),
    attendance: mergeById(current.attendance, incoming.attendance),
    smsLogs: mergeById(current.smsLogs, incoming.smsLogs),
    notices: mergeById(current.notices, incoming.notices),
  };
}

export function makeNewClass(params: {
  name: string;
  section: string;
  academicYear: string;
  room: string;
  teacherName: string;
}): SchoolClass {
  return {
    id: toSafeId('cls'),
    name: params.name.trim(),
    section: params.section.trim(),
    academicYear: params.academicYear.trim(),
    room: params.room.trim(),
    teacherName: params.teacherName.trim(),
    createdAtIso: new Date().toISOString(),
  };
}
