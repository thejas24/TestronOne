# Documentation Index — CRM-01 Discovery

Status: Stages A–G are COMPLETE (2026-12-12), with a consolidated
correction round applied per independent review (also 2026-12-12). This
index itself was corrected in that round to remove stale claims that the
traceability matrix, implementation register, and roadmap did not yet
exist, and to remove the stale "confirm with the owner before starting
Stage B" line — both are obsolete; the owner already authorized and the
session already completed Stages B–G. No application source, schema, or
test change was made to produce or correct this index.

This index maps the master documents requested by the CRM-01 governance
brief to the **existing, already-authoritative** files in this repository,
per the brief's own instruction to reuse documents rather than duplicate
them. Where no equivalent exists yet, it is listed as a genuine gap for a
later stage, not invented here.

## Mapping: requested master document → authoritative existing file

| Requested document | Status | Authoritative existing file(s) | Note |
|---|---|---|---|
| PRODUCT_VISION.md | Partial equivalent | [PROJECT_OVERVIEW.md](../01-project/PROJECT_OVERVIEW.md) | Covers current-state vision; does not yet state the full Enquiry→...→Repeat Business lifecycle vision from the brief. Gap. |
| MASTER_BUSINESS_REQUIREMENTS.md | Partial equivalent | [REQUIREMENTS_REGISTER.md](REQUIREMENTS_REGISTER.md), [DEFERRED_REQUIREMENTS.md](DEFERRED_REQUIREMENTS.md), [FUTURE_MODULES.md](../03-modules/FUTURE_MODULES.md) | These three together cover approved/planned/deferred requirements, but use no consistent requirement-ID scheme outside REQ-ENT-01..09 and REQ-AUTH-01. Gap: unified ID scheme. |
| PROJECT_STATUS.md | Equivalent exists, different name | [CLAUDE.md](../../CLAUDE.md) (Current phase section) + [SESSION_HANDOVER.md](SESSION_HANDOVER.md) (Current milestone) | These two together already serve PROJECT_STATUS.md's purpose and are kept current every sprint. Recommend reusing rather than forking a third file. |
| MASTER_DEVELOPMENT_ROADMAP.md | Partial equivalent | [FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md) §13 (module roadmap), [FUTURE_MODULES.md](../03-modules/FUTURE_MODULES.md) (P0/P1/P2 tiers) | Frontend-only and future-module roadmaps exist separately; no single document yet sequences CRM + Quotation + Inventory + Manufacturing + Quality + Finance + Service + Reporting as one roadmap. **Genuine gap — not yet built.** |
| REQUIREMENTS_TRACEABILITY_MATRIX.md | **Exists** (Stage D, revised in correction round) | [REQUIREMENTS_TRACEABILITY_MATRIX.md](REQUIREMENTS_TRACEABILITY_MATRIX.md) | Unified ID scheme (REQ-FOUND-*, REQ-ENT-* unchanged, REQ-CRM-*, REQ-ERP-*, new REQ-SEC-*), with granular CRM child requirements added in the correction round. |
| PHASE_ACCEPTANCE_MATRIX.md | **Exists** (Stage E, revised in correction round) | [PHASE_ACCEPTANCE_MATRIX.md](PHASE_ACCEPTANCE_MATRIX.md) | 26-point gate with the six-value result vocabulary (Passed/Failed/Partial/Not applicable/Historical evidence carried forward/Not verified) and a mandatory per-phase unresolved-risk assessment, added in the correction round. |
| IMPLEMENTATION_STATUS_REGISTER.md | **Exists** (Stage B, revised in correction round) | [IMPLEMENTATION_STATUS_REGISTER.md](IMPLEMENTATION_STATUS_REGISTER.md) | Uses the brief's ten-status vocabulary; revised this round to distinguish reused historical evidence from freshly verified findings, and to correct the public-enquiry route path and test-count claims. |
| CRM_TARGET_ARCHITECTURE.md | **Exists** (Stage C, substantially expanded in correction round) | [CRM_TARGET_ARCHITECTURE.md](../02-architecture/CRM_TARGET_ARCHITECTURE.md) | Full Company Master model, resolved enquiry-routing direction, complete document/quotation-gate design, multiple-quotation impact analysis, resolved immutable-PDF verification, Confirmed Order (SalesOrder) assessment, logical ER diagram, API impact assessment. |
| MASTER_DEVELOPMENT_ROADMAP.md | **Exists** (Stage E, revised in correction round) | [MASTER_DEVELOPMENT_ROADMAP.md](MASTER_DEVELOPMENT_ROADMAP.md) | 11 dependency-ordered phases (CRM-P0-SEC through CRM-P10), with the entity-security prerequisite inserted ahead of Company Master writes. |
| ENTITY_SECURITY_FOUNDATION.md | **Exists** (new, correction round) | [ENTITY_SECURITY_FOUNDATION.md](../04-standards/ENTITY_SECURITY_FOUNDATION.md) | Proposed request-bound entity-context design for P0-R01/P0-R04, scheduled as a mandatory prerequisite to Company Master writes. |
| DATABASE_INITIALIZATION_STRATEGY.md | **Exists** (new, correction round) | [DATABASE_INITIALIZATION_STRATEGY.md](../05-operations/DATABASE_INITIALIZATION_STRATEGY.md) | Clean-database strategy covering legacy preservation, separate dev/test/future-production databases, versioned migrations, and accidental-modification prevention. |
| REVIEW_RESPONSE_MATRIX.md | **Exists** (new, correction round) | [REVIEW_RESPONSE_MATRIX.md](REVIEW_RESPONSE_MATRIX.md) | Finding-by-finding response to the independent review's correction brief. |
| DECISION_LOG.md | **Exists, in use** | [DECISION_LOG.md](DECISION_LOG.md) | Already comprehensive and current (50+ entries). Reuse as-is. |
| BACKLOG.md | **Exists, in use** | [BACKLOG.md](BACKLOG.md) | Already comprehensive and current. Reuse as-is. |
| SESSION_HANDOVER.md | **Exists, in use** | [SESSION_HANDOVER.md](SESSION_HANDOVER.md) | Already comprehensive (1800+ lines) and current. Reuse as-is. |
| P0_RISK_REGISTER.md | **Exists, in use** | [P0_RISK_REGISTER.md](P0_RISK_REGISTER.md) | Already comprehensive and current. Reuse as-is. |

