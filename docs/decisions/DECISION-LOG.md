# Architecture Decision Log (ADRs)

Lightweight ADRs. Each records a decision, the context, the alternatives, and the
consequences. Newest at top. Status: **Accepted** unless noted.

---

## ADR-015 — Counselling for everyone: counsellor directory and private chats
**Status:** Accepted (Nov 2026)
**Decision:** Every signed-in person sees **Counselling**. Leaders given the new
**Counsellor** role (`counselling.counsel`) publish a directory profile (name,
title, areas of expertise, bio, when they reply, taking-new on/off). A member
chooses a counsellor and starts a private chat, choosing to **stay anonymous**
(the counsellor sees "Anonymous · K7Q2") or **show their name** (name and photo,
and optionally phone). The existing pastoral case files move to
`/counselling/cases` and still need `counselling.read`.
**Privacy:** Only the two participants can read a conversation: RLS has no
super-admin bypass, and the server checks the same thing before every read and
write. Who started a conversation sits in `counselling_conversation_owner`,
readable only by that person; the counsellor's code path never reads it. A
counsellor whose role is removed loses access at once; members keep their
history but can't send to them. Conversations and messages are deliberately
**not** copied into `activity_log` (whose generic trigger stores whole rows),
an exception to ADR-010 so names and messages never reach `audit.read`
holders. Only the database operator (service role) could link an anonymous
chat to a person.
**Delivery:** New messages arrive by polling every 4 s while the chat is open
(no Realtime set-up); unread counts show on the menu and the Home tile. No
email alerts yet — they need the Resend integration switched on.
**Also fixed:** a role's per-assembly override now wins over its global default
in `auth_has_permission()`, `my_permissions()` and the app's permission
loader. Before, unticking a default in Roles & Permissions didn't remove it.

## ADR-014 — Online giving through Paystack
**Status:** Accepted (Nov 2026) · supersedes the "record-and-reconcile only"
part of O-3 for gifts made in the app.
**Decision:** Members give at `/give` and pay on Paystack's hosted checkout
(MTN MoMo, Telecel Cash, AT Money, cards; 1.95%, no monthly fee). Each attempt
is an `online_payment` row (unique reference). The return page and the signed
webhook both call `settlePayment`, which re-verifies with Paystack's API,
checks the exact amount in GHS, claims the row atomically and only then writes
the contribution + receipt — so a payment is recorded once, even if both
arrive together. Hidden until `PAYSTACK_SECRET_KEY` is set.
**Alternatives:** Hubtel (similar MoMo fee, dearer cards); MTN MoMo API direct
(MTN only, slow approval).

## ADR-013 — Membership cards with QR codes; ushers mark attendance at the door
**Status:** Accepted (Nov 2026)
**Decision:** Every member gets a digital card (`/my/card`, printable by the
office) with a BEA-000001 number issued on first view and a QR code linking to
`/attend/<member id>`. Ushers scan it in BEAMS (`/attendance/scan`, camera +
jsQR, works on iPhone and Android) or with any phone camera. A new **Usher**
role has attendance read/write but **no member.read**: the door screens show
only name, photo and number, served by the server after an attendance.write
check. Marks use the existing idempotent attendance upsert.
**Why:** Fast entry on Sundays without exposing members' contact details to
everyone on the door rota.

## ADR-012 — Members complete and edit their own profile; photos cropped in-browser
**Status:** Accepted (Nov 2026)
**Decision:** Sign-up stays short (name, email, phone, password). After the
first sign-in, anyone whose only role is Member is sent to `/welcome` until
gender, date of birth, marital status, phone and residential address are
filled; officers see a reminder bar instead. Members edit their own details at
`/my/edit`, including self-reported baptism. Membership status, member number,
member-since date, home cell, office notes and email stay officer-only.
Profile photos are cropped to a square and resized to 512 px in the browser,
checked by their real file signature on the server, and stored in the private
`member-photos` bucket, shown only via 1-hour signed URLs. Officers with
`member.write` can replace or remove any member's photo.
**Why:** A short public form gets finished; asking for personal data only after
the email is verified avoids storing details for accounts nobody confirms.
**Safeguards:** Members have no RLS update right on `member`; the server writes
only to `ctx.memberId` and only the whitelisted fields `selfProfileSchema`
produces, so church-controlled columns are unreachable.

