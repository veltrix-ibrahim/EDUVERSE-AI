/**
 * Phase 0 Security Rules Verification Matrix (Dirty Dozen Assertions)
 * Designed for verification against Firebase Rules Emulator when running locally.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Self-Assigned Admin Role', path: 'users/userA', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Profile Privilege Escalation', path: 'users/userA', op: 'update', expect: 'PERMISSION_DENIED' },
  { name: 'Cross-User PII Read', path: 'users/userA', op: 'get', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { name: 'Cross-User Document List', path: 'documents', op: 'list', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { name: 'Shadow Ghost Field Injection', path: 'notes/note1', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'ID Poisoning Attack', path: 'assignments/invalid..id', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Unverified Email Spoofing', path: 'admins/spoof', op: 'read', expect: 'PERMISSION_DENIED' },
  { name: 'Forged Timestamp Manipulation', path: 'studySessions/s1', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Terminal Quiz Tampering', path: 'quizzes/q1', op: 'update', expect: 'PERMISSION_DENIED' },
  { name: 'Orphan Subcollection Write', path: 'conversations/missing/messages/m1', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Report Hijacking', path: 'communityReports/r1', op: 'get', actor: 'userA', expect: 'PERMISSION_DENIED' },
  { name: 'Owner Immutability Bypass', path: 'documents/d1', op: 'update', expect: 'PERMISSION_DENIED' },
] as const;