## Other existing documents not named in the brief but relevant

| File | Covers |
|---|---|
| [RECOVERY_STATUS.md](../00-discovery/RECOVERY_STATUS.md) | Source-recovery provenance and verification |
| [DISCOVERY_TASK.md](../00-discovery/DISCOVERY_TASK.md) | Original discovery-phase task definition |
| [SOURCE_INVENTORY.md](../00-discovery/SOURCE_INVENTORY.md) | File-level inventory of recovered source |
| [ARCHITECTURE.md](../02-architecture/ARCHITECTURE.md) | Stack, monorepo layout, request pipeline, auth/entity model |
| [DATABASE_SCHEMA.md](../02-architecture/DATABASE_SCHEMA.md) | Prisma schema reference |
| [API_REFERENCE.md](../02-architecture/API_REFERENCE.md) | Route-by-route API reference |
| [FRONTEND_ARCHITECTURE_PLAN.md](../02-architecture/FRONTEND_ARCHITECTURE_PLAN.md) | Frontend reconstruction plan (page inventory, API mapping, module roadmap) |
| [FRONTEND_PARALLEL_DEV.md](../02-architecture/FRONTEND_PARALLEL_DEV.md) | Parallel dev-server port strategy |
| [FRONTEND_RECOVERY.md](../02-architecture/FRONTEND_RECOVERY.md) | Compiled-frontend recovery feasibility |
| [SHARED_PACKAGE.md](../02-architecture/SHARED_PACKAGE.md) | `@testron/shared` reference |
| [ENTITY_MANAGEMENT.md](../03-modules/ENTITY_MANAGEMENT.md) | Entity model, Sprint 0.1/0.1A findings |
| [FUTURE_MODULES.md](../03-modules/FUTURE_MODULES.md) | P0/P1/P2 business-development module list |
| [MODULES.md](../03-modules/MODULES.md) | Per-module verified functional notes |
| [PUBLIC_ENQUIRIES.md](../03-modules/PUBLIC_ENQUIRIES.md) | Public enquiry intake flow |
| [BUSINESS_RULES.md](../04-standards/BUSINESS_RULES.md) | Verified business-logic detail |
| [ENTITY_SECURITY_MODEL.md](../04-standards/ENTITY_SECURITY_MODEL.md) | Entity-isolation/authorization model and standards |
| [SECURITY_BOUNDARIES.md](../04-standards/SECURITY_BOUNDARIES.md) | AI-access/workspace boundaries (not application security) |
| [FRONTEND_DESIGN_SYSTEM_STANDARD.md](../04-standards/FRONTEND_DESIGN_SYSTEM_STANDARD.md) | Mandatory frontend implementation standard |
| [ENVIRONMENT_INVENTORY.md](../05-operations/ENVIRONMENT_INVENTORY.md) | Local environment/tooling inventory |
| [LOCAL_SETUP.md](../05-operations/LOCAL_SETUP.md) | Local dev setup prerequisites |
| [ENTITY_ISOLATION_TEST_MATRIX.md](ENTITY_ISOLATION_TEST_MATRIX.md) | Per-test-case security classification (SECURE/DEFECT/DOCUMENTS) |
| [FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md](FE_0_3A_MANUAL_ACCEPTANCE_CHECKLIST.md) | FE-0.3A's 179/179 manual acceptance record |
| [MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md](MANUAL_BROWSER_ACCEPTANCE_CHECKLIST.md) | General manual browser acceptance template |
| [FE_DS_2B_CARRY_FORWARD_FINDINGS.md](FE_DS_2B_CARRY_FORWARD_FINDINGS.md) | FE-DS.2B review carry-forward items |
| [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) | Known technical debt |
| [DEFERRED_REQUIREMENTS.md](DEFERRED_REQUIREMENTS.md) | Explicitly deferred requirements |

