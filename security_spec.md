# Security Specification — ইত্তেহাদুল ওলামা ফাউন্ডেশন

## 1. Data Invariants
1. **Verified Identity**: All reads/writes require `request.auth != null && request.auth.token.email_verified == true`.
2. **RBAC Hierarchy**:
   - Verified owner email (`abdusshahid003265@gmail.com`) is the bootstrapped `super_admin`.
   - Additional `admin` / `super_admin` roles are stored exclusively in `/users/{uid}.role` and modifiable strictly by `super_admin`.
   - Regular users start with `role == 'member'` and `linkedMemberId == ''`.
3. **Strict Per-Member Privacy**:
   - Members can read/list ONLY documents where `userId == request.auth.uid` (`applications`) or `ownerUid == request.auth.uid` (`members`, `contributions`, `facilities`, `installments`) and their own `/users/{uid}` profile.
   - Regular members can NEVER read or list `/ledger`, other users' profiles, other members' applications/records, or total member count.
4. **Application Approval Gate**:
   - Applicants may create `/applications/{id}` ONLY with `userId == request.auth.uid`, `status == 'pending'`, and empty `reviewedAt`/`reviewedBy`/`linkedMemberId`/`rejectReason`.
   - Only `admin` / `super_admin` can approve (atomically linking a real `/members/{memberId}` document via `existsAfter`) or reject applications.
5. **Write Authority & Referential Integrity**:
   - Only `admin` / `super_admin` can create/update/delete `members`, `contributions`, `facilities`, `installments`, `ledger`, `notices`, and `settings/public`.
   - All timestamps (`createdAt`, `updatedAt`) MUST equal `request.time`; `createdAt` is immutable on update.
   - Contributions/facilities with a non-empty `memberId` must reference an existing `/members/{memberId}`; installments must reference an existing `/facilities/{facilityId}`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Role Self-Escalation (Create)**: Regular user creates `/users/{uid}` with `{ "role": "super_admin", "linkedMemberId": "" }` -> DENIED.
2. **Role Self-Escalation (Update)**: Regular user updates `/users/{uid}` with `{ "role": "admin" }` -> DENIED.
3. **Unverified Admin Email Spoof**: Token with `email: "abdusshahid003265@gmail.com"`, `email_verified: false` reads `/ledger` -> DENIED.
4. **Shadow / Ghost Field Injection**: Creating `/applications/app_1` with extra key `"isVerified": true` -> DENIED.
5. **Application Status Skip**: Applicant creates `/applications/app_1` with `"status": "approved"` and `"linkedMemberId": "mem_1"` -> DENIED.
6. **Cross-Member PII Read (`get`)**: Member A reads `/members/mem_B` where `ownerUid != A.uid` -> DENIED.
7. **Cross-Member Directory Scrape (`list`)**: Member A lists `/members` without `where('ownerUid', '==', A.uid)` -> DENIED.
8. **Society Ledger Snooping**: Member A reads/lists `/ledger` -> DENIED.
9. **Member Write Forgery**: Member A creates `/contributions/con_fake` -> DENIED.
10. **ID Poisoning**: Creating `/applications/` with a 200-char ID or invalid characters (`../evil`) -> DENIED.
11. **Value Poisoning on Update**: Admin updates `/members/mem_1` with `monthlyDueAmount: "not-a-number"` or 1000-char `name` -> DENIED.
12. **Client Timestamp Tampering / Orphaned Installment**: Creating `/installments/ins_1` with a fake past `createdAt` or non-existent `facilityId` -> DENIED.
