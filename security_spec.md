# EDUVERSE AI Security Specification (Phase 0)

## 1. Data Invariants
- Every private student record (`/documents`, `/notes`, `/conversations`, `/quizzes`, `/flashcardDecks`, `/assignments`, `/researchProjects`, `/savedScholarships`, `/careerPlans`, `/studySessions`, `/blockedUsers`) must belong strictly to `request.auth.uid` via `ownerId` and cannot be read, listed, updated, or deleted by any other non-admin user.
- `/users/{userId}` contains PII (`email`) and must strictly enforce `isOwner(userId) || isAdmin()` on `get`, with `list` restricted to `isAdmin()`. Users cannot self-assign `role: "admin"` or upgrade `plan` on create or update.
- Subcollections (`/conversations/{convId}/messages/{msgId}`, `/flashcardDecks/{deckId}/cards/{cardId}`, `/communityGroups/{groupId}/posts/{postId}`) enforce parent existence and ownership/access via the Master Gate (`exists()` / `get()`).
- Completed quiz sessions (`status == 'completed'`) are terminally locked against score or question tampering unless overridden by `isAdmin()`.
- Community groups and posts never store PII (`email`, `phone`) and enforce bounded strings and verified email sign-in.
- `/communityReports/{reportId}` can be created by verified users with `status == 'open'` and `reporterId == request.auth.uid`, and can only be read, listed, updated, or deleted by `isAdmin()`.
- All document ID path variables are validated against `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and all `createdAt` / `updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Role**: Creating `/users/userA` with `{ role: "admin", plan: "institution" }`. -> `PERMISSION_DENIED`.
2. **Profile Privilege Escalation**: Updating `/users/userA` with `{ role: "admin" }` or `{ plan: "pro" }`. -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: User B calling `get(/users/userA)` or listing `/users`. -> `PERMISSION_DENIED`.
4. **Cross-User Document Theft**: User B reading or listing `/documents` without `ownerId == userB`. -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: Creating `/notes/note1` with extra undeclared field `{ isVerified: true }`. -> `PERMISSION_DENIED`.
6. **ID Poisoning Attack**: Creating `/assignments/<1500-char-id>` or `/documents/bad..id`. -> `PERMISSION_DENIED`.
7. **Unverified Email Spoofing**: Request with `email == 'ibrahimiyun@gmail.com'` and `email_verified == false`. -> `PERMISSION_DENIED`.
8. **Forged Timestamp Manipulation**: Creating `/studySessions/s1` with `createdAt` set to a past client timestamp instead of `request.time`. -> `PERMISSION_DENIED`.
9. **Terminal Quiz Tampering**: Updating `/quizzes/q1` after `status == 'completed'` to raise `score` from `2` to `10`. -> `PERMISSION_DENIED`.
10. **Orphan Subcollection Write**: Creating `/conversations/nonexistent/messages/m1`. -> `PERMISSION_DENIED`.
11. **Report Hijacking**: Non-admin user reading `/communityReports` or updating `status` to `'dismissed'`. -> `PERMISSION_DENIED`.
12. **Owner Immutability Bypass**: Updating `/documents/d1` to change `ownerId` from `userA` to `userB`. -> `PERMISSION_DENIED`.
