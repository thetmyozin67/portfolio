# Security Specification — Dynamic Portfolio & Studio Desk

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are explicitly denied (`allow read, write: if false`).
2. **Owner-Only Mutations**: Only authenticated, email-verified Studio Desk owners (`osai2552@gmail.com` or `thetmyozin330@gmail.com`) may write, update, or delete `/siteConfig`, `/highlights`, `/experiences`, `/skills`, `/education`, or `/languages`.
3. **Public Read Scope**: Portfolio content collections (`/siteConfig/main`, `/highlights`, `/experiences`, `/skills`, `/education`, `/languages`) are intentionally public for client portfolio visitors (`list` queries are bounded by the client).
4. **PII Isolation on Visitor Inquiries**: Visitor messages inside `/inquiries/{inquiryId}` contain sender PII (`senderName`, `senderContact`, `message`). Public visitors may ONLY `create` a strictly validated inquiry with `status == 'new'` and server timestamps. Only verified Studio Desk owners may `get`, `list`, `update`, or `delete` inquiries.
5. **Immutable Audit Fields & Server Timestamps**: `createdAt` and `ownerUid` cannot be changed after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Path & Size Hardening**: Every document ID matches `^[a-zA-Z0-9_\-]+$` with max length 128. Every string has an explicit `.size()` cap. Arrays (`bullets`) are capped at `size() <= 10` and validated for element type.
7. **Zero Shadow Fields**: Every `create` enforces exact required/allowed keys via `hasAll` + `hasOnly`; every `update` enforces allowed changed fields via `diff(existing()).affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Attack Payloads
1. Unauthenticated write to `/siteConfig/main` -> `PERMISSION_DENIED`
2. Authenticated non-owner (`random@gmail.com`) write to `/experiences/exp_1` -> `PERMISSION_DENIED`
3. Unverified email matching owner email (`email_verified: false`) writing to `/skills/sk_1` -> `PERMISSION_DENIED`
4. Shadow field injection (`{ ...validSkill, isFeatured: true }`) -> `PERMISSION_DENIED`
5. Identity spoofing (`ownerUid: "someone-else"`) on `/highlights/h_1` create -> `PERMISSION_DENIED`
6. Path ID poisoning (`/experiences/bad$id!!with/chars`) -> `PERMISSION_DENIED`
7. Oversized string payload (`summary` > 1000 chars) on `/siteConfig/main` -> `PERMISSION_DENIED`
8. Unbounded array (`bullets` length 11) or non-string first element (`bullets: [123]`) on `/experiences/exp_1` -> `PERMISSION_DENIED`
9. Fake client timestamp (`createdAt: 2020-01-01`) on `/inquiries/inq_1` create -> `PERMISSION_DENIED`
10. Pre-approved inquiry spoofing (`status: 'reviewed'`) on public `/inquiries/inq_1` create -> `PERMISSION_DENIED`
11. Unauthorized `list` or `get` on `/inquiries` by anonymous or non-owner user -> `PERMISSION_DENIED`
12. Mutating immutable `ownerUid` or `createdAt` during an `update` on `/education/edu_1` -> `PERMISSION_DENIED`
