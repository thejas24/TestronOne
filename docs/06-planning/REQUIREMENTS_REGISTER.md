# Requirements Register

Status: PLANNED. None of the items below exist in the current schema or code (see [DATABASE_SCHEMA.md](../02-architecture/DATABASE_SCHEMA.md), [MODULES.md](../03-modules/MODULES.md)). Recorded as future direction per the discovery brief; this list is not final scope and will grow.

**CRM-01 note (2026-12-12):** the "Company-centric CRM transition" items
below have since been decomposed into granular, independently testable
child requirements (REQ-CRM-01.x through REQ-CRM-15.x) in
[REQUIREMENTS_TRACEABILITY_MATRIX.md](REQUIREMENTS_TRACEABILITY_MATRIX.md),
with a full target architecture in
[CRM_TARGET_ARCHITECTURE.md](../02-architecture/CRM_TARGET_ARCHITECTURE.md).
This register's own list below is preserved unchanged, per the "preserve
previous decision history" rule — the traceability matrix is now the
authoritative, more granular source for implementation status on these
items; this register remains the record of the original, less granular
owner-approved direction.

## Company-centric CRM transition

- Shift from lead-centric to company-centric CRM.
- Unique, permanent Company IDs.
- Corporate group hierarchy.
- Company Master.
- Branch Master supporting multiple countries.
- Contact Master.
- Incoming unassigned-enquiry inbox (distinct from today's direct-to-lead public enquiry flow — see [PUBLIC_ENQUIRIES.md](../03-modules/PUBLIC_ENQUIRIES.md)).
- Mandatory company and branch assignment before lead progression.
- Company matching and duplicate prevention.
- Customer Company 360-degree workspace.
- All assigned enquiries displayed under their respective Company IDs.
- Company-wise enquiry and job history.
- Company-centric sales pipeline.
- Dashboard and reporting redesign.
- Company-, branch-, country- and entity-wise reporting.
- Controlled migration of existing leads.
- Preservation of existing Lead IDs and historical transactions.
- Separation of customer company identity from Testron's own selling legal entities (today's `Entity` model represents only the latter — see [ARCHITECTURE.md](../02-architecture/ARCHITECTURE.md#multi-entity-architecture)).

## Entity-level planning requirements (Sprint 0.1A, 2026-12-08)

Recorded for planning only, per project owner instruction — **not approved for implementation**. Surfaced during the entity-architecture investigation ([ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md)) and the follow-up correction (Sprint 0.1A).

| ID | Requirement | Current behaviour | Relates to |
|---|---|---|---|
| REQ-ENT-01 | Entity-specific default currency and supported transaction currencies | `currency` is a free-text field set per-quotation; no entity-level default or allow-list | [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md) capability table — "Entity-specific currency: MISSING" |
| REQ-ENT-02 | Entity-specific numbering configuration | Global `TE-YYYYMM##` scheme ([leadNumber.ts](../../apps/api/src/lib/leadNumber.ts)); `NumberSequence` model exists but is unused by current numbering logic | Same table — "Entity-specific numbering: MISSING" |
| REQ-ENT-03 | Entity-specific tax defaults | Tax is a per-quotation user-entered `taxPercent`; no stored entity-level default rate/regime | Same table — "Entity-specific tax configuration: PARTIAL" |
| REQ-ENT-04 | Entity-specific timezone | No `timezone` field on `Entity`; dashboard/report timezone handling is request-scoped, not entity-scoped (not fully audited in this pass) | New — raised in Sprint 0.1A verification scope |
| REQ-ENT-05 | Entity-specific financial year | No concept of a financial-year start/end on `Entity`; not found in reporting code inspected so far | New |
| REQ-ENT-06 | Multiple browser tab entity isolation | `activeEntityId` lives in the server-side session, shared across all tabs on one session cookie — switching entity in one tab affects all tabs | [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md) P0-R01 |
| REQ-ENT-07 | Last administrator and last Super Admin protection | `wouldRemoveLastAdmin`/`wouldRemoveLastSuperAdmin` check independently; a combined removal across both roles is not guarded as a pair | [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) "Combined admin+super_admin removal gap"; [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md) P0-R03 |
| REQ-ENT-08 | Entity access revocation (removing a grant, not just adding one) | `UserEntityAccess` rows are created/upserted; no route inspected in this pass removes a specific grant from an active user | New |
| REQ-ENT-09 | Entity-specific configuration audit history | `EditAuditLog` exists but its writers for entity-field changes were not confirmed in this pass | [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) "`EditAuditLog` writers not yet located" |

None of REQ-ENT-01..09 are scheduled or approved for implementation. Existing quotation numbering, tax calculation, and quotation behaviour are unchanged until separately approved.

## Authentication requirements — SUPERSEDED (project owner, 2026-12-08) — email and password only

**This supersedes the "Authentication requirements — FINALIZED" section below it in this document's edit history, and every authentication-method proposal that preceded it.** The project owner's final instruction: email and password shall be the **only** supported authentication method for all users and roles, for the entire application, current and future modules alike.

- **REQ-AUTH-01 (current, binding): email and password only.** No other authentication method — no 2FA/MFA of any kind (TOTP, Google Authenticator, Microsoft Authenticator, or any other authenticator app), no physical security keys, no FIDO2/WebAuthn, no passkeys, no email or SMS OTP, no biometric authentication, no two-factor recovery codes, no third-party authentication service — is required, planned, or to remain in the backlog for any module, current or future.
- **REQ-AUTH-02..05 (optional TOTP 2FA, Sprint 0.2E.1-era draft): REMOVED from active scope**, not merely deprioritized. See the superseded section immediately below for the full text of what was removed, kept for historical record only.
- Existing email/password login, password change, password reset, user management, role-based permissions, entity-level permissions, module-level permissions, session management, password hashing, and existing validation/safeguards are all **retained unchanged** — this is an authentication-*method* simplification, not an access-control change.
- **Verified:** no 2FA/MFA/TOTP/WebAuthn code exists anywhere in `apps/api/src`, `packages/`, or the recovered frontend bundle — there is nothing implemented to remove or roll back.

<details>
<summary>Superseded: "Authentication requirements — FINALIZED (project owner, 2026-12-08)" — optional TOTP 2FA (kept for historical record only; no longer active)</summary>

Supersedes any previously proposed authentication requirement in this register or elsewhere. Documentation and requirements only — **no authentication implementation has been made**; current authentication functionality ([ARCHITECTURE.md](../02-architecture/ARCHITECTURE.md), [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md)) is unchanged.

**Supported authentication modes (this draft, now superseded):**
- REQ-AUTH-01: Retain existing email and password authentication, unchanged.
- REQ-AUTH-02: Support Google Authenticator as optional two-factor authentication (TOTP).
- REQ-AUTH-03: Support Microsoft Authenticator as optional two-factor authentication (TOTP).

**Business rules (this draft, now superseded):**
- REQ-AUTH-04: Two-factor authentication must be entirely optional for all users, regardless of role — **not** mandatory for administrators or any other role.
- REQ-AUTH-05: Users must be able to enable or disable two-factor authentication through their own account settings, with appropriate identity verification before the change takes effect.

**Explicit exclusions (this draft, now superseded):**
- No mandatory two-factor authentication of any kind, for any role.
- No physical hardware security keys (YubiKey, FIDO2, or similar) — not required, and not planned as an option either.
- No email OTP, SMS OTP, passkeys, biometric authentication, or any authentication mode other than REQ-AUTH-01/02/03 above.
- No paid authentication services.

This draft itself replaced an earlier same-day draft that had proposed mandatory 2FA for administrators and recovery codes. Both drafts are now superseded by the email-and-password-only decision above.

</details>

## Impact note

The current schema's `Entity` model is Testron's own legal-entity concept (for quotation issuance/branding), not a customer company. Introducing a customer "Company" concept is additive — it does not replace `Entity`. A full change-impact assessment against `Lead`, `Quotation`, and the entity-routing logic ([entityRouting.ts](../../apps/api/src/lib/entityRouting.ts)) is needed before implementation and is out of scope for this discovery phase.

Additional requirements will be introduced progressively; do not treat this as final.
