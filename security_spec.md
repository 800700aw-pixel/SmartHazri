# Hazri — Security Specification & Data Invariants

## 1. Core Data Invariants
1. **Master Admin Authority**: Only verified `800700aw@gmail.com` or an active `admin` document inside `/roleAssignments/{emailSlug}` has full control over classes, teachers, settings, deletions, and school-wide data.
2. **No Self-Assigned Roles**: Users cannot grant themselves `admin` or `teacher` privileges in `/users/{uid}`. The `role` written to `/users/{uid}` must equal `'pending'` unless the user is the bootstrapped admin or holds an active `/roleAssignments/{emailSlug}` entry matching that exact role.
3. **Strict Class Scoping**: An active teacher may only read or write `students`, `attendance`, `smsLogs`, and `notices` whose `classId` is inside their own `/roleAssignments/{emailSlug}.assignedClassIds` list. Revoking `active: false` or removing a `classId` cuts off access immediately.
4. **PII Protection**: Student names and parent phone numbers are never readable by unauthenticated or `pending` (uninvited) users. Teacher contact emails in `/roleAssignments` are only listable by admins; users can only read their own slug document.
5. **Strict Timestamps & Schema Keys**: All `create` operations enforce `hasAll` + `hasOnly` and `createdAt == request.time`. All `update` operations wrap with `isValid[Entity](incoming())`, enforce `affectedKeys().hasOnly(...)`, preserve immutable creator/owner fields, and enforce `updatedAt == request.time`.
6. **SMS Proxy Verification**: `/api/sms/send` and `/api/sms/status` require a valid `Authorization: Bearer <Firebase ID Token>` header verified via `firebase-admin/auth`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Spoofed Admin Email (Unverified)**: `{ email: "800700aw@gmail.com", email_verified: false }` reading `/students` -> Denied by `email_verified == true`.
2. **Self-Promotion on Profile Create**: Uninvited user creates `/users/{uid}` with `{ role: "admin", active: true }` -> Denied by `isValidProfileRole()`.
3. **Shadow Field Injection**: Teacher creates `/students/s1` with extra ghost field `{ isVerified: true }` -> Denied by `hasOnly(...)`.
4. **Cross-Class Attendance Write**: Teacher assigned only to `class_10a` writes `/attendance/class_9b_2026-12-22_s1` with `classId: "class_9b"` -> Denied by `canAccessClass(incoming().classId)`.
5. **ID Poisoning**: Creating `/classes/` + 300-char random string with symbols -> Denied by `isValidId(classId)`.
6. **Revoked Teacher Read**: Teacher with `active: false` in `/roleAssignments/{slug}` lists `/students` -> Denied by `isActiveTeacher()`.
7. **Blanket User List**: Teacher lists `/users` or `/roleAssignments` -> Denied (`isAdmin()` required).
8. **Invalid Attendance Status**: Marking attendance with `{ status: "excused_fake" }` -> Denied by enum guard.
9. **Spoofed Timestamp**: Creating `/attendance/...` with client-forged `createdAt: 2020-01-01` -> Denied by `createdAt == request.time`.
10. **Immutable Creator Hijack**: Updating `/notices/n1` to change `sentByUid` to another teacher's UID -> Denied by `affectedKeys().hasOnly(...)` / admin-only policy.
11. **Oversized SMS Payload**: Creating `/smsLogs/l1` with a 5,000-char `message` string -> Denied by `data.message.size() <= 480`.
12. **Teacher Deletes Class or Student**: Teacher attempts `DELETE /classes/class_10a` or `DELETE /students/s1` -> Denied (`isAdmin()` required).
