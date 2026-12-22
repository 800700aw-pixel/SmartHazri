export type AttendanceStatus = 'present' | 'absent' | 'late';
export type SmsLogStatus = 'ready' | 'launched';

export const SCHOOL_LOGO_URL = '/assets/aistudio/image_65016c18.png';

export interface SchoolSettings {
  societyName: string;
  schoolName: string;
  schoolAddress: string;
  academicYear: string;
  schoolStartTime: string;
  schoolEndTime: string;
  cutoffTime: string;
  absentSmsTemplate: string;
  autoPromptAbsentSms: boolean;
  headName: string;
  headPhone: string;
  lastBackupAt: string | null;
}

export interface SchoolClass {
  id: string;
  name: string;
  section: string;
  academicYear: string;
  room: string;
  teacherName: string;
  createdAtIso: string;
}

export interface Student {
  id: string;
  classId: string;
  rollNumber: string;
  name: string;
  parentName: string;
  parentPhone: string;
  active: boolean;
  createdAtIso: string;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  parentPhone: string;
  date: string;
  monthKey: string;
  status: AttendanceStatus;
  markedTime: string;
  markedAtIso: string;
  note: string;
  smsLaunched: boolean;
}

export interface SmsLog {
  id: string;
  type: 'absent_alert' | 'broadcast';
  classId: string;
  studentId: string;
  studentName: string;
  recipientName: string;
  recipientPhone: string;
  message: string;
  status: SmsLogStatus;
  createdAtIso: string;
}

export interface Notice {
  id: string;
  classId: string;
  className: string;
  title: string;
  message: string;
  recipientCount: number;
  createdAtIso: string;
}

export interface HazriDatabase {
  version: 1;
  exportedAt?: string;
  settings: SchoolSettings;
  classes: SchoolClass[];
  students: Student[];
  attendance: AttendanceRecord[];
  smsLogs: SmsLog[];
  notices: Notice[];
}

export type AppView = 'dashboard' | 'attendance' | 'broadcast' | 'students' | 'backup';

export const DEFAULT_SETTINGS: SchoolSettings = {
  societyName: "Anjuman Education Society’s",
  schoolName: 'Anjum Ul Uloom Girls Primary / High School',
  schoolAddress: 'Barkat Nagar, Parli',
  academicYear: '2026-27',
  schoolStartTime: '09:00',
  schoolEndTime: '14:00',
  cutoffTime: '09:15',
  absentSmsTemplate:
    'Dear Parent, your daughter {studentName} (Class {className}) was marked ABSENT on {date} at {time}. School time: {schoolTime}. Please contact the school if unplanned. - {schoolName}',
  autoPromptAbsentSms: true,
  headName: '',
  headPhone: '',
  lastBackupAt: null,
};
