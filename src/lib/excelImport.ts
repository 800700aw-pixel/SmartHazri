import * as XLSX from 'xlsx';

export interface ParsedStudentRow {
  rowNumber: number;
  rollNumber: string;
  name: string;
  parentName: string;
  parentPhone: string;
  classLabel: string;
}

export interface SkippedExcelRow {
  rowNumber: number;
  reason: string;
}

export interface ExcelParseResult {
  rows: ParsedStudentRow[];
  skipped: SkippedExcelRow[];
}

function normalizeHeader(key: string): string {
  return key
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function pickField(row: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const foundKey = keys.find((k) => normalizeHeader(k) === cand);
    if (foundKey !== undefined && row[foundKey] !== null && row[foundKey] !== undefined) {
      return String(row[foundKey]).trim();
    }
  }
  return '';
}

function cleanPhone(raw: string): string {
  const cleaned = raw.replace(/[^\d+\-\s]/g, '').replace(/\s+/g, ' ').trim();
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91 ${digits}`;
  }
  return cleaned;
}

export function downloadStudentExcelTemplate(defaultClassLabel = 'Class 8 - A'): void {
  const sampleRows = [
    {
      'Roll No': '1',
      'Student Name': 'Fatima Shaikh',
      'Parent Name': 'Imran Shaikh',
      'Parent Phone': '9811100101',
      Class: defaultClassLabel,
    },
    {
      'Roll No': '2',
      'Student Name': 'Aisha Khan',
      'Parent Name': 'Salman Khan',
      'Parent Phone': '9811100102',
      Class: defaultClassLabel,
    },
    {
      'Roll No': '3',
      'Student Name': 'Zainab Patel',
      'Parent Name': 'Yusuf Patel',
      'Parent Phone': '9811100103',
      Class: defaultClassLabel,
    },
  ];

  const instructions = [
    { Column: 'Roll No', Required: 'Yes', Notes: 'Unique roll number in class (e.g. 1, 2, 3)' },
    { Column: 'Student Name', Required: 'Yes', Notes: 'Full name of the student (min 2 letters)' },
    { Column: 'Parent Name', Required: 'Recommended', Notes: 'Father / Mother / Guardian name' },
    { Column: 'Parent Phone', Required: 'Yes', Notes: '10-digit mobile number for Absent SMS & Notices' },
    { Column: 'Class', Required: 'Optional', Notes: 'Format like "Class 8 - A". Leave blank to use the selected class in Hazri.' },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 10 },
    { wch: 24 },
    { wch: 22 },
    { wch: 18 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Students');

  const wsHelp = XLSX.utils.json_to_sheet(instructions);
  wsHelp['!cols'] = [{ wch: 16 }, { wch: 14 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, wsHelp, 'Instructions');

  XLSX.writeFile(wb, 'hazri_students_template.xlsx');
}

export async function parseStudentExcelFile(file: File): Promise<ExcelParseResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return { rows: [], skipped: [{ rowNumber: 1, reason: 'Excel file has no sheets.' }] };
  }
  const sheet = wb.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  const rows: ParsedStudentRow[] = [];
  const skipped: SkippedExcelRow[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // Excel 1-indexed + header row
    const rollNumber = pickField(raw, ['rollno', 'rollnumber', 'roll', 'srno', 'no', 'id']);
    const name = pickField(raw, ['studentname', 'name', 'fullname', 'student', 'girlname']);
    const parentName = pickField(raw, ['parentname', 'fathername', 'guardianname', 'guardian', 'father', 'mother', 'parent']);
    const rawPhone = pickField(raw, ['parentphone', 'phone', 'mobile', 'mobilenumber', 'contact', 'parentmobile', 'smsnumber', 'whatsapp']);
    const classLabel = pickField(raw, ['class', 'classname', 'std', 'standard', 'grade']);

    if (!name && !rawPhone && !rollNumber) {
      return; // skip completely blank lines silently
    }

    if (name.length < 2) {
      skipped.push({ rowNumber, reason: 'Missing or invalid student name' });
      return;
    }

    const phone = cleanPhone(rawPhone);
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      skipped.push({ rowNumber, reason: `${name}: invalid mobile number (${rawPhone || 'empty'})` });
      return;
    }

    rows.push({
      rowNumber,
      rollNumber: rollNumber || String(rows.length + 1),
      name: name.slice(0, 100),
      parentName: (parentName || 'Parent').slice(0, 100),
      parentPhone: phone.slice(0, 20),
      classLabel: classLabel.slice(0, 60),
    });
  });

  return { rows, skipped };
}