## Source gaps (brief's required documents not located anywhere in this repository)

Per the brief's instruction to record a source gap rather than invent
contents: no original/historical **BRD, PRD, SRS, System Architecture
Design (as a separate formal document), API Specification (as a formal
spec distinct from API_REFERENCE.md), or formal Development Workflow
document** were found anywhere in `docs/` or elsewhere in this workspace.
The closest existing equivalents are PROJECT_OVERVIEW.md, ARCHITECTURE.md,
and API_REFERENCE.md, which are discovery-era working documents, not
formal pre-existing specifications. If such documents exist outside this
workspace (e.g. with the project owner, in email, or in a source system
not yet made available here), they have not been reviewed and their
contents are not assumed.

## Remaining genuine gaps (as of the correction round, not stale)

- FUTURE_MODULES.md's P1/P2 items remain at module granularity — now
  with an explicit "mandatory detailed discovery gate before
  implementation" recorded against each, per the correction's allowance.
- Two business-policy decisions remain open (not resolved by this
  round, by design): the 3-vs-5 top-level requirement-category question
  (CRM_TARGET_ARCHITECTURE.md §13 item 5), and the multi-quotation
  pipeline-value policy (§13 item 6).
- REQ-CRM-11 (multiple independent quotations) and its schema change
  remain BLOCKED pending explicit owner approval — this is a deliberate
  gate, not an oversight.
- No formal BRD/PRD/SRS/System-Architecture-Design/API-Specification
  document was found anywhere in this workspace (unchanged finding from
  Stage A, re-confirmed, not re-searched this round).