## ADR-011 — Self sign-up with admin approval for every role above Member
**Status:** Accepted (post-launch, Nov 2026)
**Decision:** People create their own account at `/sign-up`. Once their email is
confirmed they receive the **Member** role immediately; any other role they
tick is stored as a pending `role_request` and grants nothing until a user with
`user.manage` approves it on the Users screen. Super Admin, Auditor and
Reviewer cannot be requested. Admin-created accounts remain as a fallback.
**Why:** The church asked for sign-up instead of admin-issued logins, without
letting anyone self-appoint to an office that can see finance or pastoral data.
**Safeguards:** Nothing is written to BEAMS before the email is confirmed; a
login links to an existing member record only by that verified email (never by
phone, which is unverified) and never to a record another login already owns;
requested roles are re-filtered server-side against the role table.
**Consequences:** Self-registered people create member records the secretary
should verify (flagged in the record's notes). An approved role's permissions
apply on the person's next page load (resolved live from `user_assembly_role`);
the role label in their token catches up at the next refresh or sign-in.

## ADR-010 — Confidential domains isolated with permission-gated RLS
**Status:** Accepted (Phase 2)
**Decision:** Counselling, Welfare, and Finance tables use a stricter RLS pattern
requiring an explicit `*.read`/`*.write` permission (not just tenant membership),
plus mandatory `activity_log` triggers on their mutations. `activity_log` has no
update/delete policy → append-only.
**Why:** These records are highly sensitive/audit-critical; base-role tenant
access is not enough.

## ADR-009 — `member` and `app_user` are separate entities (1:0..1)
**Status:** Accepted (Phase 2)
**Decision:** A *person the church ministers to* (`member`) is distinct from a
*login* (`app_user`), linked optionally. Roles are held per-assembly in
`user_assembly_role`.
**Why:** Most members never log in; some staff logins precede a member record.
Cleanly enables the restricted member self-service role (O-2) without conflating
identity with ministry data.

## ADR-008 — Four kickoff defaults locked
**Status:** Accepted (Phase 2)
**Decision:** O-1 Auditor = **Berea-only**; O-2 = **member self-service via a
restricted role** (same app); O-3 Finance = **record-and-reconcile first**
(schema ready for live MoMo webhooks); O-4 Auth = **email/password now, phone+OTP
wired-in for soon**.
**Why:** Each is the lower-risk path and none forecloses the richer option — the
schema (org hierarchy, `momo_transaction`, `app_user`) already accommodates the
upgrades.

## ADR-007 — Baptism, membership status & attendance modelled as records
**Status:** Accepted (Phase 2)
**Decision:** Baptism → `baptism_record` (typed water/holy_spirit), not booleans;
membership status → `membership_status_history` (source of truth) with a cached
`member.current_status`; attendance supports both `attendance_record` (per-person)
and `attendance_count` (aggregate).
**Why:** Richer history, accurate growth/transfer reporting, and real-world
capture for large services. Cached columns keep hot reads fast.

## ADR-006 — Ghana-first integrations behind owned interfaces
**Status:** Accepted (Phase 1)
**Decision:** SMS via Arkesel/Hubtel, finance via Mobile Money (MTN/Telecel/
AirtelTigo), email via Resend — all in V1. WhatsApp and Google Maps are
interface-ready but deferred. Every integration sits behind a port we own with a
per-vendor adapter.
**Why:** Local providers are cheaper/more reliable in Ghana than Twilio/Stripe;
MoMo is how the church actually receives money. Owned interfaces make vendors
swappable and keep domain code vendor-free.
**Consequences:** Slightly more upfront abstraction; big long-term flexibility.

## ADR-005 — Markdown design docs in-repo, phased with approval gates
**Status:** Accepted (Phase 1)
**Decision:** Deliver the 12 planning artifacts as versioned Markdown in `docs/`,
in five phases, each gated on client approval before proceeding.
**Why:** Docs live next to code, are diffable/reviewable, and match a real
software-company workflow. Phasing protects quality ("never rush").

## ADR-004 — Modular monolith, not microservices
**Status:** Accepted (Phase 1)
**Decision:** One Next.js app organized into bounded modules with public
`index.ts` boundaries; async work in Edge Functions + Railway workers.
**Why:** Microservices add distributed-systems cost with no benefit at our scale.
Module boundaries give us most of the isolation benefit and a clean extraction
seam later.
**Consequences:** Discipline required to respect module boundaries (enforced by
convention + lint).

## ADR-003 — Clean layering + repository pattern
**Status:** Accepted (Phase 1)
**Decision:** `components/actions → services → repositories → Supabase`, with
dependencies pointing inward. Repositories are the only layer touching Supabase
and the single place tenant-scoping + soft-delete filters are applied.
**Why:** Testable business logic, one place for cross-cutting data rules, no raw
queries leaking into UI. Supports SOLID/DRY per the brief.

## ADR-002 — Full CoP org hierarchy in the schema from day one
**Status:** Accepted (Phase 1)
**Decision:** Model Region → Area → District → Assembly even though V1 seeds only
Berea. The tenant boundary is the Assembly.
**Why:** CoP's real structure enables district/area roll-ups and future
multi-assembly onboarding without a migration.
**Consequences:** A few extra reference tables now; no painful restructure later.

## ADR-001 — Multi-tenancy via shared DB + Row-Level Security
**Status:** Accepted (Phase 1)
**Decision:** Single PostgreSQL database; every tenant-scoped table carries
`assembly_id`; isolation enforced by Postgres RLS keyed off JWT claims. Defense in
depth via app-layer scoping in repositories.
**Why:** Supabase-native, lowest-cost, scales to hundreds of assemblies, makes
cross-assembly reporting trivial. Isolation enforced at the DB — the most
trustworthy layer.
**Alternatives considered:** schema-per-tenant (migration pain), DB-per-tenant
(ops cost/overkill), single-tenant-refactor-later (rewrite risk).
**Consequences:** RLS policies are critical infrastructure and must be tested
rigorously (dedicated RLS test suite asserting cross-assembly isolation).

---

## Decisions still open (to confirm before / during Phase 2)

- **O-1 Auditor scope:** assembly-only vs. district/area roll-up read.
- **O-2 Member self-service:** restricted role in the same app (recommended) vs.
  separate surface.
- **O-3 MoMo depth in V1:** full aggregator API + webhooks vs. record-and-reconcile.
- **O-4 Phone/OTP auth:** add phone+OTP login for Ghana in V1 or later.
